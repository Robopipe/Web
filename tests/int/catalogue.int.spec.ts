import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { priceDifferences, themeColors } from '../../catalogue/prices'
import { MAX_PAGES, linkSite, renderCatalogue, type CatalogueContent } from '../../catalogue/template'
import { EMAIL_PATTERN, isValidEmail } from '@/lib/emailAddress'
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

/**
 * The tiers of the pricing page per locale: Czech prices in Kč, English prices in €. The photo
 * prices come from the PDF text (the pricing page has none since pricing round 1 of 10. 12.).
 */
const atWriting = (locale: 'cs' | 'en', tier: string) =>
  content(locale).pricesAtWriting.tiers[tier].photoPrice
const tiersOf = {
  cs: [
    { name: 'Standard', price: '9 900 Kč', photoPrice: atWriting('cs', 'Standard'), cta: { label: 'x' } },
    { name: 'Pro', price: '14 900 Kč', photoPrice: atWriting('cs', 'Pro'), cta: { label: 'x' } },
  ],
  en: [
    { name: 'Standard', price: '€390', photoPrice: atWriting('en', 'Standard'), cta: { label: 'x' } },
    { name: 'Pro', price: '€590', photoPrice: atWriting('en', 'Pro'), cta: { label: 'x' } },
  ],
}
const tiers = tiersOf.cs

describe('catalogue', () => {
  it('criterion 9: the examples were written with the prices of the product brief', () => {
    for (const locale of ['cs', 'en'] as const) {
      expect(content(locale).pricesAtWriting.locale).toBe(locale)
      expect(priceDifferences(content(locale).pricesAtWriting.tiers, tiersOf[locale])).toEqual([])
    }
  })

  it('criterion 9: the example totals follow from the brief (cs in Kč, en in €)', () => {
    const standard = 9900 + 10_000 * 0.15
    const pro = 14_900 + Math.max(0, 50_000 * 0.15 - 5000)
    expect(standard).toBe(11_400)
    expect(pro).toBe(17_400)
    const [cs1, cs2] = content('cs').examples
    expect(cs1.total).toContain('11 400 Kč')
    expect(cs2.total).toContain('17 400 Kč')
    const [en1, en2] = content('en').examples
    expect(390 + 10_000 * 0.006).toBeCloseTo(450)
    expect(590 + Math.max(0, 50_000 * 0.006 - 200)).toBeCloseTo(690)
    expect(en1.total).toContain('€450')
    expect(en2.total).toContain('€690')
    expect(JSON.stringify(content('en'))).not.toMatch(/CZK|Kč/)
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
      tiers: tiersOf[locale],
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
    expect(html).toContain(tiersOf[locale][1].photoPrice)
    expect(html).toContain('Jan Jelínek')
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

describe('catalogue form email check (D1)', () => {
  it('uses the zod email pattern, so the browser and the server agree', () => {
    expect(EMAIL_PATTERN.source).toBe(z.regexes.email.source)
  })

  it('rejects what the server rejects', () => {
    expect(isValidEmail('jan@firma.cz')).toBe(true)
    expect(isValidEmail('jan@firma.c')).toBe(false)
    expect(isValidEmail('jan@firma')).toBe(false)
    expect(isValidEmail(`${'a'.repeat(64)}@${'b'.repeat(260)}.cz`)).toBe(false)
  })
})

describe('catalogue links (D3)', () => {
  it('makes robopipe.io addresses links and keeps the text', () => {
    expect(linkSite('Aktuální ceník je na robopipe.io/cs/cenik.')).toBe(
      'Aktuální ceník je na <a href="https://robopipe.io/cs/cenik">robopipe.io/cs/cenik</a>.',
    )
    expect(linkSite('robopipe.io')).toBe('<a href="https://robopipe.io">robopipe.io</a>')
    expect(linkSite('a < b')).toBe('a &lt; b')
  })
})
