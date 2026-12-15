import type { Block } from 'payload'

/**
 * Scrap rate calculator (issue #84). Editors insert it into the rich text of a post
 * (the "+" menu or "/" in the editor). It has no fields: the texts come from the site
 * messages in the language of the page, the calculation runs in the browser.
 */
export const ScrapRateCalculatorBlock: Block = {
  slug: 'scrapRateCalculator',
  interfaceName: 'ScrapRateCalculatorBlock',
  labels: {
    singular: 'Scrap rate calculator',
    plural: 'Scrap rate calculators',
  },
  fields: [],
}
