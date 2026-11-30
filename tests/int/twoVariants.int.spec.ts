import { describe, expect, it } from 'vitest'

import { buildLlmsTxt } from '@/lib/llmsTxt'
import { SERVER_URL } from '@/lib/paths'
import { pricingTiersFrom, variantComparisonFrom } from '@/lib/variantComparison'
import type { Page } from '@/payload-types'
import {
  applyNavItems,
  applyPricing,
  applyTextFixes,
  applyTwoPaths,
  readTwoVariantsCopy,
  replaceText,
  TWO_PATHS_BLOCK_NAME,
  type TwoVariantsCopy,
} from '@/seed/twoVariants'

/** Issue #69: the variant comparison block feeds /llms.txt and the catalogue. */

type Layout = NonNullable<Page['layout']>

const comparison = (isVariantComparison: boolean, first = 'Do 5 sekund'): Layout[number] => ({
  blockType: 'planComparison',
  heading: 'Dvě varianty kontroly',
  text: 'Řádek jedna\n\n Řádek dva \nŘádek tři',
  isVariantComparison,
  columns: [{ name: 'Kontrola z jedné fotky' }, { name: 'Kontrola v taktu linky' }],
  groups: [
    {
      label: 'Parametry',
      rows: [
        { label: 'Doba jednoho vyhodnocení', values: [{ value: first }, { value: 'Do 50 ms' }] },
        { label: 'Internet', values: [{ value: 'Nutný' }] },
      ],
    },
  ],
})

describe('variantComparisonFrom', () => {
  it('takes the first block with the flag and ignores other comparisons', () => {
    const layout: Layout = [comparison(false, 'jiný'), comparison(true), comparison(true, 'druhý')]
    expect(variantComparisonFrom(layout)).toEqual({
      heading: 'Dvě varianty kontroly',
      rule: ['Řádek jedna', 'Řádek dva', 'Řádek tři'],
      columns: ['Kontrola z jedné fotky', 'Kontrola v taktu linky'],
      rows: [
        {
          group: 'Parametry',
          label: 'Doba jednoho vyhodnocení',
          values: ['Do 5 sekund', 'Do 50 ms'],
        },
        { group: 'Parametry', label: 'Internet', values: ['Nutný', ''] },
      ],
    })
  })

  it('returns null without a flagged block', () => {
    expect(variantComparisonFrom([comparison(false)])).toBeNull()
    expect(variantComparisonFrom(undefined)).toBeNull()
  })
})

describe('pricingTiersFrom', () => {
  it('reads the tiers of the first own pricing table', () => {
    const layout: Layout = [
      { blockType: 'pricingTable', source: 'pricingPage' },
      {
        blockType: 'pricingTable',
        source: 'custom',
        tiers: [
          { name: 'Standard', price: '9 900 Kč', photoPrice: '0,15 Kč', cta: { label: 'Demo' } },
        ],
      },
    ]
    expect(pricingTiersFrom(layout).map((tier) => tier.photoPrice)).toEqual(['0,15 Kč'])
    expect(pricingTiersFrom([])).toEqual([])
  })
})

describe('/llms.txt variant section', () => {
  const base = { siteName: 'Robopipe', descriptions: {} }

  it('lists both variants per locale with the rule, the pricing page and the PDF', () => {
    const text = buildLlmsTxt([], {
      ...base,
      variants: { cs: variantComparisonFrom([comparison(true)]) },
      catalogueLocales: ['cs'],
    })
    const section = text.split('## Dvě varianty kontroly / Two inspection variants\n')[1]
    expect(section).toBeDefined()
    expect(section.trimEnd().split('\n\n').slice(0, 3)).toEqual([
      '### Dvě varianty kontroly',
      [
        '| | Kontrola z jedné fotky | Kontrola v taktu linky |',
        '|---|---|---|',
        '| Doba jednoho vyhodnocení | Do 5 sekund | Do 50 ms |',
        '| Internet | Nutný |  |',
      ].join('\n'),
      [
        '- Řádek jedna',
        '- Řádek dva',
        '- Řádek tři',
        `- ${SERVER_URL}/cs/cenik`,
        `- PDF: ${SERVER_URL}/api/catalogue/cs`,
      ].join('\n'),
    ])
  })

  it('leaves the PDF link out without a catalogue and the section out without variants', () => {
    const text = buildLlmsTxt([], {
      ...base,
      variants: { en: variantComparisonFrom([comparison(true)]) },
    })
    expect(text).toContain(`- ${SERVER_URL}/en/pricing`)
    expect(text).not.toContain('/api/catalogue/')
    expect(buildLlmsTxt([], base)).not.toContain('## Dvě varianty kontroly')
  })
})

