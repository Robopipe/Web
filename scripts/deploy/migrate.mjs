#!/usr/bin/env node
/**
 * Database step of every deploy (Dockerfile, issue #81). Runs before `next build`:
 *
 * 1. Schema migrations: `payload migrate` (src/migrations, SQL only).
 * 2. Content migrations: src/content-migrations/run.ts (`pnpm content:migrate`, local API).
 *
 * Why a wrapper: on 2026-12-11 `payload migrate` ended after 3.7 s with exit code 0 and no
 * output, no migration ran, and only `next build` failed later. The Payload CLI starts with
 * `void start()`, so a promise that never settles ends the process with code 0 and no message.
 * This script does not trust the exit code alone. It checks the database before and after,
 * needs the final "Done." line of each command, retries a silent run once, and stops the
 * build with a clear error when something did not run.
 *
 * Plain Node and `pg` only, no TypeScript loader. Environment: DATABASE_URL.
 * `node scripts/deploy/migrate.mjs --lint` only checks that schema migrations are SQL only.
 * Optional: MIGRATE_TIMEOUT_MS (default 15 min per command), MIGRATE_DELETE_DEV_ROW=1.
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'


const MIGRATIONS_DIR = path.resolve('src/migrations')
const TIMEOUT_MS = Number(process.env.MIGRATE_TIMEOUT_MS || 15 * 60 * 1000)
const DEV_PROMPT = "It looks like you've run Payload in dev mode"

const log = (message) => console.log(`[deploy-db] ${message}`)
const fail = (message) => {
  console.error(`[deploy-db] ERROR: ${message}`)
  console.error('[deploy-db] The build stops here, before next build. Nothing else ran.')
  process.exit(1)
}

const url = process.env.DATABASE_URL || ''
const target = (() => {
  try {
    const u = new URL(url)
    return `${u.hostname}:${u.port || 5432}${u.pathname}`
  } catch {
    return '(DATABASE_URL is not a URL)'
  }
})()

/** Runs one query on a new connection, so a broken connection never hangs the next step. */
const query = async (sql, params = []) => {
  // Loaded here, so `--lint` runs without node_modules.
  const { default: pg } = await import('pg')
  const client = new pg.Client({
    connectionString: url,
    connectionTimeoutMillis: 20_000,
    query_timeout: 60_000,
  })
  await client.connect()
  try {
    return (await client.query(sql, params)).rows
  } finally {
    await client.end()
  }
}

/** Migration names as Payload reads them: file name up to the first dot, without index. */
const migrationFiles = () =>
  fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => /\.(ts|js)$/.test(f) && !/^index\.(ts|js)$/.test(f))
    .map((f) => f.split('.')[0])
    .sort()

/**
 * Schema migrations are SQL only. A local API call reads the config of the current commit and
 * fails when a later migration adds a column (production on 2026-12-11). Content changes belong
 * in src/content-migrations, which run after all schema migrations.
 */
const LOCAL_API = /\bpayload\.(find|findByID|findGlobal|create|update|updateGlobal|delete|count|db\.)|from ['"]\.\.\/seed|getPayload\(/
export const lintMigrations = (dir = MIGRATIONS_DIR) =>
  fs
    .readdirSync(dir)
    .filter((f) => /\.(ts|js)$/.test(f) && !/^index\.(ts|js)$/.test(f))
    .filter((f) => LOCAL_API.test(fs.readFileSync(path.join(dir, f), 'utf8')))

const appliedRows = async () => {
  const [{ exists }] = await query(
    "select to_regclass('public.payload_migrations') is not null as exists",
  )
  if (!exists) return []
  return query('select name, batch from payload_migrations')
}

const pendingMigrations = async () => {
  const applied = new Set((await appliedRows()).map((r) => r.name))
  return migrationFiles().filter((name) => !applied.has(name))
}

/**
 * Runs a binary of node_modules/.bin with stdin closed (no prompt can wait for an answer),
 * echoes its output and resolves with the exit code and the output. Kills it after TIMEOUT_MS.
 */
const run = (bin, args) =>
  new Promise((resolve) => {
    const label = [bin, ...args].join(' ')
    log(`run: ${label}`)
    const child = spawn(path.resolve('node_modules/.bin', bin), args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, NODE_OPTIONS: `${process.env.NODE_OPTIONS || ''} --no-deprecation`.trim() },
    })
    child.on('error', (error) => fail(`cannot start ${label}: ${error.message}`))
    let output = ''
    const onData = (stream) => (chunk) => {
      const text = chunk.toString()
      output += text
      stream.write(text)
      if (text.includes(DEV_PROMPT)) {
        child.kill('SIGKILL')
        fail(
          'Payload asks about a dev push. Delete the dev row: ' +
            'DELETE FROM payload_migrations WHERE batch = -1;',
        )
      }
    }
    child.stdout.on('data', onData(process.stdout))
    child.stderr.on('data', onData(process.stderr))
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      fail(`${label} did not end within ${TIMEOUT_MS / 1000} s.`)
    }, TIMEOUT_MS)
    child.on('close', (code, signal) => {
      clearTimeout(timer)
      resolve({ code: code ?? (signal ? 128 : 1), output })
    })
  })

