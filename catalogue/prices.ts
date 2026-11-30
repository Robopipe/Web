import type { PricingTier } from '../src/lib/variantComparison'

import type { CatalogueContent } from './template'

/**
 * Differences between the prices the examples were written with and the admin prices. Empty =
 * the examples are still right. Each entry names the tier and the field.
 */
export const priceDifferences = (
  atWriting: CatalogueContent['pricesAtWriting']['tiers'],
  tiers: PricingTier[],
): string[] =>
  Object.entries(atWriting).flatMap(([name, expected]) => {
    const tier = tiers.find((one) => one.name === name)
    if (!tier) return [`tier "${name}" is missing in the admin`]
    return [
      tier.price !== expected.price &&
        `"${name}" price: examples use "${expected.price}", admin has "${tier.price}"`,
      (tier.photoPrice ?? '') !== expected.photoPrice &&
        `"${name}" photo price: examples use "${expected.photoPrice}", admin has "${tier.photoPrice ?? ''}"`,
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
