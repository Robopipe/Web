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
      tiers: Object.keys(c.pricing.features),
      comparisonRow: c.pricing.comparisonRow.values.length,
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
      JSON.stringify([c.pricing, c.replacements.map((r) => r.new), c.faqUpdates])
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

  const CONTACT_ID = 15

  /** Pricing page as #69 left it: variant comparison, form, tiers with photo prices, tables. */
  const pricingLayout = (): Layout => [
    { blockType: 'hero', heading: 'Ceník', id: 'h' } as Layout[number],
    comparison(true),
    { blockType: 'catalogueForm', heading: 'Stáhnout', text: 'Obě varianty' },
    {
      blockType: 'pricingTable',
      source: 'custom',
      tiers: [
        {
          name: 'Standard',
          price: '9 900 Kč',
          photoPrice: 'Kontrola z jedné fotky: 0,15 Kč',
          features: [{ id: 'f1', text: 'Podpora e-mailem' }],
          cta: { label: 'Demo' },
        },
        { name: 'Pro', price: '14 900 Kč', photoPrice: '5 000 Kč', cta: { label: 'Demo' } },
        { name: 'Enterprise', price: 'Individuálně', cta: { label: 'Demo' } },
      ],
    },
    {
      blockType: 'planComparison',
      heading: 'Porovnání tarifů',
      columns: ['Open source', 'Standard', 'Pro', 'Enterprise'].map((name) => ({ name })),
      groups: [
        {
          label: 'Kontrola',
          rows: [{ id: 'r1', label: 'Kamery', values: [{ value: '✓' }, { value: '✓' }] }],
        },
        { label: 'Nasazení a podpora', rows: [] },
      ],
    },
    {
      blockType: 'ctaBanner',
      heading: 'Pomůžeme vám vybrat vhodný tarif',
      links: [
        { id: 'l1', link: { label: 'Domluvit demo', type: 'internal', page: null } },
        { id: 'l2', link: { label: 'Kontaktovat obchod', type: 'internal', page: null } },
      ],
    },
  ]

  type Of<T extends Layout[number]['blockType']> = Extract<Layout[number], { blockType: T }>
  const blockOf = <T extends Layout[number]['blockType']>(layout: Layout, type: T) =>
    layout.find((block) => block.blockType === type) as Of<T>
  const tableOf = (layout: Layout) =>
    layout.find(
      (block) => block.blockType === 'planComparison' && !block.isVariantComparison,
    ) as Of<'planComparison'>

  it('cs pass: removes the variants, keeps the form under the hero, adds the Vision items', () => {
    const first = applyPricing(pricingLayout(), copy.cs, cs, CONTACT_ID)
    expect(first.missing).toEqual([])
    expect(first.layout.map((block) => block.blockType)).toEqual([
      'hero',
      'catalogueForm',
      'pricingTable',
      'planComparison',
      'ctaBanner',
    ])
    expect(blockOf(first.layout, 'catalogueForm').text).toBe(
      'Parametry a ceník v jednom PDF. Pošleme vám ho e-mailem.',
    )

    const vision = { label: 'Robopipe Vision', type: 'external', url: '/cs/robopipe-vision' }
    const tiers = blockOf(first.layout, 'pricingTable').tiers ?? []
    expect(tiers.map((tier) => tier.photoPrice ?? null)).toEqual([null, null, null])
    expect(tiers[0].features?.map((feature) => feature.text)).toEqual([
      'Podpora e-mailem',
      'Robopipe Vision (0,15 Kč / kontrolu)',
    ])
    expect(tiers[0].features?.[1]).toMatchObject({ id: 'cenik_vision_standard', link: vision })
    expect(tiers[1].features).toEqual([
      expect.objectContaining({
        id: 'cenik_vision_pro',
        text: 'Robopipe Vision: 25 000 kontrol měsíčně v ceně',
      }),
    ])
    expect(tiers[2].features ?? []).toEqual([])

    const rows = tableOf(first.layout).groups?.[0].rows ?? []
    expect(rows.map((row) => row.label)).toEqual(['Kamery', 'Robopipe Vision'])
    expect(rows[1]).toMatchObject({ id: 'cenik_vision_row', link: vision })
    expect(rows[1].values?.map((cell) => cell.value)).toEqual([
      '–',
      '0,15 Kč / kontrolu',
      '25 000 kontrol měsíčně v ceně',
      'Individuálně',
    ])

    expect(blockOf(first.layout, 'ctaBanner').links).toEqual([
      {
        id: 'cenik_cta_demo',
        link: {
          label: 'Domluvit demo',
          type: 'internal',
          page: CONTACT_ID,
          url: null,
          newTab: false,
        },
      },
      {
        id: 'cenik_cta_catalogue',
        link: {
          label: 'Stáhnout katalog',
          type: 'external',
          page: null,
          url: '#catalogue',
          newTab: false,
        },
      },
    ])

    const second = applyPricing(first.layout, copy.cs, cs, CONTACT_ID)
    expect(second.changes).toEqual([])
    expect(second.layout).toEqual(first.layout)
  })

  it('adds the catalogue form under the hero when the page has none', () => {
    const layout = pricingLayout().filter((block) => block.blockType !== 'catalogueForm')
    const step = applyPricing(layout, copy.cs, cs, CONTACT_ID)
    expect(step.layout.map((block) => block.blockType).slice(0, 2)).toEqual([
      'hero',
      'catalogueForm',
    ])
  })

  it('the en pass fills the rows from cs and never adds or removes a block or row', () => {
    const csLayout = applyPricing(pricingLayout(), copy.cs, cs, CONTACT_ID).layout
    // A real en pass reads the en texts: the comparison group is "Inspection" there.
    const enLayout = csLayout.map((block) =>
      block.blockType === 'planComparison'
        ? {
            ...block,
            groups: block.groups?.map((group, i) =>
              i ? group : { ...group, label: 'Inspection' },
            ),
          }
        : block,
    )
    const step = applyPricing(enLayout, copy.en, en, CONTACT_ID)
    expect(step.missing).toEqual([])
    expect(step.layout).toHaveLength(csLayout.length)
    const tiers = blockOf(step.layout, 'pricingTable').tiers ?? []
    expect(tiers[0].features?.[1]).toMatchObject({
      text: 'Robopipe Vision (€0.006 / inspection)',
      link: { label: 'Robopipe Vision', url: '/en/robopipe-vision' },
    })
    expect(tiers[1].features?.[0].text).toBe(
      'Robopipe Vision: 25,000 inspections per month included',
    )
    expect(blockOf(step.layout, 'ctaBanner').links?.map((row) => row.link.label)).toEqual([
      'Book a demo',
      'Download the catalogue',
    ])
    const rows = tableOf(step.layout).groups?.[0].rows ?? []
    expect(rows.map((row) => row.id)).toEqual(['r1', 'cenik_vision_row'])
    expect(rows[1].values?.map((cell) => cell.value)).toEqual([
      '–',
      '€0.006 / inspection',
      '25,000 inspections per month included',
      'Custom',
    ])

    // Without the cs pass the en pass adds nothing and reports it. It never removes a block.
    const before = applyPricing(pricingLayout(), copy.en, en, CONTACT_ID)
    expect(
      before.layout.some((block) => 'isVariantComparison' in block && block.isVariantComparison),
    ).toBe(true)
    expect(before.missing).toEqual([
      'Robopipe Vision item of "Standard": block missing, run the cs pass first',
      'Robopipe Vision item of "Pro": block missing, run the cs pass first',
      'tier comparison with the group "Inspection"',
      'CTA banner buttons: block missing, run the cs pass first',
    ])
  })

  it('reports a missing tier, a missing comparison group and a missing contact page', () => {
    const layout = pricingLayout().slice(0, 1)
    expect(applyPricing(layout, copy.cs, cs, CONTACT_ID).missing).toEqual([
      'pricing tier "Standard"',
      'pricing tier "Pro"',
      'tier comparison with the group "Kontrola"',
      'CTA banner',
    ])
    expect(applyPricing(pricingLayout(), copy.cs, cs, null).missing).toEqual(['page "kontakt"'])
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
