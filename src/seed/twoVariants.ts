import fs from 'node:fs'
import path from 'node:path'

import { markdownToLexical } from '@/jobs/markdown'
import type { Locale } from '@/i18n/routing'
import { PRICING_SLUGS, PRIVACY_SLUGS } from '@/lib/paths'
import { VISION_ROW_ID } from '@/lib/variantComparison'
import type { Faq, Header, Page } from '@/payload-types'

import type { SeoGeoClient } from './remoteClient'

/**
 * Content of issue #69: two inspection variants, the photo price, the "Two paths" cards, the
 * catalogue form and its settings, text fixes, FAQs and the privacy paragraph. The copy lives in
 * `seed-assets/copy/two-variants/{cs,en}.json`. The script reads it at run time (never a static
 * import: the Docker build context has no `seed-assets`).
 */

export type TwoVariantsCopy = {
  /**
   * Comparison of the two variants. Not on the website since pricing round 1 (10. 12.): the seed
   * removes the block. The catalogue PDF reads it as the facts of the variants (round 2).
   */
  comparison: {
    heading: string
    /** Choice rule, 3 lines. */
    text: string
    columns: string[]
    groups: { label: string; rows: { label: string; values: string[] }[] }[]
  }
  /** Pricing page, round 1 of 10. 12. */
  pricing: {
    /** "Robopipe Vision" link: the label is the linked part of the texts below. */
    vision: { label: string; url: string }
    /** Feature item per tier name in this locale, added at the end of the tier features. */
    features: Record<string, string>
    /** Row at the end of the group `group` of the tier comparison. One value per column. */
    comparisonRow: { group: string; values: string[] }
    /** CTA banner buttons. `demoPage` is the slug of the contact page in this locale. */
    cta: { demoLabel: string; demoPage: string; catalogueLabel: string }
  }
  twoPaths: {
    heading: string
    text: string
    cards: { title: string; text: string; points: string[]; linkLabel: string; page: string }[]
  }
  catalogueForm: { heading: string; text: string }
  catalogueSettings: { emailSubject: string; emailBody: string; newsletterConsentText: string }
  /**
   * `old` is a whole string field or the whole text of one Lexical text node. `previous` lists
   * earlier `new` texts (pricing round 2): a database that already has one of them gets `new`.
   */
  replacements: { slug: string; old: string; new: string; previous?: string[] }[]
  /**
   * A Markdown paragraph at the end of the first content block of the page. A paragraph with the
   * text of a `previous` version is replaced in place.
   */
  appends: { slug: string; markdown: string; previous?: string[] }[]
  privacy: { markdown: string; previous?: string[] }
  /**
   * `key` pairs the cs and en entries. An entry with `pages` (cs only) creates the FAQ when no
   * FAQ has the question and adds it to the first FAQ block of each page. `previousQuestions`
   * (cs) finds a FAQ that still has an earlier question.
   */
  faqUpdates: {
    key: string
    question: string
    previousQuestions?: string[]
    answer: string
    pages?: string[]
  }[]
  /** Header items before "Ceník", in this order. `page` is the slug in this locale. */
  navItems: { label: string; page: string }[]
}

export type TwoVariantsReport = { changed: string[]; unchanged: string[]; missing: string[] }

/**
 * Name of the Google Ads conversion action for a catalogue request (issue #69, change by Filip on
 * 30. 11.). No diacritics, as the other names. The seed never sets the value: Filip sets it.
 */
export const CATALOGUE_CONVERSION_NAME = 'Stazeni katalogu'

/** `blockName` that marks the "Two paths" block on the home page. */
export const TWO_PATHS_BLOCK_NAME = 'Two paths (#69)'

const LOCALES: Locale[] = ['cs', 'en']

export const TWO_VARIANTS_DIR = path.resolve(process.cwd(), 'seed-assets/copy/two-variants')

export const readTwoVariantsCopy = (dir = TWO_VARIANTS_DIR): Record<Locale, TwoVariantsCopy> => {
  const read = (locale: Locale): TwoVariantsCopy =>
    JSON.parse(fs.readFileSync(path.join(dir, `${locale}.json`), 'utf8'))
  return { cs: read('cs'), en: read('en') }
}

