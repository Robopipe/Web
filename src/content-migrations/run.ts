/**
 * Runs the pending content migrations of src/content-migrations/index.ts (issue #81).
 *
 *   pnpm content:migrate             run the pending ones, record each in content-migrations
 *   pnpm content:migrate --dry-run   list the planned changes of the pending ones, write nothing
 *   pnpm content:migrate --status    list applied and pending
 *
 * CONTENT_MIGRATIONS_ALLOW_MISSING=1: only for a database from `pnpm seed` (fewer pages than
 * production). A seed reporting missing items then does not stop the run.
 *
 * The deploy runs it through scripts/deploy/migrate.mjs after `payload migrate`. It stops when
 * a schema migration is still pending, because the local API needs the full schema. The last
 * line "content-migrations: done" tells the deploy script that the run really ended.
 */
import 'dotenv/config'

import fs from 'node:fs'
import path from 'node:path'

import config from '@payload-config'
import { getPayload } from 'payload'

import { contentMigrations } from './index'

// No dev schema push and no `dev` row in payload_migrations (see 2026-12-11).
process.env.PAYLOAD_MIGRATING = 'true'

const USAGE = 'Usage: pnpm content:migrate [--dry-run | --status]'

const main = async (): Promise<void> => {
  const args = process.argv.slice(2)
  const unknown = args.filter((a) => a !== '--dry-run' && a !== '--status')
  if (unknown.length || args.length > 1) throw new Error(`Unknown arguments. ${USAGE}`)
  const dryRun = args.includes('--dry-run')
  const allowMissing = process.env.CONTENT_MIGRATIONS_ALLOW_MISSING === '1'
  const statusOnly = args.includes('--status')

  const names = contentMigrations.map((m) => m.name)
  if (new Set(names).size !== names.length) throw new Error('Duplicate content migration name.')

  const payload = await getPayload({ config })
  const log = (line: string) => payload.logger.info(line)

  const schemaFiles = fs
    .readdirSync(path.resolve('src/migrations'))
    .filter((f) => /\.(ts|js)$/.test(f) && !/^index\.(ts|js)$/.test(f))
    .map((f) => f.split('.')[0])
  const schemaApplied = new Set(
    (await payload.find({ collection: 'payload-migrations', limit: 0, depth: 0 })).docs.map(
      (d) => d.name,
    ),
  )
  const schemaPending = schemaFiles.filter((n) => !schemaApplied.has(n))
  if (schemaPending.length) {
    throw new Error(`Schema migrations pending, run payload migrate first: ${schemaPending.join(', ')}`)
  }

  const applied = new Set(
    (await payload.find({ collection: 'content-migrations', limit: 0, depth: 0 })).docs.map(
      (d) => d.name,
    ),
  )
  const pending = contentMigrations.filter((m) => !applied.has(m.name))
  log(`${contentMigrations.length} content migrations, ${pending.length} pending`)
  if (allowMissing) log('CONTENT_MIGRATIONS_ALLOW_MISSING=1: missing items do not stop the run')
  if (statusOnly) {
    for (const m of contentMigrations) log(`  ${applied.has(m.name) ? 'applied' : 'pending'}: ${m.name}`)
    return
  }

  for (const migration of pending) {
    const start = Date.now()
    log(`Content migrating: ${migration.name}${dryRun ? ' (dry run)' : ''}`)
    let report
    try {
      report = await migration.up({ payload, dryRun, allowMissing })
    } catch (error) {
      const message = error instanceof Error ? error.stack || error.message : String(error)
      throw new Error(`Content migration ${migration.name} failed: ${message}`)
    }
    const lines = Object.entries(report).map(
      ([kind, items]) => `${kind} (${items.length}): ${items.join(', ') || '-'}`,
    )
    for (const line of lines) log(`  ${line}`)
    if (dryRun) continue
    await payload.create({
      collection: 'content-migrations',
      data: { name: migration.name, log: lines.join('\n').slice(0, 20_000) },
      overrideAccess: true,
    })
    log(`Content migrated:  ${migration.name} (${Date.now() - start}ms)`)
  }
}

main()
  .then(() => {
    console.log('content-migrations: done')
    process.exit(0)
  })
  .catch((error) => {
    console.error(`content-migrations: ERROR ${error instanceof Error ? error.message : error}`)
    process.exit(1)
  })
