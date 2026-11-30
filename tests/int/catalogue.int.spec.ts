import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { priceDifferences, themeColors } from '../../catalogue/prices'
import { MAX_PAGES, renderCatalogue, type CatalogueContent } from '../../catalogue/template'
import { readTwoVariantsCopy } from '@/seed/twoVariants'
import { variantComparisonFrom } from '@/lib/variantComparison'

/** Issue #69: the catalogue PDF source (criteria 4 and 9). */

const content = (locale: 'cs' | 'en'): CatalogueContent =>
  JSON.parse(fs.readFileSync(path.resolve('catalogue/content', `${locale}.json`), 'utf8'))

const copy = readTwoVariantsCopy()

/** The comparison as the seed puts it on the pricing page. */
const facts = (locale: 'cs' | 'en') => {
  const { comparison } = copy[locale]
  return variantComparisonFrom([
    {
      blockType: 'planComparison',
      isVariantComparison: true,
      heading: comparison.heading,
      text: comparison.text,
      columns: comparison.columns.map((name) => ({ name })),
      groups: comparison.groups.map((group) => ({
        label: group.label,
        rows: group.rows.map((row) => ({
          label: row.label,
          values: row.values.map((value) => ({ value })),
        })),
      })),
    },
  ])!
}

const tiers = [
  { name: 'Standard', price: '9 900 Kč', photoPrice: copy.cs.photoPrices.Standard, cta: { label: 'x' } },
  { name: 'Pro', price: '14 900 Kč', photoPrice: copy.cs.photoPrices.Pro, cta: { label: 'x' } },
]

describe('catalogue', () => {
  it('criterion 9: the examples were written with the prices of the product brief', () => {
    for (const locale of ['cs', 'en'] as const) {
      expect(priceDifferences(content(locale).pricesAtWriting.tiers, tiers)).toEqual([])
    }
  })

  it('criterion 9: the example totals follow from the brief (9 900, 14 900, 0,15, 5 000 Kč)', () => {
    const standard = 9900 + 10_000 * 0.15
    const pro = 14_900 + Math.max(0, 50_000 * 0.15 - 5000)
    expect(standard).toBe(11_400)
    expect(pro).toBe(17_400)
    const [cs1, cs2] = content('cs').examples
    expect(cs1.total).toContain('11 400 Kč')
    expect(cs2.total).toContain('17 400 Kč')
    const [en1, en2] = content('en').examples
    expect(en1.total).toContain('CZK 11,400')
    expect(en2.total).toContain('CZK 17,400')
  })

  it('reports a changed admin price, so nobody ships old examples', () => {
    const changed = [{ ...tiers[0], price: '10 900 Kč' }, tiers[1]]
    expect(priceDifferences(content('cs').pricesAtWriting.tiers, changed)).toEqual([
      '"Standard" price: examples use "9 900 Kč", admin has "10 900 Kč"',
    ])
    expect(priceDifferences(content('cs').pricesAtWriting.tiers, [tiers[0]])).toEqual([
      'tier "Pro" is missing in the admin',
    ])
  })

  it('reads the colours from the website theme', () => {
    const css = fs.readFileSync(path.resolve('src/app/(frontend)/styles.css'), 'utf8')
    const colors = themeColors(css)
    expect(colors.brand).toBe('#cef94c')
    expect(colors['surface-dark']).toBe('#0f0f18')
    expect(colors).not.toHaveProperty('*')
  })

  it.each(['cs', 'en'] as const)('%s: renders 6 pages with the admin facts and no old names', (locale) => {
    const html = renderCatalogue({
      locale,
      content: content(locale),
      facts: facts(locale),
      tiers,
      references: [{ customer: 'A <b>', title: 'T', excerpt: null }],
      contact: { email: 'info@example.com', phone: null },
      tokens: { brand: '#cef94c' },
      logoSvg: '<svg></svg>',
      css: '',
    })
    expect(html.match(/<section class="page/g)).toHaveLength(MAX_PAGES)
    expect(html).toContain('--color-brand: #cef94c;')
    expect(html).toContain('A &lt;b&gt;')
    for (const row of facts(locale).rows) expect(html).toContain(row.values[0])
    expect(html).toContain(tiers[1].photoPrice)
    expect(html).not.toMatch(/online model|offline model|až 5 sekund|up to 5 seconds|10 sekund|10 seconds/i)
  })

  it('the cards repeat the facts of the website cards', () => {
    for (const locale of ['cs', 'en'] as const) {
      const cards = content(locale).variants.cards
      expect(cards.map((card) => card.title)).toEqual(copy[locale].comparison.columns)
      expect(cards.map((card) => card.points)).toEqual(
        copy[locale].twoPaths.cards.map((card) => card.points),
      )
    }
  })
})
