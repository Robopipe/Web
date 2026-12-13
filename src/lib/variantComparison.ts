import type { Page, PlanComparisonBlock, PricingTableBlock } from '@/payload-types'

/** The comparison of the two inspection variants (issue #69), flat for text and PDF output. */
export type VariantComparison = {
  heading: string
  /** Choice rule, one line per entry. */
  rule: string[]
  columns: string[]
  rows: { group: string; label: string; values: string[] }[]
}

type LayoutBlock = NonNullable<Page['layout']>[number]

/** First `planComparison` block with `isVariantComparison` in a page layout. Null without one. */
export const variantComparisonFrom = (
  layout: LayoutBlock[] | null | undefined,
): VariantComparison | null => {
  const block = (layout ?? []).find(
    (item): item is PlanComparisonBlock =>
      item.blockType === 'planComparison' && item.isVariantComparison === true,
  )
  if (!block) return null
  const columns = (block.columns ?? []).map((column) => column.name)
  return {
    heading: block.heading ?? '',
    rule: (block.text ?? '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
    columns,
    rows: (block.groups ?? []).flatMap((group) =>
      (group.rows ?? []).map((row) => ({
        group: group.label,
        label: row.label,
        values: columns.map((_, i) => row.values?.[i]?.value?.trim() ?? ''),
      })),
    ),
  }
}

/** Id of the "Robopipe Vision" row in the tier comparison (pricing round 1, 10. 12.). */
export const VISION_ROW_ID = 'cenik_vision_row'

export type PricingTier = NonNullable<PricingTableBlock['tiers']>[number]

/** Tiers of the first `pricingTable` block with its own tiers in a page layout. */
export const pricingTiersFrom = (layout: LayoutBlock[] | null | undefined): PricingTier[] => {
  const block = (layout ?? []).find(
    (item): item is PricingTableBlock =>
      item.blockType === 'pricingTable' && item.source !== 'pricingPage',
  )
  return block?.tiers ?? []
}