type Layout = Page['layout']
type Block = Layout[number]
type Node = { type?: string; text?: string; children?: Node[] }

const plainText = (node: Node): string => node.text ?? (node.children ?? []).map(plainText).join('')

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/**
 * Replaces every string equal to `old` (a string field or a Lexical text node) with `next`.
 * `found` counts the old strings, `done` tells that `next` is already there (a repeated run).
 */
export const replaceText = <T>(
  value: T,
  old: string,
  next: string,
): { value: T; found: number; done: boolean } => {
  let found = 0
  let done = false
  const walk = (item: unknown): unknown => {
    if (typeof item === 'string') {
      if (item === old) {
        found += 1
        return next
      }
      if (item === next) done = true
      return item
    }
    if (Array.isArray(item)) return item.map(walk)
    if (item && typeof item === 'object') {
      return Object.fromEntries(Object.entries(item).map(([key, child]) => [key, walk(child)]))
    }
    return item
  }
  return { value: walk(value) as T, found, done }
}

/** Index after the hero, so a new block goes right under it. */
const afterHero = (layout: Layout): number => {
  const hero = layout.findIndex((block) => block.blockType === 'hero')
  return hero === -1 ? 0 : hero + 1
}

/** Index of the tier comparison (a `planComparison` that is not the variant comparison). */
const tierComparisonIndex = (layout: Layout): number =>
  layout.findIndex(
    (block) => block.blockType === 'planComparison' && block.isVariantComparison !== true,
  )

type Step = { layout: Layout; changes: string[]; missing: string[] }

/** Pass of one locale. Only the first (cs) pass may add blocks or rows. */
type Pass = { locale: Locale; canInsert: boolean; dryRun: boolean }

const notYet = (pass: Pass, what: string, step: Step) => {
  // In a dry run the cs pass did not write, so the en pass cannot see the new block.
  if (pass.dryRun) step.changes.push(`${what} (with the cs insert)`)
  else step.missing.push(`${what}: block missing, run the cs pass first`)
}

type PricingTableBlock = Extract<Block, { blockType: 'pricingTable' }>
type PricingTier = NonNullable<PricingTableBlock['tiers']>[number]
type PlanComparisonBlock = Extract<Block, { blockType: 'planComparison' }>
type ComparisonRow = NonNullable<NonNullable<PlanComparisonBlock['groups']>[number]['rows']>[number]
type CTABannerBlock = Extract<Block, { blockType: 'ctaBanner' }>
type LinkValue = {
  label?: string | null
  type?: 'internal' | 'external' | null
  page?: number | Page | null
  url?: string | null
  newTab?: boolean | null
}

/**
 * Fixed ids of the rows that the cs pass adds to the pricing page. Arrays are not localized, so
 * the en pass finds the same rows by these ids and fills their en texts.
 */
export const PRICING_ROW_IDS = {
  feature: (tier: string) => `cenik_vision_${tier.toLowerCase()}`,
  comparisonRow: VISION_ROW_ID,
  ctaDemo: 'cenik_cta_demo',
  ctaCatalogue: 'cenik_cta_catalogue',
} as const

/** Anchor of the catalogue form (`CatalogueForm` block). */
const CATALOGUE_ANCHOR = '#catalogue'

/** Link fields in one shape, so a link from the database compares with a planned one. */
const linkShape = (link: LinkValue | null | undefined) => ({
  label: link?.label ?? null,
  type: link?.type ?? 'internal',
  page: link?.page && typeof link.page === 'object' ? link.page.id : (link?.page ?? null),
  url: link?.url ?? null,
  newTab: link?.newTab ?? false,
})

/**
 * Pricing page (issue #69, pricing rounds 1 and 2 of 10. 12.): no variant comparison, the
 * catalogue form right after the tier comparison (under the hero without one), no photo price under the tier prices, a "Robopipe Vision" item in the Standard
 * and Pro features and a row in the tier comparison, and the CTA banner with "book a demo" and
 * "download the catalogue". `contactPageId` is the target of "book a demo".
 */
