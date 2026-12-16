import fs from 'node:fs'
import path from 'node:path'

import type { Locale } from '@/i18n/routing'
import { PRICING_SLUGS } from '@/lib/paths'
import { VISION_ROW_ID } from '@/lib/variantComparison'
import type { Page } from '@/payload-types'

import type { SeoGeoClient } from './remoteClient'

/**
 * Issue #86 (Filip 16. 12.): Robopipe Vision on the pricing page as in the catalogue PDF, page 2.
 * - No "Robopipe Vision" item in the tier features.
 * - The Vision row leaves the main tier comparison. It moves to an add-on group (a grey block
 *   under the table) with the catalogue note under its label.
 * - A first row "inspection in the unit at the line", with the catalogue values.
 * The Vision prices stay as they are: the row moves with its values. The copy is in
 * `seed-assets/copy/pricing-vision-addon/{cs,en}.json`, the same texts as `catalogue/content`.
 */
export type PricingVisionAddonCopy = {
  addon: { label: string; note: string }
  inspection: { label: string; values: string[] }
}

export type PricingVisionAddonReport = { changed: string[]; unchanged: string[]; missing: string[] }

const LOCALES: Locale[] = ['cs', 'en']

export const PRICING_VISION_ADDON_DIR = path.resolve(
  process.cwd(),
  'seed-assets/copy/pricing-vision-addon',
)

export const readPricingVisionAddonCopy = (
  dir = PRICING_VISION_ADDON_DIR,
): Record<Locale, PricingVisionAddonCopy> => {
  const read = (locale: Locale): PricingVisionAddonCopy =>
    JSON.parse(fs.readFileSync(path.join(dir, `${locale}.json`), 'utf8'))
  return { cs: read('cs'), en: read('en') }
}

/**
 * Fixed ids. Arrays are not localized, so the cs and en layouts must have the same rows with the
 * same ids, or the second write drops the texts of the first locale.
 */
export const ADDON_IDS = {
  group: 'cenik_vision_addon',
  inspectionRow: 'cenik_inspection_row',
  inspectionValue: (i: number) => `cenik_inspection_row_${i}`,
  /** Ids of the "Robopipe Vision" feature items of the tiers (#69, `PRICING_ROW_IDS.feature`). */
  feature: /^cenik_vision_/,
} as const

type Layout = Page['layout']
type Block = Layout[number]
type PlanComparisonBlock = Extract<Block, { blockType: 'planComparison' }>
type Group = NonNullable<PlanComparisonBlock['groups']>[number]
type Row = NonNullable<Group['rows']>[number]

type Step = { layout: Layout; changes: string[]; missing: string[] }

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

const cellValues = (row: Row | undefined) => (row?.values ?? []).map((cell) => cell.value ?? '')

