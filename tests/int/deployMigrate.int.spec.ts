import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { contentMigrations } from '@/content-migrations'

// Issue #81: rules of scripts/deploy/migrate.mjs and src/content-migrations.
const loadDeploy = async () =>
  (await import(path.resolve('scripts/deploy/migrate.mjs'))) as {
    lintMigrations: (dir?: string) => string[]
  }

describe('deploy database step', () => {
  it('finds no local API in the schema migrations of this commit', async () => {
    const { lintMigrations } = await loadDeploy()
    expect(lintMigrations()).toEqual([])
  })

  it('flags a schema migration that calls the local API or src/seed (release 2026-12-11)', async () => {
    const { lintMigrations } = await loadDeploy()
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rp-lint-'))
    fs.writeFileSync(
      path.join(dir, '20990101_000000_seed_import.ts'),
      "import { writeSolutionsMenu } from '../seed/solutionsMenu'\nexport async function up() {}\n",
    )
    fs.writeFileSync(
      path.join(dir, '20990101_000001_local_api.ts'),
      "export async function up({ payload }) { await payload.updateGlobal({ slug: 'header', data: {} }) }\n",
    )
    fs.writeFileSync(
      path.join(dir, '20990101_000002_sql.ts'),
      'export async function up({ db }) { await db.execute(sql`select 1`) }\n',
    )
    expect(lintMigrations(dir).sort()).toEqual([
      '20990101_000000_seed_import.ts',
      '20990101_000001_local_api.ts',
    ])
  })
})

describe('content migrations', () => {
  it('have unique names that start with a date, in run order', () => {
    const names = contentMigrations.map((m) => m.name)
    expect(new Set(names).size).toBe(names.length)
    for (const name of names) expect(name).toMatch(/^\d{8}_\d{2}_[a-z0-9_]+$/)
    expect([...names].sort()).toEqual(names)
  })

  it('are all in the production baseline of migration 20261213_232701 (#69 content)', () => {
    const sql = fs.readFileSync(
      path.resolve('src/migrations/20261213_232701_content_migrations.ts'),
      'utf8',
    )
    const baseline = [...sql.matchAll(/'(\d{8}_\d{2}_[a-z0-9_]+)'/g)].map((m) => m[1])
    // Entries after #69 are not in the baseline: production must run them.
    expect(baseline).toEqual(contentMigrations.slice(0, baseline.length).map((m) => m.name))
    expect(baseline).toHaveLength(7)
  })
})
