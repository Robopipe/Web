import type { Page } from '@/payload-types'

type LayoutBlock = NonNullable<Page['layout']>[number]

/**
 * Panel rule (issue #109 round 3, Filip 29. 12.):
 *
 * 1. A large panel (`surface-panel`, the card with the shadow) always lies on the white page,
 *    never on a grey strip. Its section ignores the "tinted" background.
 * 2. Two large panels never follow each other. Between two panels there is always at least one
 *    flat section. A block that could be a panel but follows a panel renders flat.
 * 3. A flat section has a white background without a strip, no frame, no shadow and no grey
 *    gradient. It keeps the heading, the thin rule, the text, the links and the grid.
 *
 * 4. The industry sections of the overview page (/obory) are always flat.
 *
 * So after a split hero (a panel), the next text + picture section is flat. In a run of such
 * sections the panels alternate with flat sections: panel, flat, panel, flat.
 * The rule runs on the block order only. The CMS schema and content stay the same.
 */

/** True if the block renders as a large panel when the rule allows it. */
export const canBePanel = (block: LayoutBlock): boolean => {
  switch (block.blockType) {
    case 'hero':
      return block.variant === 'split'
    case 'textMedia':
      return (
        Boolean(block.media) && (block.mediaPosition ?? 'right') !== 'wide' // beside a picture
      )
    case 'industrySection':
    case 'catalogueForm':
      return true
    default:
      return false
  }
}

/**
 * For each block: `panel` if it renders as a panel, `flat` if it could be a panel but must
 * render flat, `null` if it is never a panel.
 */
export const panelPlan = (blocks: LayoutBlock[]): Array<'panel' | 'flat' | null> => {
  let previousPanel = false
  return blocks.map((block) => {
    if (!canBePanel(block)) {
      previousPanel = false
      return null
    }
    // The industry sections of the overview page are always flat (Filip 29. 12.): all look the same.
    if (block.blockType === 'industrySection') {
      previousPanel = false
      return 'flat'
    }
    // A split hero is the first block of a page: it always stays a panel.
    const panel = block.blockType === 'hero' || !previousPanel
    previousPanel = panel
    return panel ? 'panel' : 'flat'
  })
}
