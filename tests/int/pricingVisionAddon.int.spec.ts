import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { VISION_ROW_ID } from '@/lib/variantComparison'
import type { Page } from '@/payload-types'
import { ADDON_IDS, applyAddonLayout, readPricingVisionAddonCopy } from '@/seed/pricingVisionAddon'

/** The pricing page of 16. 12. 2026 (production), shortened. Values per locale. */
const VISION = {
  cs: [
    '—',
    '0,15 Kč za kontrolu',
    '25 000 kontrol měsíčně v ceně, další za 0,15 Kč',
    'Individuálně',
  ],
  en: [
    '—',
    '€0.006 per inspection',
    '25,000 inspections per month included, then €0.006 each',
    'Custom',
  ],
}

const liveLayout = (locale: 'cs' | 'en') =>
  [
    {
      blockType: 'pricingTable',
      source: 'custom',
      tiers: [
        { name: 'Open source', price: 'Zdarma', features: [{ id: 'f1', text: 'GitHub' }] },
        {
          name: 'Standard',
          price: '9 900 Kč',
          features: [
            { id: 'f2', text: 'Kamera' },
            { id: 'cenik_vision_standard', text: `Robopipe Vision: ${VISION[locale][1]}` },
          ],
        },
        {
          name: 'Pro',
          price: '14 900 Kč',
          features: [{ id: 'cenik_vision_pro', text: `Robopipe Vision: ${VISION[locale][2]}` }],
        },
        { name: 'Enterprise', price: 'Individuálně', features: [] },
      ],
    },
    {
      blockType: 'planComparison',
      columns: ['Open source', 'Standard', 'Pro', 'Enterprise'].map((name) => ({ name })),
      groups: [
        {
          id: 'g0',
          label: locale === 'cs' ? 'Kontrola' : 'Inspection',
          rows: [
            { id: 'r0', label: 'Kamery a závody', values: [{ id: 'v0', value: 'Neomezeně' }] },
            {
              id: VISION_ROW_ID,
              label: 'Robopipe Vision',
              link: {
                type: 'external',
                url: `/${locale}/robopipe-vision`,
                label: 'Robopipe Vision',
              },
              values: VISION[locale].map((value, i) => ({ id: `vv${i}`, value })),
            },
          ],
        },
        { id: 'g1', label: 'Nasazení a podpora', rows: [{ id: 'r1', label: 'SLA', values: [] }] },
      ],
    },
  ] as unknown as Page['layout']

type Comparison = Extract<Page['layout'][number], { blockType: 'planComparison' }>
const comparisonOf = (layout: Page['layout']) =>
  layout.find((block) => block.blockType === 'planComparison') as Comparison
const copy = readPricingVisionAddonCopy()

describe('pricing: Robopipe Vision add-on (#86)', () => {
  it.each(['cs', 'en'] as const)('%s: moves Vision to the add-on block', (locale) => {
    const { layout, changes, missing } = applyAddonLayout(liveLayout(locale), copy[locale])
    expect(missing).toEqual([])
    expect(changes).toHaveLength(5)

    const { tiers } = layout[0] as unknown as { tiers: { features: { id: string }[] }[] }
    expect(tiers.flatMap((tier) => tier.features.map((feature) => feature.id))).toEqual([
      'f1',
      'f2',
    ])

    const groups = comparisonOf(layout).groups!
    expect(groups.map((group) => [group.id, Boolean(group.addon)])).toEqual([
      ['g0', false],
      ['g1', false],
      [ADDON_IDS.group, true],
    ])
    // Inspection row first, catalogue values, no highlight.
    expect(groups[0].rows!.map((row) => row.id)).toEqual([ADDON_IDS.inspectionRow, 'r0'])
    expect(groups[0].rows![0].label).toBe(copy[locale].inspection.label)
    expect(groups[0].rows![0].values!.map((cell) => cell.value)).toEqual(
      copy[locale].inspection.values,
    )
    // The Vision row moves with its id, link and prices. Only the note is new.
    const [vision] = groups[2].rows!
    expect(groups[2].label).toBe(copy[locale].addon.label)
    expect(vision).toMatchObject({ id: VISION_ROW_ID, note: copy[locale].addon.note })
    expect(vision.link).toMatchObject({ url: `/${locale}/robopipe-vision` })
    expect(vision.values!.map((cell) => cell.value)).toEqual(VISION[locale])
  })

  it('gives cs and en the same rows and ids (arrays are not localized)', () => {
    const ids = (locale: 'cs' | 'en') => {
      const { layout } = applyAddonLayout(liveLayout(locale), copy[locale])
      return comparisonOf(layout).groups!.map((group) => [
        group.id,
        group.rows!.map((row) => [row.id, row.values!.map((cell) => cell.id)]),
      ])
    }
    expect(ids('en')).toEqual(ids('cs'))
  })

  it.each(['cs', 'en'] as const)('%s: changes nothing on a second run', (locale) => {
    const first = applyAddonLayout(liveLayout(locale), copy[locale])
    const second = applyAddonLayout(first.layout, copy[locale])
    expect(second.changes).toEqual([])
    expect(second.missing).toEqual([])
    expect(second.layout).toEqual(first.layout)
  })

  it('reports a page without the Vision row as missing', () => {
    const layout = liveLayout('cs')
    const groups = comparisonOf(layout).groups!
    groups[0].rows = groups[0].rows!.filter((row) => row.id !== VISION_ROW_ID)
    expect(applyAddonLayout(layout, copy.cs).missing).toEqual([
      'Robopipe Vision row of the tier comparison',
    ])
  })

  // The website shows the texts of the catalogue PDF (catalogue/content), not new ones.
  it.each(['cs', 'en'] as const)('%s: uses the catalogue texts', (locale) => {
    const catalogue = JSON.parse(
      fs.readFileSync(path.resolve(`catalogue/content/${locale}.json`), 'utf8'),
    ).pricing
    expect(copy[locale].inspection).toEqual(catalogue.inspection)
    expect(copy[locale].addon).toEqual({
      label: catalogue.vision.group,
      note: catalogue.vision.note,
    })
  })
})