export const applyPricing = (
  layout: Layout,
  copy: TwoVariantsCopy,
  pass: Pass,
  contactPageId: number | null,
): Step => {
  const step: Step = { layout: [...layout], changes: [], missing: [] }
  const { pricing } = copy
  const visionLink = linkShape({
    label: pricing.vision.label,
    type: 'external',
    url: pricing.vision.url,
  })

  // Round 1 removed the variant comparison from the page. Blocks are the same in all locales.
  if (pass.canInsert) {
    const kept = step.layout.filter(
      (block) => !(block.blockType === 'planComparison' && block.isVariantComparison === true),
    )
    if (kept.length !== step.layout.length) {
      step.layout = kept
      step.changes.push('variant comparison removed')
    }
  }

  // Round 2: the form goes right after the tier comparison, before the installation section.
  const formAt = (layout: Layout) => {
    const comparison = tierComparisonIndex(layout)
    return comparison === -1 ? afterHero(layout) : comparison + 1
  }
  let formIndex = step.layout.findIndex((block) => block.blockType === 'catalogueForm')
  if (formIndex === -1) {
    if (pass.canInsert) {
      step.layout.splice(formAt(step.layout), 0, {
        blockType: 'catalogueForm',
        ...copy.catalogueForm,
      } as Block)
      step.changes.push('catalogue form added after the tier comparison')
    } else notYet(pass, 'catalogue form', step)
  } else {
    if (pass.canInsert) {
      const [form] = step.layout.splice(formIndex, 1)
      const at = formAt(step.layout)
      step.layout.splice(at, 0, form)
      if (at !== formIndex) step.changes.push('catalogue form moved after the tier comparison')
      formIndex = at
    }
    const block = step.layout[formIndex] as Extract<Block, { blockType: 'catalogueForm' }>
    if (block.heading !== copy.catalogueForm.heading || block.text !== copy.catalogueForm.text) {
      step.layout[formIndex] = { ...block, ...copy.catalogueForm }
      step.changes.push('catalogue form texts')
    }
  }

  // Tiers: no photo price, one "Robopipe Vision" item at the end of the features.
  const editTier = (tier: PricingTier): PricingTier => {
    let next = tier
    if (tier.photoPrice) {
      next = { ...next, photoPrice: null }
      step.changes.push(`photo price of "${tier.name}" removed`)
    }
    const text = pricing.features[tier.name]
    if (text === undefined) return next
    const id = PRICING_ROW_IDS.feature(tier.name)
    const features = [...(next.features ?? [])]
    const index = features.findIndex((feature) => feature.id === id)
    const wanted = { id, text, link: visionLink }
    if (index === -1) {
      if (!pass.canInsert) {
        notYet(pass, `Robopipe Vision item of "${tier.name}"`, step)
        return next
      }
      features.push(wanted)
      step.changes.push(`Robopipe Vision item of "${tier.name}" added`)
    } else {
      const old = features[index]
      if (old.text === text && same(linkShape(old.link), visionLink)) return next
      features[index] = { ...old, ...wanted }
      step.changes.push(`Robopipe Vision item of "${tier.name}"`)
    }
    return { ...next, features }
  }
  step.layout = step.layout.map((block) =>
    block.blockType !== 'pricingTable' || block.source === 'pricingPage'
      ? block
      : { ...block, tiers: (block.tiers ?? []).map(editTier) },
  )
  for (const name of Object.keys(pricing.features)) {
    const hasTier = step.layout.some(
      (block) =>
        block.blockType === 'pricingTable' &&
        block.source !== 'pricingPage' &&
        (block.tiers ?? []).some((tier) => tier.name === name),
    )
    if (!hasTier) step.missing.push(`pricing tier "${name}"`)
  }

  // Tier comparison: a "Robopipe Vision" row at the end of the inspection group.
  const { comparisonRow } = pricing
  const comparisonIndex = step.layout.findIndex(
    (block) =>
      block.blockType === 'planComparison' &&
      block.isVariantComparison !== true &&
      (block.groups ?? []).some((group) => group.label === comparisonRow.group),
  )
  if (comparisonIndex === -1) {
    step.missing.push(`tier comparison with the group "${comparisonRow.group}"`)
  } else {
    const block = step.layout[comparisonIndex] as PlanComparisonBlock
    const columns = block.columns?.length ?? 0
    if (columns !== comparisonRow.values.length) {
      step.missing.push(
        `tier comparison: ${columns} columns, the copy has ${comparisonRow.values.length} values`,
      )
    } else {
      const groups = (block.groups ?? []).map((group) => {
        if (group.label !== comparisonRow.group) return group
        const rows = [...(group.rows ?? [])]
        const index = rows.findIndex((row) => row.id === PRICING_ROW_IDS.comparisonRow)
        const old: ComparisonRow | undefined = rows[index]
        const wanted: ComparisonRow = {
          id: PRICING_ROW_IDS.comparisonRow,
          label: pricing.vision.label,
          link: visionLink,
          values: comparisonRow.values.map((value, i) => ({ id: old?.values?.[i]?.id, value })),
        }
        if (!old) {
          if (!pass.canInsert) {
            notYet(pass, 'Robopipe Vision row of the tier comparison', step)
            return group
          }
          rows.push(wanted)
          step.changes.push('Robopipe Vision row of the tier comparison added')
        } else {
          const unchanged =
            old.label === wanted.label &&
            same(linkShape(old.link), visionLink) &&
            same(
              (old.values ?? []).map((cell) => cell.value),
              comparisonRow.values,
            )
          if (unchanged) return group
          rows[index] = wanted
          step.changes.push('Robopipe Vision row of the tier comparison')
        }
        return { ...group, rows }
      })
      step.layout[comparisonIndex] = { ...block, groups }
    }
  }

  // CTA banner at the end: "book a demo" (main) and "download the catalogue".
  let ctaIndex = step.layout.length - 1
  while (ctaIndex >= 0 && step.layout[ctaIndex].blockType !== 'ctaBanner') ctaIndex -= 1
  if (ctaIndex === -1) step.missing.push('CTA banner')
  else if (contactPageId === null) step.missing.push(`page "${pricing.cta.demoPage}"`)
  else {
    const block = step.layout[ctaIndex] as CTABannerBlock
    const wanted = [
      {
        id: PRICING_ROW_IDS.ctaDemo,
        link: {
          label: pricing.cta.demoLabel,
          type: 'internal' as const,
          page: contactPageId,
          url: null,
          newTab: false,
        },
      },
      {
        id: PRICING_ROW_IDS.ctaCatalogue,
        link: {
          label: pricing.cta.catalogueLabel,
          type: 'external' as const,
          page: null,
          url: CATALOGUE_ANCHOR,
          newTab: false,
        },
      },
    ]
    const links = block.links ?? []
    const sameRows = same(
      links.map((row) => row.id),
      wanted.map((row) => row.id),
    )
    const sameLinks = same(
      links.map((row) => linkShape(row.link)),
      wanted.map((row) => row.link),
    )
    if (!sameRows && !pass.canInsert) notYet(pass, 'CTA banner buttons', step)
    else if (!sameRows || !sameLinks) {
      step.layout[ctaIndex] = { ...block, links: wanted }
      step.changes.push('CTA banner buttons')
    }
  }
  return step
}