/** True when the output ends with the final log line of the command. */
const finished = (output, marker) =>
  output
    .split('\n')
    .map((line) => line.replace(/\x1b\[[0-9;]*m/g, '').trim())
    .some((line) => line.endsWith(marker))

const schemaStep = async () => {
  const offending = lintMigrations()
  if (offending.length) {
    fail(
      `schema migrations must be SQL only, these use the local API or src/seed: ` +
        `${offending.join(', ')}. Move the data part to src/content-migrations.`,
    )
  }
  const rows = await appliedRows()
  if (rows.some((r) => Number(r.batch) === -1)) {
    if (process.env.MIGRATE_DELETE_DEV_ROW === '1') {
      await query('delete from payload_migrations where batch = -1')
      log('Deleted the dev row (batch -1) from payload_migrations (MIGRATE_DELETE_DEV_ROW=1).')
    } else {
      fail(
        'payload_migrations has a dev row (batch -1): someone started Payload in dev mode ' +
          'against this database. payload migrate would ask a question and hang. Check the ' +
          'schema, then delete the row: DELETE FROM payload_migrations WHERE batch = -1; ' +
          '(or set MIGRATE_DELETE_DEV_ROW=1 for one build).',
      )
    }
  }
  const files = new Set(migrationFiles())
  const unknown = rows.map((r) => r.name).filter((n) => n !== 'dev' && !files.has(n))
  if (unknown.length) {
    log(`WARNING: applied, but no file in this commit: ${unknown.join(', ')}`)
  }

  let pending = await pendingMigrations()
  log(`${files.size} schema migrations, ${pending.length} pending${pending.length ? ':' : ''}`)
  for (const name of pending) log(`  pending: ${name}`)

  for (let attempt = 1; attempt <= 2; attempt++) {
    // Without pending migrations Payload prints only "Done." It still runs, as a smoke test.
    const { code, output } = await run('payload', ['migrate'])
    const before = pending.length
    pending = await pendingMigrations()
    if (code !== 0) {
      fail(`payload migrate ended with exit code ${code}. Not applied: ${pending.join(', ') || '-'}`)
    }
    if (pending.length === 0 && finished(output, 'Done.')) {
      log(`Schema migrations: all ${files.size} applied (${before} in this run).`)
      return
    }
    const why = finished(output, 'Done.')
      ? `it printed Done. but ${pending.length} migrations are still pending`
      : 'it ended with exit code 0 but without its final "Done." line'
    if (attempt === 1) {
      log(`WARNING: payload migrate looks incomplete: ${why}. Retrying once.`)
      continue
    }
    fail(`payload migrate twice incomplete: ${why}. Not applied: ${pending.join(', ') || '-'}`)
  }
}

const contentStep = async () => {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const { code, output } = await run('tsx', ['src/content-migrations/run.ts'])
    if (code !== 0) fail(`content:migrate ended with exit code ${code}.`)
    if (finished(output, 'content-migrations: done')) return
    if (attempt === 1) {
      log('WARNING: content:migrate ended without its final line. Retrying once.')
      continue
    }
    fail('content:migrate twice ended without its final line "content-migrations: done".')
  }
}

const main = async () => {
  if (process.argv.includes('--lint')) {
    const offending = lintMigrations()
    if (offending.length) fail(`local API in schema migrations: ${offending.join(', ')}`)
    log('Schema migrations are SQL only.')
    return
  }
  if (!url) fail('DATABASE_URL is not set.')
  log(`Database ${target}`)
  try {
    await query('select 1')
  } catch (error) {
    fail(`cannot connect to ${target}: ${error.message}`)
  }
  await schemaStep()
  await contentStep()
  log('Database ready for next build.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => fail(error instanceof Error ? error.stack || error.message : String(error)))
}
