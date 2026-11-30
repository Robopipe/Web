import 'dotenv/config'

import config from '@payload-config'
import { getPayload } from 'payload'

import { assertLocalDatabase } from '@/lib/dbGuard'

import { createRemoteClient, type SeoGeoClient } from './remoteClient'
import { parseSeedArgs } from './seedArgs'
import { applyTwoVariants, readTwoVariantsCopy } from './twoVariants'

const USAGE = 'Usage: pnpm seed:two-variants [--dry-run] [--production] [--remote=<URL>]'

/**
 * CLI for the content of issue #69 (two inspection variants, catalogue form, text fixes).
 *
 *   pnpm seed:two-variants                     change the local database
 *   pnpm seed:two-variants --dry-run           only list the planned changes
 *   pnpm seed:two-variants --production        allow a remote DATABASE_URL
 *   pnpm seed:two-variants --remote=<URL> ...  through the Payload REST API, no database access.
 *                                              Account from SEED_REMOTE_EMAIL and SEED_REMOTE_PASSWORD.
 *
 * The copy is in seed-assets/copy/two-variants/{cs,en}.json. The script publishes the changed
 * pages. When a text to replace or a page is missing, it writes nothing and exits with code 2.
 */
const run = async (): Promise<void> => {
  const { dryRun, production, remote } = parseSeedArgs(process.argv.slice(2), USAGE)
  const copy = readTwoVariantsCopy()

  let client: SeoGeoClient
  let log: (line: string) => void
  if (remote) {
    const email = process.env.SEED_REMOTE_EMAIL
    const password = process.env.SEED_REMOTE_PASSWORD
    if (!email || !password) {
      throw new Error('--remote needs SEED_REMOTE_EMAIL and SEED_REMOTE_PASSWORD.')
    }
    client = await createRemoteClient({
      baseUrl: remote,
      email,
      password,
      config: await config,
      readOnly: dryRun,
    })
    log = (line) => console.log(line)
    log(`Remote ${remote} as ${email}`)
  } else {
    assertLocalDatabase(process.env.DATABASE_URL, production)
    const payload = await getPayload({ config })
    client = payload
    log = (line) => payload.logger.info(line)
  }

  const report = await applyTwoVariants(client, copy, { dryRun })
  const wrote = !dryRun && report.missing.length === 0

  log(dryRun ? 'Planned changes (dry run)' : wrote ? 'Done' : 'Nothing written: items missing')
  for (const [kind, items] of Object.entries(report)) {
    log(`${kind} (${items.length}):${items.length ? '\n  ' : ' -'}${items.join('\n  ')}`)
  }
  process.exit(report.missing.length > 0 ? 2 : 0)
}

run().catch((error) => {
  console.error(error instanceof Error ? (process.env.DEBUG_SEED ? error.stack : error.message) : error)
  process.exit(1)
})