/**
 * Value without row ids and with sorted keys. The database returns keys in its own order and
 * new rows have no id yet, so a repeated run with the same texts finds no change.
 */
export const withoutIds = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(withoutIds)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => key !== 'id')
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, withoutIds(item)]),
    )
  }
  return value
}

/** The "Two paths" cards on the home page, after the logo band under the hero. */
export const applyTwoPaths = (
  layout: Layout,
  copy: TwoVariantsCopy,
  pageIds: (number | null)[],
  pass: Pass,
): Step => {
  const step: Step = { layout: [...layout], changes: [], missing: [] }
  const { twoPaths } = copy
  pageIds.forEach((id, i) => {
    if (id === null) step.missing.push(`page "${twoPaths.cards[i]?.page}" for the card link`)
  })
  if (step.missing.length) return step

  const index = step.layout.findIndex(
    (block) => block.blockType === 'featureGrid' && block.blockName === TWO_PATHS_BLOCK_NAME,
  )
  const old =
    index === -1 ? null : (step.layout[index] as Extract<Block, { blockType: 'featureGrid' }>)
  if (old && old.features.length !== twoPaths.cards.length && !pass.canInsert) {
    step.missing.push('two paths: cards differ from the cs copy')
    return step
  }
  const block = {
    ...(old ?? { blockType: 'featureGrid', blockName: TWO_PATHS_BLOCK_NAME, background: 'light' }),
    heading: twoPaths.heading,
    text: twoPaths.text,
    columns: '2',
    features: twoPaths.cards.map((card, i) => ({
      ...(old?.features[i] ?? {}),
      title: card.title,
      text: card.text,
      points: card.points.map((text) => ({ text })),
      link: {
        ...old?.features[i]?.link,
        label: card.linkLabel,
        type: 'internal',
        page: pageIds[i],
      },
    })),
  } as Block

  if (!old) {
    if (!pass.canInsert) {
      notYet(pass, 'two paths', step)
      return step
    }
    let at = afterHero(step.layout)
    if (step.layout[at]?.blockType === 'logoCloud') at += 1
    step.layout.splice(at, 0, block)
    step.changes.push('two paths cards added')
  } else if (!same(withoutIds(old), withoutIds(block))) {
    step.layout[index] = block
    step.changes.push('two paths texts')
  }
  return step
}

