import { describe, expect, it } from 'vitest'

import { buildLlmsTxt } from '@/lib/llmsTxt'
import { SERVER_URL } from '@/lib/paths'
import { pricingTiersFrom, variantComparisonFrom } from '@/lib/variantComparison'
import type { Page } from '@/payload-types'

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
        tiers: [{ name: 'Standard', price: '9 900 Kč', photoPrice: '0,15 Kč' }],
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
    const text = buildLlmsTxt([], { ...base, variants: { en: variantComparisonFrom([comparison(true)]) } })
    expect(text).toContain(`- ${SERVER_URL}/en/pricing`)
    expect(text).not.toContain('/api/catalogue/')
    expect(buildLlmsTxt([], base)).not.toContain('## Dvě varianty kontroly')
  })
})
