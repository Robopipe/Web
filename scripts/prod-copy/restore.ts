/**
 * Restores a REST backup of production (scripts/prod-copy/backup.mjs) into an empty local
 * database (issue #81). Run it from a worktree whose code matches the schema of the backup,
 * after `payload migrate` there:
 *
 *   cd <worktree at the production commit> && npx tsx <this file> --backup=<dir> [--media=<dir>]
 *
 * It writes through the database adapter (payload.db), not the local API: same IDs as on
 * production, both languages at once, no hooks (no IndexNow, no e-mail, no revalidation) and no
 * validation. Foreign keys are dropped during the restore and added again (checked) at the end.
 * Pages, posts and case studies get their latest version, so draft queries of the
 * content migrations find them. ID sequences continue after the highest restored ID.
 *
 * Media rows keep the production file names. With --media=<dir> it also downloads the files
 * from the public bucket into that directory (for a local `next start` with local storage).
 * The copy gets no lead notification e-mail and no IndexNow key.
 */
import fs from 'node:fs'
import path from 'node:path'

const cwd = process.cwd()
process.env.PAYLOAD_MIGRATING = 'true'

const arg = (name: string) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) || undefined
const backupDir = arg('backup')
const mediaDir = arg('media')
if (!backupDir) {
  console.error('Usage: npx tsx scripts/prod-copy/restore.ts --backup=<dir> [--media=<dir>]')
  process.exit(1)
}

const COLLECTIONS = [
  'media',
  'categories',
  'authors',
  'blog-topics',
  'testimonials',
  'videos',
  'faqs',
  'case-studies',
  'pages',
  'posts',
  'redirects',
  'content-migrations',
]
const VERSIONED = ['pages', 'posts', 'case-studies']
const GLOBALS = ['header', 'footer', 'site-settings', 'case-study-common', 'blog-ai']

type Doc = Record<string, unknown> & { id: number }
const read = (file: string): unknown => {
  const full = path.join(backupDir, file)
  return fs.existsSync(full) ? JSON.parse(fs.readFileSync(full, 'utf8')) : undefined
}
const docsOf = (file: string): Doc[] => (read(file) as { docs?: Doc[] } | undefined)?.docs ?? []

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '192.168.5.2', 'host.docker.internal', 'postgres']

const run = async () => {
  const url = new URL(process.env.DATABASE_URL || 'postgres://unset')
  if (!LOCAL_HOSTS.includes(url.hostname)) {
    throw new Error(`Refusing to restore into ${url.hostname}: only a local copy database.`)
  }
  const { getPayload } = await import(path.join(cwd, 'node_modules/payload/dist/index.js'))
  const config = (await import(path.join(cwd, 'src/payload.config.ts'))).default
  const payload = await getPayload({ config })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = payload.db as any
  const req = {}
  const pages = await db.pool.query('select count(*)::int as n from pages')
  if (pages.rows[0].n > 0) throw new Error('The database already has pages. Use an empty one.')
  db.allowIDOnCreate = true
  // Documents link to each other in cycles (pages <-> posts, page -> page). The restore drops the
  // foreign keys first and adds them again at the end: Postgres then checks every link at once.
  const fks = (
    await db.pool.query(`
      select conrelid::regclass::text as tbl, conname, pg_get_constraintdef(oid) as def
      from pg_constraint where contype = 'f' and connamespace = 'public'::regnamespace`)
  ).rows as { tbl: string; conname: string; def: string }[]
  for (const fk of fks) await db.pool.query(`alter table ${fk.tbl} drop constraint "${fk.conname}"`)

  const versions: Record<string, Doc[]> = {}
  for (const c of VERSIONED) versions[c] = docsOf(`versions-${c}.json`)
  /** Latest published version per parent: production serves that one. */
  const published = (c: string, id: number): Record<string, unknown> | undefined =>
    versions[c]
      .filter((v) => v.parent === id && (v.version as { _status?: string })?._status === 'published')
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))[0]?.version as
      | Record<string, unknown>
      | undefined

  const counts: Record<string, number> = {}
  for (const c of COLLECTIONS) {
    const docs = docsOf(`collection-${c}.json`)
    for (const doc of docs) {
      const data = VERSIONED.includes(c) ? { ...(published(c, doc.id) ?? doc), id: doc.id } : doc
      if (c === 'media') delete data.url
      await db.create({ collection: c, data, req })
    }
    counts[c] = docs.length
  }
  for (const c of VERSIONED) {
    const latest = versions[c].filter((v) => v.latest)
    for (const v of latest) {
      await db.createVersion({
        collectionSlug: c,
        parent: v.parent,
        versionData: v.version,
        autosave: Boolean(v.autosave),
        createdAt: v.createdAt,
        updatedAt: v.updatedAt,
        publishedLocale: v.publishedLocale ?? undefined,
        snapshot: v.snapshot ?? undefined,
        req,
        returning: false,
      })
    }
    counts[`${c} versions`] = latest.length
  }
  for (const g of GLOBALS) {
    const data = read(`global-${g}.json`) as Record<string, unknown> | undefined
    if (!data) continue
    delete data.id
    delete data.globalType
    if (g === 'site-settings') {
      data.leadNotificationEmail = null
      const verification = data.verification as Record<string, unknown> | undefined
      if (verification) verification.indexNowKey = null
    }
    // A migration of the base commit may have written the global already.
    const exists = await db.findGlobal({ slug: g, req })
    if (exists?.id) await db.updateGlobal({ slug: g, data, req, returning: false })
    else await db.createGlobal({ slug: g, data, req, returning: false })
    counts[`global ${g}`] = 1
  }
  for (const fk of fks) {
    await db.pool.query(`alter table ${fk.tbl} add constraint "${fk.conname}" ${fk.def}`)
  }
  counts['foreign keys checked'] = fks.length
  // Serial IDs continue after the restored rows, so new documents do not collide.
  const tables = await db.pool.query(`
    select c.table_name, pg_get_serial_sequence(quote_ident(c.table_name), 'id') as seq
    from information_schema.columns c
    where c.table_schema = 'public' and c.column_name = 'id' and c.column_default like 'nextval%'`)
  for (const { table_name, seq } of tables.rows) {
    await db.pool.query(
      `select setval('${seq}', greatest((select coalesce(max(id), 0) from "${table_name}"), 1))`,
    )
  }

  if (mediaDir) {
    fs.mkdirSync(mediaDir, { recursive: true })
    let downloaded = 0
    for (const m of docsOf('collection-media.json')) {
      const files = [m, ...Object.values((m.sizes as Record<string, Doc>) ?? {})]
      for (const f of files) {
        const name = f.filename as string | undefined
        const src = f.url as string | undefined
        if (!name || !src?.startsWith('https://') || fs.existsSync(path.join(mediaDir, name))) continue
        const res = await fetch(src)
        if (!res.ok) continue
        fs.writeFileSync(path.join(mediaDir, name), Buffer.from(await res.arrayBuffer()))
        downloaded++
      }
    }
    counts['media files downloaded'] = downloaded
  }
  console.log(JSON.stringify(counts))
  process.exit(0)
}

run().catch((error) => {
  console.error(error instanceof Error ? error.stack : error)
  process.exit(1)
})