/** Text fixes and appended paragraphs of one page in one locale. */
export const applyTextFixes = async (
  layout: Layout,
  fixes: {
    replacements: TwoVariantsCopy['replacements']
    appends: { markdown: string; previous?: string[] }[]
  },
  toLexical: (markdown: string) => Promise<{ root: { children: unknown[] } }>,
): Promise<Step> => {
  const step: Step = { layout, changes: [], missing: [] }
  for (const { old, new: next, previous = [] } of fixes.replacements) {
    let found = 0
    let done = false
    for (const text of [old, ...previous]) {
      const result = replaceText(step.layout, text, next)
      step.layout = result.value
      found += result.found
      done ||= result.done
    }
    if (found) step.changes.push(`replaced "${old.slice(0, 40)}…"`)
    else if (!done) step.missing.push(`text "${old.slice(0, 60)}…"`)
  }
  for (const { markdown, previous = [] } of fixes.appends) {
    const nodes = (await toLexical(markdown)).root.children as Node[]
    const texts = nodes.map(plainText)
    const index = step.layout.findIndex((block) => block.blockType === 'content')
    if (index === -1) {
      step.missing.push('content block for the appended paragraph')
      continue
    }
    const block = step.layout[index] as Extract<Block, { blockType: 'content' }>
    // A paragraph of an earlier version gets the node at the same place of the new version.
    const older = new Map<string, Node>()
    for (const version of previous) {
      const oldNodes = (await toLexical(version)).root.children as Node[]
      oldNodes.forEach((node, i) => {
        const text = plainText(node)
        if (nodes[i] && texts[i] !== text) older.set(text, nodes[i])
      })
    }
    let replaced = false
    const children = ((block.content?.root.children ?? []) as Node[]).map((child) => {
      const next = older.get(plainText(child))
      if (!next) return child
      replaced = true
      return next
    })
    const present = new Set(children.map(plainText))
    const fresh = nodes.filter((_, i) => !present.has(texts[i]))
    if (!fresh.length && !replaced) continue
    step.layout = step.layout.map((item, i) =>
      i === index
        ? ({
            ...block,
            content: {
              ...block.content,
              root: { ...block.content.root, children: [...children, ...fresh] },
            },
          } as Block)
        : item,
    )
    step.changes.push(`${replaced ? 'updated' : 'appended'} "${texts[0]?.slice(0, 40)}…"`)
  }
  return step
}

type NavItem = NonNullable<Header['navItems']>[number]

const pageIdOf = (page: NavItem['link']['page']): number | null =>
  page == null ? null : typeof page === 'object' ? page.id : page

/**
 * Header items of #69 (change by Filip on 30. 11.). The cs pass adds a missing item before the
 * pricing item (at the end without one). An item with the same target page is never added
 * twice. The en pass only fills an empty en label. A label that someone edited stays.
 */