/** The new layout of one locale. Returns no changes on a layout that has the add-on already. */
export const applyAddonLayout = (layout: Layout, copy: PricingVisionAddonCopy): Step => {
  const step: Step = { layout, changes: [], missing: [] }

  // 1. Tier features: no "Robopipe Vision" item.
  step.layout = step.layout.map((block) => {
    if (block.blockType !== 'pricingTable' || block.source === 'pricingPage') return block
    const tiers = (block.tiers ?? []).map((tier) => {
      const features = (tier.features ?? []).filter(
        (feature) => !ADDON_IDS.feature.test(feature.id ?? ''),
      )
      if (features.length === (tier.features ?? []).length) return tier
      step.changes.push(`Robopipe Vision item of "${tier.name}" removed`)
      return { ...tier, features }
    })
    return { ...block, tiers }
  })

  // 2. Tier comparison: the Vision row in the add-on group, the inspection row on top.
  const tierChanges = step.changes.length
  const index = step.layout.findIndex(
    (block) => block.blockType === 'planComparison' && block.isVariantComparison !== true,
  )
  if (index === -1) {
    step.missing.push('tier comparison')
    return step
  }
  const block = step.layout[index] as PlanComparisonBlock
  const columns = block.columns?.length ?? 0
  if (columns !== copy.inspection.values.length) {
    step.missing.push(
      `tier comparison: ${columns} columns, the copy has ${copy.inspection.values.length} values`,
    )
    return step
  }
  let groups: Group[] = [...(block.groups ?? [])]
  const visionRow = groups
    .flatMap((group) => group.rows ?? [])
    .find((row) => row.id === VISION_ROW_ID)
  if (!visionRow) {
    step.missing.push('Robopipe Vision row of the tier comparison')
    return step
  }

  // Out of the main groups.
  groups = groups.map((group) => {
    if (group.id === ADDON_IDS.group || !(group.rows ?? []).includes(visionRow)) return group
    step.changes.push(`Robopipe Vision row removed from "${group.label}"`)
    return { ...group, rows: (group.rows ?? []).filter((row) => row !== visionRow) }
  })

  // Into the add-on group, at the end.
  const addon: Group = {
    id: ADDON_IDS.group,
    label: copy.addon.label,
    addon: true,
    rows: [{ ...visionRow, note: copy.addon.note }],
  }
  const addonIndex = groups.findIndex((group) => group.id === ADDON_IDS.group)
  if (addonIndex === -1) {
    groups.push(addon)
    step.changes.push(`add-on group "${copy.addon.label}" added`)
  } else {
    const old = groups[addonIndex]
    const unchanged =
      old.label === addon.label &&
      old.addon === true &&
      (old.rows ?? []).length === 1 &&
      old.rows?.[0] === visionRow &&
      visionRow.note === copy.addon.note
    if (!unchanged) {
      groups[addonIndex] = { ...old, ...addon }
      step.changes.push(`add-on group "${copy.addon.label}"`)
    }
  }

  // Inspection row first in the first main group.
  const first = groups.findIndex((group) => !group.addon && group.id !== ADDON_IDS.group)
  if (first === -1) {
    step.missing.push('main group of the tier comparison')
    return step
  }
  const rows = [...(groups[first].rows ?? [])]
  const at = rows.findIndex((row) => row.id === ADDON_IDS.inspectionRow)
  const old = at === -1 ? undefined : rows[at]
  const wanted: Row = {
    ...old,
    id: ADDON_IDS.inspectionRow,
    label: copy.inspection.label,
    values: copy.inspection.values.map((value, i) => ({ id: ADDON_IDS.inspectionValue(i), value })),
  }
  const unchanged =
    at === 0 &&
    old?.label === wanted.label &&
    same(
      (old?.values ?? []).map((cell) => cell.id),
      wanted.values.map((cell) => cell.id),
    ) &&
    same(cellValues(old), copy.inspection.values)
  if (!unchanged) {
    if (at !== -1) rows.splice(at, 1)
    rows.unshift(wanted)
    groups[first] = { ...groups[first], rows }
    step.changes.push(`row "${copy.inspection.label}" ${at === -1 ? 'added' : 'updated'}`)
  }

  if (step.changes.length > tierChanges) {
    step.layout = step.layout.map((item, i) => (i === index ? { ...block, groups } : item))
  }
  return step
}

const findPage = async (client: SeoGeoClient, slug: string, locale: Locale) => {
  const { docs } = await client.find({
    collection: 'pages',
    where: { slug: { equals: slug } },
    locale,
    // Never read the cs text for an empty en field: the update would store it as en.
    fallbackLocale: false,
    depth: 0,
    limit: 1,
    draft: false,
  })
  return (docs[0] as Page | undefined) ?? null
}

/**
 * Applies the add-on to the pricing page. Both locales are read first and planned from the same
 * rows, then written cs and en. A repeated run changes nothing. With anything missing it writes
 * nothing, unless `allowMissing` (a fresh local seed only).
 */
export const applyPricingVisionAddon = async (
  client: SeoGeoClient,
  copy: Record<Locale, PricingVisionAddonCopy>,
  { dryRun, allowMissing = false }: { dryRun: boolean; allowMissing?: boolean },
): Promise<PricingVisionAddonReport> => {
  const report: PricingVisionAddonReport = { changed: [], unchanged: [], missing: [] }
  const plans: { locale: Locale; id: number; layout: Layout }[] = []
  for (const locale of LOCALES) {
    const slug = PRICING_SLUGS[locale]
    const page = await findPage(client, slug, locale)
    const label = `${locale} pages (${slug})`
    if (!page) {
      report.missing.push(`${label}: page missing`)
      continue
    }
    const step = applyAddonLayout(page.layout, copy[locale])
    report.missing.push(...step.missing.map((item) => `${label}: ${item}`))
    if (!step.changes.length) {
      report.unchanged.push(`${label}#${page.id}`)
      continue
    }
    report.changed.push(`${label}#${page.id}: ${step.changes.join('; ')}`)
    plans.push({ locale, id: page.id, layout: step.layout })
  }
  if (dryRun || (report.missing.length && !allowMissing)) return report
  for (const plan of plans) {
    await client.update({
      collection: 'pages',
      id: plan.id,
      locale: plan.locale,
      depth: 0,
      data: { layout: plan.layout, _status: 'published' },
    })
  }
  return report
}