describe('seed:two-variants', () => {
  const copy = readTwoVariantsCopy()
  const cs = { locale: 'cs' as const, canInsert: true, dryRun: false }
  const en = { locale: 'en' as const, canInsert: false, dryRun: false }

  it('cs and en copy have the same shape, so en fills the rows that cs created', () => {
    const shape = (c: TwoVariantsCopy) => ({
      columns: c.comparison.columns.length,
      rows: c.comparison.groups.map((group) => group.rows.map((row) => row.values.length)),
      cards: c.twoPaths.cards.map((card) => card.points.length),
      faqs: c.faqUpdates.map((faq) => faq.key),
      tiers: Object.keys(c.photoPrices),
    })
    expect(shape(copy.en)).toEqual(shape(copy.cs))
    expect(copy.cs.comparison.text.split('\n')).toHaveLength(3)
    expect(copy.en.comparison.text.split('\n')).toHaveLength(3)
    for (const c of [copy.cs, copy.en]) {
      expect(c.catalogueSettings.emailBody).toContain('{link}')
      for (const card of c.twoPaths.cards) expect(card.points.length).toBeLessThanOrEqual(3)
    }
  })

  it('photo price: cs texts in Kč, en texts in € like the en plan prices', () => {
    const texts = (c: TwoVariantsCopy) =>
      JSON.stringify([c.photoPrices, c.replacements.map((r) => r.new), c.faqUpdates])
    expect(texts(copy.cs)).toContain('0,15 Kč')
    expect(texts(copy.cs)).not.toContain('€')
    expect(texts(copy.en)).toContain('€0.006')
    expect(texts(copy.en)).toContain('€200')
    expect(texts(copy.en)).not.toMatch(/CZK|Kč/)
  })

  it('criteria 3 and 4: the new texts use the variant names and "within 5 seconds"', () => {
    for (const c of [copy.cs, copy.en]) {
      const { replacements, faqUpdates, ...rest } = c
      const texts = JSON.stringify([rest, replacements.map((r) => r.new), faqUpdates])
      expect(texts).not.toMatch(/online model|offline model|online modelu/i)
      expect(texts).not.toMatch(/až 5 sekund|up to 5 seconds|10 sekund|10 seconds/i)
      expect(texts).not.toMatch(/CAD/)
    }
    expect(JSON.stringify(copy.cs)).toContain('Kontrola z jedné fotky')
    expect(JSON.stringify(copy.en)).toContain('One-Photo Inspection')
  })

  it('replaceText swaps whole strings only and sees a repeated run', () => {
    const value = {
      a: 'funguje i offline',
      b: ['x funguje i offline'],
      c: { text: 'funguje i offline' },
    }
    const first = replaceText(value, 'funguje i offline', 'nové')
    expect(first).toEqual({
      value: { a: 'nové', b: ['x funguje i offline'], c: { text: 'nové' } },
      found: 2,
      done: false,
    })
    const again = replaceText(first.value, 'funguje i offline', 'nové')
    expect(again.found).toBe(0)
    expect(again.done).toBe(true)
  })

  const pricingLayout = (): Layout => [
    { blockType: 'hero', heading: 'Ceník', id: 'h' } as Layout[number],
    {
      blockType: 'pricingTable',
      source: 'custom',
      tiers: [
        { name: 'Standard', price: '9 900 Kč', cta: { label: 'Demo' } },
        { name: 'Pro', price: '14 900 Kč', cta: { label: 'Demo' } },
      ],
    },
  ]

  it('adds the comparison and the form under the hero once, then only updates', () => {
    const first = applyPricing(pricingLayout(), copy.cs, cs)
    expect(first.missing).toEqual([])
    expect(first.layout.map((block) => block.blockType)).toEqual([
      'hero',
      'planComparison',
      'catalogueForm',
      'pricingTable',
    ])
    const table = first.layout[3] as Extract<Layout[number], { blockType: 'pricingTable' }>
    expect(table.tiers?.map((tier) => tier.photoPrice)).toEqual([
      copy.cs.photoPrices.Standard,
      copy.cs.photoPrices.Pro,
    ])
    const second = applyPricing(first.layout, copy.cs, cs)
    expect(second.changes).toEqual([])
    expect(second.layout).toHaveLength(4)
  })

  it('the en pass fills the rows from cs and never adds a block', () => {
    const csLayout = applyPricing(pricingLayout(), copy.cs, cs).layout
    const step = applyPricing(csLayout, copy.en, en)
    expect(step.missing).toEqual([])
    const block = step.layout[1] as Extract<Layout[number], { blockType: 'planComparison' }>
    expect(block.columns.map((column) => column.name)).toEqual(copy.en.comparison.columns)
    expect(applyPricing(pricingLayout(), copy.en, en).missing).toEqual([
      'variant comparison: block missing, run the cs pass first',
      'catalogue form: block missing, run the cs pass first',
    ])
  })

  it('reports a missing tier', () => {
    const layout = pricingLayout().slice(0, 1)
    expect(applyPricing(layout, copy.cs, cs).missing).toEqual([
      'pricing tier "Standard"',
      'pricing tier "Pro"',
    ])
  })

  it('adds the two paths cards after the logo band with links and up to 3 points', () => {
    const layout: Layout = [
      { blockType: 'hero', heading: 'Home' } as Layout[number],
      { blockType: 'logoCloud', logos: [] } as unknown as Layout[number],
      { blockType: 'cta', heading: 'x' } as unknown as Layout[number],
    ]
    const step = applyTwoPaths(layout, copy.cs, [27, 20], cs)
    expect(step.layout[2]).toMatchObject({
      blockType: 'featureGrid',
      blockName: TWO_PATHS_BLOCK_NAME,
      features: [
        { title: 'Kontrola z jedné fotky', link: { type: 'internal', page: 27 } },
        { title: 'Kontrola v taktu linky', link: { type: 'internal', page: 20 } },
      ],
    })
    expect(applyTwoPaths(step.layout, copy.cs, [27, 20], cs).changes).toEqual([])
    expect(applyTwoPaths(layout, copy.cs, [null, 20], cs).missing).toEqual([
      'page "kamerova-kontrola-kusova-vyroba" for the card link',
    ])
  })

  it('header: the two items go before "Ceník" once, en only fills the empty label', () => {
    type Items = Parameters<typeof applyNavItems>[0]
    const internal = (label: string | null, page: number) => ({
      id: `row-${page}`,
      link: { label: label as string, type: 'internal' as const, page },
    })
    // Production on 30. 11.: 5 items, "Ceník" is the third.
    const items: Items = [
      internal('Obory', 3),
      {
        id: 'row-cs',
        link: { label: 'Případové studie', type: 'external', url: '/cs/case-studies' },
      },
      internal('Ceník', 2),
      { id: 'row-blog', link: { label: 'Blog', type: 'external', url: '/cs/blog' } },
      internal('Kontakt', 1),
    ]
    const ids = [27, 20]
    const wanted = (c: TwoVariantsCopy) =>
      c.navItems.map((item, i) => ({ label: item.label, pageId: ids[i] }))
    const labels = (list: Items) => list.map((item) => item.link.label)

    const first = applyNavItems(items, wanted(copy.cs), 2, cs)
    expect(labels(first.items)).toEqual([
      'Obory',
      'Případové studie',
      'Kusová výroba',
      'Pásová výroba',
      'Ceník',
      'Blog',
      'Kontakt',
    ])
    expect(first.items[2].link).toMatchObject({ type: 'internal', page: 27 })
    expect(first.items[3].link).toMatchObject({ type: 'internal', page: 20 })
    expect(first.changes).toEqual(['added "Kusová výroba"', 'added "Pásová výroba"'])

    // A repeated run, also with another label for the same target, adds nothing.
    const renamed = first.items.map((item, i) =>
      i === 2 ? { ...item, link: { ...item.link, label: 'Kusovka' } } : item,
    )
    expect(applyNavItems(renamed, wanted(copy.cs), 2, cs)).toEqual({
      items: renamed,
      changes: [],
      missing: [],
    })

    // en sees the rows from cs without an en label and fills only those.
    const enItems = first.items.map((item, i) =>
      i === 2 || i === 3
        ? { ...item, link: { ...item.link, label: null as unknown as string } }
        : item,
    )
    const enStep = applyNavItems(enItems, wanted(copy.en), 2, en)
    expect(labels(enStep.items).slice(2, 4)).toEqual(['Small batches', 'Conveyor lines'])
    expect(enStep.items).toHaveLength(7)
    expect(applyNavItems(enStep.items, wanted(copy.en), 2, en).changes).toEqual([])

    // en never adds a row. Without "Ceník" the cs pass adds at the end.
    expect(applyNavItems(items, wanted(copy.en), 2, en).missing).toHaveLength(2)
    expect(labels(applyNavItems(items.slice(0, 2), wanted(copy.cs), 2, cs).items)).toEqual([
      'Obory',
      'Případové studie',
      'Kusová výroba',
      'Pásová výroba',
    ])
  })

  it('header items and the "Two paths" cards lead to the same pages', () => {
    for (const c of [copy.cs, copy.en]) {
      expect(c.navItems.map((item) => item.page)).toEqual(c.twoPaths.cards.map((card) => card.page))
    }
  })

  it('text fixes: a missing old text is reported, an appended paragraph is added once', async () => {
    const toLexical = async (markdown: string) => ({
      root: { children: [{ type: 'paragraph', children: [{ type: 'text', text: markdown }] }] },
    })
    const layout = [
      {
        blockType: 'content',
        content: {
          root: { children: [{ type: 'paragraph', children: [{ type: 'text', text: 'A' }] }] },
        },
      },
    ] as unknown as Layout
    const fixes = {
      replacements: [{ slug: 'x', old: 'A', new: 'B' }],
      appends: [{ markdown: 'C' }],
    }
    const first = await applyTextFixes(layout, fixes, toLexical)
    expect(first.missing).toEqual([])
    expect(JSON.stringify(first.layout)).toContain('"text":"B"')
    expect(JSON.stringify(first.layout)).toContain('"text":"C"')
    const second = await applyTextFixes(first.layout, fixes, toLexical)
    expect(second.changes).toEqual([])
    const broken = await applyTextFixes(
      layout,
      { replacements: [{ slug: 'x', old: 'Z', new: 'B' }], appends: [] },
      toLexical,
    )
    expect(broken.missing).toEqual(['text "Z…"'])
  })
})
