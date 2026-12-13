import { runContentScript } from './contentCli'
import { parseSeedArgs } from './seedArgs'
import { applyVisionPage } from './visionPage'

/**
 * CLI for the page "Robopipe Vision" (issue #69). The content migration
 * 20261213_01_vision_page runs the same code on deploy. Flags: see runContentScript.
 */
const USAGE = 'Usage: pnpm seed:vision-page [--dry-run] [--production] [--remote=<URL>]'
const remote = process.argv.some((a) => a.startsWith('--remote='))

runContentScript(
  (args) => parseSeedArgs(args, USAGE),
  (client, options) => applyVisionPage(client, { ...options, remote }),
)