export const applyNavItems = (
  items: NavItem[],
  wanted: { label: string; pageId: number }[],
  pricingId: number | null,
  pass: Pass,
): { items: NavItem[]; changes: string[]; missing: string[] } => {
  const result = [...items]
  const changes: string[] = []
  const missing: string[] = []
  const indexOf = (pageId: number) =>
    result.findIndex(
      (item) => item.link?.type === 'internal' && pageIdOf(item.link.page) === pageId,
    )
  // Issue #70: once the header has a submenu, the top level is final. The solution pages are
  // in the submenu, the footer or the pricing page. Never add them back.
  if (items.some((item) => (item.groups?.length ?? 0) > 0)) return { items, changes, missing }
  for (const { label, pageId } of wanted) {
    const at = indexOf(pageId)
    if (at >= 0) {
      if (!result[at].link.label) {
        result[at] = { ...result[at], link: { ...result[at].link, label } }
        changes.push(`label "${label}"`)
      }
      continue
    }
    if (!pass.canInsert) {
      if (pass.dryRun) changes.push(`label "${label}" (with the cs insert)`)
      else missing.push(`item "${label}": missing, run the cs pass first`)
      continue
    }
    const pricing = pricingId === null ? -1 : indexOf(pricingId)
    const item: NavItem = { link: { label, type: 'internal', page: pageId, newTab: false } }
    result.splice(pricing >= 0 ? pricing : result.length, 0, item)
    changes.push(`added "${label}"`)
  }
  return { items: result, changes, missing }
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
 * Applies the whole #69 content. `dryRun` only reports. Repeated runs change nothing.
 * A real run first plans: when anything is missing, it writes nothing and returns the plan
 * (the CLI exits with code 2). `allowMissing` (fresh local seed only) writes what it can.
 */
export const applyTwoVariants = async (
  client: SeoGeoClient,
  copy: Record<Locale, TwoVariantsCopy>,
  { dryRun, allowMissing = false }: { dryRun: boolean; allowMissing?: boolean },
): Promise<TwoVariantsReport> => {
  if (!dryRun && !allowMissing) {
    const plan = await runTwoVariants(client, copy, true)
    if (plan.missing.length) return plan
  }
  return runTwoVariants(client, copy, dryRun)
}

const runTwoVariants = async (
  client: SeoGeoClient,
  copy: Record<Locale, TwoVariantsCopy>,
  dryRun: boolean,
): Promise<TwoVariantsReport> => {
  const report: TwoVariantsReport = { changed: [], unchanged: [], missing: [] }
  const toLexical = (markdown: string) =>
    markdownToLexical(client.config, markdown) as Promise<{ root: { children: unknown[] } }>

  /** Reads the page per locale (cs first), changes the layout and publishes it. */
  const editPage = async (
    slugs: Partial<Record<Locale, string>>,
    edit: (layout: Layout, pass: Pass, page: Page) => Promise<Step> | Step,
  ) => {
    for (const locale of LOCALES.filter((one) => slugs[one])) {
      const pass: Pass = { locale, canInsert: locale === 'cs', dryRun }
      const page = await findPage(client, slugs[locale]!, locale)
      if (!page) {
        report.missing.push(`${locale}: page "${slugs[locale]}"`)
        continue
      }
      const label = `${locale} pages#${page.id} (${slugs[locale]})`
      const step = await edit(page.layout, pass, page)
      report.missing.push(...step.missing.map((item) => `${label}: ${item}`))
      if (step.missing.length && !dryRun) continue
      if (!step.changes.length) {
        report.unchanged.push(label)
        continue
      }
      report.changed.push(`${label}: ${step.changes.join('; ')}`)
      if (dryRun) continue
      await client.update({
        collection: 'pages',
        id: page.id,
        locale,
        depth: 0,
        data: { layout: step.layout, _status: 'published' },
      })
    }
  }

  // 1. Pricing page: catalogue form, Robopipe Vision item and row, CTA buttons.
  const contact = await findPage(client, copy.cs.pricing.cta.demoPage, 'cs')
  await editPage(PRICING_SLUGS, (layout, pass) =>
    applyPricing(layout, copy[pass.locale], pass, contact?.id ?? null),
  )

  // 2. Home page: the "Two paths" cards, linked by page id.
  await editPage({ cs: 'home', en: 'home' }, async (layout, pass) => {
    const ids = await Promise.all(
      copy[pass.locale].twoPaths.cards.map(async (card) => {
        const page = await findPage(client, card.page, pass.locale)
        return page?.id ?? null
      }),
    )
    return applyTwoPaths(layout, copy[pass.locale], ids, pass)
  })

  // 3. Text fixes, appended sentences and the privacy paragraph, per locale and page.
  for (const locale of LOCALES) {
    const { replacements, appends, privacy } = copy[locale]
    const bySlug = new Map<string, { replacements: typeof replacements; appends: typeof appends }>()
    const entry = (slug: string) => {
      if (!bySlug.has(slug)) bySlug.set(slug, { replacements: [], appends: [] })
      return bySlug.get(slug)!
    }
    for (const item of replacements) entry(item.slug).replacements.push(item)
    for (const item of appends) entry(item.slug).appends.push(item)
    entry(PRIVACY_SLUGS[locale]).appends.push({ slug: PRIVACY_SLUGS[locale], ...privacy })
    for (const [slug, fixes] of bySlug) {
      await editPage({ [locale]: slug }, (layout) => applyTextFixes(layout, fixes, toLexical))
    }
  }

  // 4. FAQs: new answers, new questions on the pages.
  await applyFaqs(client, copy, { dryRun, report, toLexical })

  // 5. Catalogue settings per locale. The PDF itself comes from `pnpm catalogue:upload`.
  for (const locale of LOCALES) {
    const settings = await client.findGlobal({
      slug: 'site-settings',
      locale,
      fallbackLocale: false,
      depth: 0,
    })
    const wanted = copy[locale].catalogueSettings
    const current = settings.catalogue ?? {}
    const changes = (Object.keys(wanted) as (keyof typeof wanted)[]).filter(
      (key) => current[key] !== wanted[key],
    )
    const label = `${locale} site-settings.catalogue`
    if (!changes.length) {
      report.unchanged.push(label)
      continue
    }
    report.changed.push(`${label}: ${changes.join(', ')}`)
    if (dryRun) continue
    await client.updateGlobal({
      slug: 'site-settings',
      locale,
      depth: 0,
      data: { catalogue: { ...current, ...wanted } },
    })
  }

  // 6. Header: "Kusová výroba" and "Pásová výroba" before "Ceník" (change by Filip on 30. 11.).
  for (const locale of LOCALES) {
    const pass: Pass = { locale, canInsert: locale === 'cs', dryRun }
    const label = `${locale} header.navItems`
    const wanted: { label: string; pageId: number }[] = []
    for (const item of copy[locale].navItems) {
      const page = await findPage(client, item.page, locale)
      if (page) wanted.push({ label: item.label, pageId: page.id })
      else report.missing.push(`${label}: page "${item.page}"`)
    }
    const pricing = await findPage(client, PRICING_SLUGS[locale], locale)
    const header = await client.findGlobal({
      slug: 'header',
      locale,
      fallbackLocale: false,
      depth: 0,
    })
    const step = applyNavItems(header.navItems ?? [], wanted, pricing?.id ?? null, pass)
    report.missing.push(...step.missing.map((item) => `${label}: ${item}`))
    if (step.missing.length && !dryRun) continue
    if (!step.changes.length) {
      report.unchanged.push(label)
      continue
    }
    report.changed.push(`${label}: ${step.changes.join('; ')}`)
    if (dryRun) continue
    await client.updateGlobal({ slug: 'header', locale, depth: 0, data: { navItems: step.items } })
  }

  // 7. Name of the catalogue conversion action. Only into an empty field: the value and any
  // later rename belong to the admin.
  const settings = await client.findGlobal({ slug: 'site-settings', depth: 0 })
  const conversionLabel = 'site-settings.measurement.catalogueConversionName'
  if (settings.measurement?.catalogueConversionName?.trim()) {
    report.unchanged.push(conversionLabel)
  } else {
    report.changed.push(`${conversionLabel}: "${CATALOGUE_CONVERSION_NAME}"`)
    if (!dryRun) {
      await client.updateGlobal({
        slug: 'site-settings',
        depth: 0,
        data: {
          measurement: {
            ...settings.measurement,
            catalogueConversionName: CATALOGUE_CONVERSION_NAME,
          },
        },
      })
    }
  }

  return report
}

const applyFaqs = async (
  client: SeoGeoClient,
  copy: Record<Locale, TwoVariantsCopy>,
  {
    dryRun,
    report,
    toLexical,
  }: {
    dryRun: boolean
    report: TwoVariantsReport
    toLexical: (markdown: string) => Promise<{ root: { children: unknown[] } }>
  },
) => {
  const ids = new Map<string, number>()
  // A FAQ read without fallback has no answer in a locale that was never filled.
  const answerText = (faq: Faq) => (faq.answer ? plainText(faq.answer.root as Node).trim() : '')

  for (const locale of LOCALES) {
    for (const item of copy[locale].faqUpdates) {
      const label = `${locale} faq "${item.key}"`
      let faq: Faq | null = null
      const known = ids.get(item.key)
      if (known !== undefined) {
        faq = (await client.findByID({
          collection: 'faqs',
          id: known,
          locale,
          fallbackLocale: false,
          depth: 0,
        })) as Faq
      } else {
        for (const question of [item.question, ...(item.previousQuestions ?? [])]) {
          const { docs } = await client.find({
            collection: 'faqs',
            where: { question: { equals: question } },
            locale,
            fallbackLocale: false,
            depth: 0,
            limit: 1,
          })
          faq = (docs[0] as Faq | undefined) ?? null
          if (faq) break
        }
      }

      const answer = await toLexical(item.answer)
      if (!faq) {
        if (locale !== 'cs' || !item.pages?.length) {
          const createdByCs =
            dryRun && copy.cs.faqUpdates.some((cs) => cs.key === item.key && cs.pages?.length)
          if (createdByCs) report.changed.push(`${label}: set after the cs create`)
          else report.missing.push(`${label}: question "${item.question}"`)
          continue
        }
        report.changed.push(`${label}: created, added to ${item.pages.join(', ')}`)
        if (dryRun) continue
        const created = (await client.create({
          collection: 'faqs',
          locale,
          depth: 0,
          data: { question: item.question, answer: answer as Faq['answer'] },
        })) as Faq
        ids.set(item.key, created.id)
        await addFaqToPages(client, created.id, item.pages, report)
        continue
      }

      ids.set(item.key, faq.id)
      const changes = [
        faq.question !== item.question && 'question',
        answerText(faq) !== plainText(answer.root as Node).trim() && 'answer',
      ].filter(Boolean)
      if (!changes.length) {
        report.unchanged.push(label)
        continue
      }
      report.changed.push(`${label}: ${changes.join(', ')}`)
      if (dryRun) continue
      await client.update({
        collection: 'faqs',
        id: faq.id,
        locale,
        depth: 0,
        data: { question: item.question, answer: answer as Faq['answer'] },
      })
    }
  }
}

/** Adds the FAQ to the first FAQ block of each page (cs slug). The FAQ list is not localized. */
const addFaqToPages = async (
  client: SeoGeoClient,
  faqId: number,
  slugs: string[],
  report: TwoVariantsReport,
) => {
  for (const slug of slugs) {
    const page = await findPage(client, slug, 'cs')
    const index = page?.layout.findIndex((block) => block.blockType === 'faqAccordion') ?? -1
    if (!page || index === -1) {
      report.missing.push(`cs page "${slug}": FAQ block for faqs#${faqId}`)
      continue
    }
    const block = page.layout[index] as Extract<Block, { blockType: 'faqAccordion' }>
    const faqs = (block.faqs ?? []).map((faq) => (typeof faq === 'object' ? faq.id : faq))
    if (faqs.includes(faqId)) continue
    const layout = page.layout.map((item, i) =>
      i === index ? ({ ...block, faqs: [...faqs, faqId] } as Block) : item,
    )
    await client.update({
      collection: 'pages',
      id: page.id,
      locale: 'cs',
      depth: 0,
      data: { layout, _status: 'published' },
    })
  }
}
