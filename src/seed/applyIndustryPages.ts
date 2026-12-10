import { runContentScript } from './contentCli'
import { applyIndustryPages, parseIndustryPagesArgs } from './industryPages'

/**
 * CLI for the industry pages (issue #69, Filip 10. 12. 2026): four pages, "Strojírenství a
 * plech" instead of "Logistika" on the home page, the Obory page and in the menu.
 * Flags: see runContentScript. The script publishes the pages.
 */
runContentScript(parseIndustryPagesArgs, applyIndustryPages)
