import { applyCaseStudySections, parseCaseStudySectionsArgs } from './caseStudySections'
import { runContentScript } from './contentCli'

/**
 * CLI for the expanded case studies (issue #69, Filip 11. 12. 2026): five sections per case
 * study and the shared sections in the global case-study-common. Flags: see runContentScript.
 */
runContentScript(parseCaseStudySectionsArgs, applyCaseStudySections)
