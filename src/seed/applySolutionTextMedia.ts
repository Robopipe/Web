import { runContentScript } from './contentCli'
import { applySolutionTextMedia, parseSolutionTextMediaArgs } from './solutionTextMedia'

/**
 * CLI for the first section of the solution pages as a `textMedia` block (issue #69, round 2
 * point 13). Flags: see runContentScript. The script publishes the pages.
 */
runContentScript(parseSolutionTextMediaArgs, applySolutionTextMedia)
