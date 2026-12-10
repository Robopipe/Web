import type { PricingTier } from '../src/lib/variantComparison'

import type { CatalogueContent } from './template'

/**
 * Differences between the prices the examples were written with and the admin prices. Empty =
 * the examples are still right. Each entry names the tier and the field. `visionPrices` is the
 * "Robopipe Vision" row of the tier comparison per tier name.
 */
export const priceDifferences = (
  atWriting: CatalogueContent['pricesAtWriting']['tiers'],
  tiers: PricingTier[],
  visionPrices: Record<string, string>,
): string[] =>
  Object.entries(atWriting).flatMap(([name, expected]) => {
    const tier = tiers.find((one) => one.name === name)
    if (!tier) return [`tier "${name}" is missing in the admin`]
    const vision = visionPrices[name] ?? ''
    return [
      tier.price !== expected.price &&
        `"${name}" price: examples use "${expected.price}", admin has "${tier.price}"`,
      vision !== expected.visionPrice &&
        `"${name}" Robopipe Vision price: examples use "${expected.visionPrice}", admin has "${vision}"`,
    ].filter((item): item is string => Boolean(item))
  })

/** `--color-*` variables of the `@theme` block in the website stylesheet, without the prefix. */
export const themeColors = (css: string): Record<string, string> => {
  const theme = css.match(/@theme\s*\{([\s\S]*?)\n\}/)?.[1] ?? ''
  const out: Record<string, string> = {}
  for (const [, name, value] of theme.matchAll(/--color-([a-z0-9-]+):\s*([^;]+);/g)) {
    if (value.trim() !== 'initial') out[name] = value.trim()
  }
  return out
}
