import type { Payload, PayloadRequest } from 'payload'

import type { Locale } from '@/i18n/routing'
import type { Header } from '@/payload-types'

/**
 * Issue #70: the main menu gets one item "Řešení" with a submenu.
 *
 * Round 2 (Filip, 9. 12. 2026): the submenu shows industries (cards with an image, links to
 * the sections of the Obory page) and tasks. The production types (conveyor, small batch,
 * rental) leave the menu. The footer and the pricing page link to them. "Obory" leaves the
 * top level ("Všechny obory" is at the bottom of the submenu).
 *
 * Filip, 10. 12. 2026: "Kontakt" stays on the top level as the last item, as on robopipe.io.
 * Filip, 10. 12. 2026 19:10: each industry card leads to the page of its industry, and
 * "Strojírenství" (until 11. 12. "Strojírenství a plech") replaces "Logistika". Without the
 * page (a database before seed:industry-pages), a card falls back to its section of the Obory
 * page.
 *
 * The migration 20261209_151204_header_submenu_industries and the local seed use this module.
 */

export type NavItem = NonNullable<Header['navItems']>[number]
type NavGroup = NonNullable<NavItem['groups']>[number]
type GroupLink = NonNullable<NavGroup['links']>[number]

/** Keys of the solution pages. None of them stays on the top level. */
export const SOLUTION_KEYS = [
  'conveyor',
  'smallBatch',
  'rental',
  'defects',
  'counting',
  'labels',
  'packaging',
  'annotation',
] as const
export type SolutionKey = (typeof SOLUTION_KEYS)[number]

/** Solution pages in the "Podle úlohy" group, in menu order. */
export const TASK_KEYS = ['defects', 'counting', 'labels', 'packaging', 'annotation'] as const
export type TaskKey = (typeof TASK_KEYS)[number]

/** Section anchors of the Obory page (IndustrySection blocks), in menu order. */
export const INDUSTRY_ANCHORS = ['food', 'pharma', 'retail', 'metal'] as const
export type IndustryAnchor = (typeof INDUSTRY_ANCHORS)[number]

/** cs slug of the page of each industry (seed:industry-pages). */
export const INDUSTRY_SLUGS_CS: Record<IndustryAnchor, string> = {
  food: 'kamerova-kontrola-potravinarstvi',
  pharma: 'kamerova-kontrola-farmacie-zdravotnictvi',
  retail: 'strojove-videni-retail-ecommerce',
  metal: 'kamerova-kontrola-plechovych-dilu',
}

/** cs slug of each solution page. The pages exist on production (checked 9. 12. 2026). */
export const SOLUTION_SLUGS_CS: Record<SolutionKey, string> = {
  conveyor: 'kamerova-kontrola-kvality',
  smallBatch: 'kamerova-kontrola-kusova-vyroba',
  rental: 'kamerova-kontrola-kvality-na-pronajem',
  defects: 'detekce-vad-na-vyrobni-lince',
  counting: 'pocitani-kusu-kamerou',
  labels: 'kontrola-etiket',
  packaging: 'kontrola-kompletnosti-baleni',
  annotation: 'automaticka-anotace',
}

/** Production-type pages that left the menu. The footer "Řešení" column links to them. */
export const FOOTER_EXTRA_KEYS = ['conveyor', 'smallBatch', 'rental'] as const

/** cs slug of the industries page. Its top-level item moves into the submenu. */
export const INDUSTRIES_SLUG_CS = 'obory'

type MenuCopy = {
  label: string
  industries: { title: string; links: Record<IndustryAnchor, string>; more: string }
  tasks: { title: string; links: Record<TaskKey, string> }
}

/** Industry names are the chips of the Obory / Industries page sections. */
export const SOLUTIONS_MENU_COPY: Record<Locale, MenuCopy> = {
  cs: {
    label: 'Řešení',
    industries: {
      title: 'Podle oboru',
      links: {
        food: 'Potravinářství',
        pharma: 'Farmacie a zdravotnictví',
        retail: 'Retail a e-commerce',
        metal: 'Strojírenství',
      },
      more: 'Všechny obory',
    },
    tasks: {
      title: 'Podle úlohy',
      links: {
        defects: 'Detekce vad',
        counting: 'Počítání kusů',
        labels: 'Kontrola etiket',
        packaging: 'Kompletnost balení',
        annotation: 'Automatické označování snímků',
      },
    },
  },
  en: {
    label: 'Solutions',
    industries: {
      title: 'By industry',
      links: {
        food: 'Food processing',
        pharma: 'Pharma & healthcare',
        retail: 'Retail & e-commerce',
        metal: 'Mechanical engineering',
      },
      more: 'All industries',
    },
    tasks: {
      title: 'By task',
      links: {
        defects: 'Defect detection',
        counting: 'Part counting',
        labels: 'Label inspection',
        packaging: 'Packaging completeness',
        annotation: 'Auto annotation',
      },
    },
  },
}

/**
 * Fixed row IDs: the cs and en writes must address the same array rows. The task group keeps
 * its round 1 ID, so its en labels survive the upgrade. LEGACY_GROUP_ID is the round 1
 * "Podle typu výroby" group, which the upgrade replaces.
 */
const ITEM_ID = 'hdr_solutions'
const INDUSTRY_GROUP_ID = `${ITEM_ID}_industries`
const TASK_GROUP_ID = `${ITEM_ID}_g2`
export const LEGACY_GROUP_ID = `${ITEM_ID}_g1`

/**
 * Row ID of each industry card. Row l4 was "Logistika": the new card gets a new row, so the en
 * pass fills its empty en label instead of keeping "Logistics".
 */
export const INDUSTRY_ROW_IDS: Record<IndustryAnchor, string> = {
  food: `${INDUSTRY_GROUP_ID}_l1`,
  pharma: `${INDUSTRY_GROUP_ID}_l2`,
  retail: `${INDUSTRY_GROUP_ID}_l3`,
  metal: `${INDUSTRY_GROUP_ID}_l5`,
}

export type MenuTargets = {
  pageIds: Record<SolutionKey, number>
  industriesPageId: number
  /** Image of each Obory section. null when the section has no image. */
  industryImages: Record<IndustryAnchor, number | null>
  /** Page of each industry. A missing page: the card links to its Obory section. */
  industryPageIds?: Partial<Record<IndustryAnchor, number>>
}

const pageIdOf = (page: NavItem['link']['page']): number | null =>
  page == null ? null : typeof page === 'object' ? page.id : page

const mediaIdOf = (media: GroupLink['image']): number | null =>
  media == null ? null : typeof media === 'object' ? media.id : media

const cardTarget = (entry: GroupLink) => ({
  page: entry.link?.type === 'internal' ? pageIdOf(entry.link.page) : null,
  anchor: entry.anchor?.trim().replace(/^#/, '') || null,
})

/**
 * The industry group with the wanted cards (cs pass): each card leads to the wanted page or
 * section, a card that is not wanted any more ("Logistika") goes away, a new card is added.
 * A card keeps its label and an image that someone set in the admin. Null: nothing to change.
 */
const relinkIndustries = (
  item: NavItem,
  wanted: NavItem,
): { item: NavItem; changes: string[] } | null => {
  const group = item.groups?.find((g) => g.id === INDUSTRY_GROUP_ID)
  const wantedGroup = wanted.groups?.find((g) => g.id === INDUSTRY_GROUP_ID)
  if (!group || !wantedGroup) return null
  const current = new Map((group.links ?? []).map((entry) => [entry.id, entry]))
  const changes: string[] = []
  const links = (wantedGroup.links ?? []).map((entry) => {
    const have = current.get(entry.id)
    if (!have) {
      changes.push(`added card "${entry.link.label}"`)
      return entry
    }
    const now = cardTarget(have)
    const next = cardTarget(entry)
    const image = mediaIdOf(have.image) ?? mediaIdOf(entry.image)
    if (now.page === next.page && now.anchor === next.anchor && mediaIdOf(have.image) === image) {
      return have
    }
    changes.push(
      `card "${have.link?.label || entry.link.label}" links to ${next.anchor ? `#${next.anchor}` : `page ${next.page}`}`,
    )
    return {
      ...have,
      link: { ...have.link, type: 'internal' as const, page: next.page },
      anchor: next.anchor,
      image,
    }
  })
  for (const entry of group.links ?? []) {
    if (!links.some((link) => link.id === entry.id)) {
      changes.push(`removed card "${entry.link?.label ?? entry.id}"`)
    }
  }
  if (!changes.length) return null
  return {
    item: {
      ...item,
      groups: (item.groups ?? []).map((g) => (g.id === INDUSTRY_GROUP_ID ? { ...g, links } : g)),
    },
    changes,
  }
}

/**
 * The task group with a page for every task link (cs pass). Deleting a page sets the link
 * page to null (foreign key ON DELETE SET NULL), and the header hides a link without a page.
 * This happened on 11. 12. 2026: the page "Kontrola etiket" was created again with a new ID
 * and the task disappeared from the menu. A link that leads to a page stays as it is.
 * Null: nothing to change.
 */
const relinkTasks = (
  item: NavItem,
  wanted: NavItem,
): { item: NavItem; changes: string[] } | null => {
  const group = item.groups?.find((g) => g.id === TASK_GROUP_ID)
  const wantedGroup = wanted.groups?.find((g) => g.id === TASK_GROUP_ID)
  if (!group || !wantedGroup) return null
  const wantedLinks = new Map((wantedGroup.links ?? []).map((entry) => [entry.id, entry]))
  const changes: string[] = []
  const links = (group.links ?? []).map((entry) => {
    const want = wantedLinks.get(entry.id)
    if (!want || entry.link?.type !== 'internal' || pageIdOf(entry.link.page) !== null) {
      return entry
    }
    const page = pageIdOf(want.link.page)
    changes.push(`task "${entry.link.label || want.link.label}" links to page ${page}`)
    return { ...entry, link: { ...entry.link, page } }
  })
  if (!changes.length) return null
  return {
    item: {
      ...item,
      groups: (item.groups ?? []).map((g) => (g.id === TASK_GROUP_ID ? { ...g, links } : g)),
    },
    changes,
  }
}

const internalLink = (label: string, page: number) => ({
  label,
  type: 'internal' as const,
  page,
  newTab: false,
})

const industryGroup = (locale: Locale, targets: MenuTargets): NavGroup => {
  const copy = SOLUTIONS_MENU_COPY[locale].industries
  return {
    id: INDUSTRY_GROUP_ID,
    title: copy.title,
    links: INDUSTRY_ANCHORS.map((anchor) => {
      const page = targets.industryPageIds?.[anchor]
      return {
        id: INDUSTRY_ROW_IDS[anchor],
        link: internalLink(copy.links[anchor], page ?? targets.industriesPageId),
        anchor: page ? null : anchor,
        image: targets.industryImages[anchor],
      }
    }),
  }
}

const taskGroup = (locale: Locale, targets: MenuTargets): NavGroup => {
  const copy = SOLUTIONS_MENU_COPY[locale].tasks
  return {
    id: TASK_GROUP_ID,
    title: copy.title,
    links: TASK_KEYS.map((key, i) => ({
      id: `${TASK_GROUP_ID}_l${i + 1}`,
      link: internalLink(copy.links[key], targets.pageIds[key]),
    })),
  }
}

/** The submenu item for one locale, with fixed row IDs. */
export const solutionsItem = (locale: Locale, targets: MenuTargets): NavItem => ({
  id: ITEM_ID,
  link: { label: SOLUTIONS_MENU_COPY[locale].label, type: 'internal', page: null, newTab: false },
  groups: [industryGroup(locale, targets), taskGroup(locale, targets)],
  moreLink: internalLink(SOLUTIONS_MENU_COPY[locale].industries.more, targets.industriesPageId),
})

type Pass = MenuTargets & {
  locale: Locale
  /** Only the cs pass changes the item structure. The en pass fills en labels. */
  canInsert: boolean
}

/** Drops top-level plain links to pages that the submenu now holds. */
const dropMoved = (items: NavItem[], moved: Set<number>): NavItem[] =>
  items.filter((item) => {
    if (item.groups?.length) return true
    const id = item.link?.type === 'internal' ? pageIdOf(item.link.page) : null
    return id === null || !moved.has(id)
  })

/**
 * Plans the header change for one locale. Repeated runs change nothing.
 *
 * - No item with groups yet (cs pass): drop top-level items to the solution pages, the
 *   industries page, then put the submenu item first. "Kontakt" stays last.
 * - The round 1 submenu (it has the "Podle typu výroby" group, cs pass): replace that group
 *   with the industries group, add "Všechny obory" and drop the top-level "Obory" item.
 * - Otherwise: the cs pass points the industry cards to their pages (see relinkIndustries).
 *   Then fill only empty labels of this locale. A label that someone edited stays, and
 *   a submenu that someone rebuilt in the admin is not touched otherwise.
 */
export const applySolutionsMenu = (
  items: NavItem[],
  { locale, canInsert, ...targets }: Pass,
): { items: NavItem[]; changes: string[]; missing: string[] } => {
  const at = items.findIndex((item) => (item.groups?.length ?? 0) > 0)
  const moved = new Set<number>([...Object.values(targets.pageIds), targets.industriesPageId])

  if (at < 0) {
    if (!canInsert) return { items, changes: [], missing: ['submenu: run the cs pass first'] }
    const kept = dropMoved(items, moved)
    return {
      items: [solutionsItem(locale, targets), ...kept],
      changes: [
        `added submenu "${SOLUTIONS_MENU_COPY[locale].label}"`,
        `removed ${items.length - kept.length} items`,
      ],
      missing: [],
    }
  }

  const current = items[at]
  const groups = current.groups ?? []
  const legacy = groups.findIndex((group) => group.id === LEGACY_GROUP_ID)
  if (legacy >= 0 && canInsert) {
    const upgraded: NavItem = {
      ...current,
      groups: [industryGroup(locale, targets), ...groups.filter((_, g) => g !== legacy)],
      moreLink: current.moreLink?.label
        ? current.moreLink
        : solutionsItem(locale, targets).moreLink,
    }
    const next = items.map((item, i) => (i === at ? upgraded : item))
    const kept = dropMoved(next, moved)
    return {
      items: kept,
      changes: [
        `replaced group "${groups[legacy].title}" with "${SOLUTIONS_MENU_COPY[locale].industries.title}"`,
        `removed ${next.length - kept.length} items`,
      ],
      missing: [],
    }
  }

  const wanted = solutionsItem(locale, targets)
  const changes: string[] = []
  // The cs pass sets the targets of the industry cards. They are the same in every locale.
  const relinked = canInsert ? relinkIndustries(current, wanted) : null
  if (relinked) changes.push(...relinked.changes)
  const relinkedTasks = canInsert ? relinkTasks(relinked?.item ?? current, wanted) : null
  if (relinkedTasks) changes.push(...relinkedTasks.changes)
  const base = relinkedTasks?.item ?? relinked?.item ?? current
  const fill = (value: string | null | undefined, label: string): string => {
    if (value) return value
    changes.push(`label "${label}"`)
    return label
  }
  // Rows match by ID, so a group that someone added or moved in the admin keeps its labels.
  const wantedGroups = new Map((wanted.groups ?? []).map((group) => [group.id, group]))
  const next: NavItem = {
    ...base,
    link: { ...base.link, label: fill(base.link?.label, wanted.link.label) },
    groups: (base.groups ?? []).map((group) => {
      const wantedGroup = wantedGroups.get(group.id)
      if (!wantedGroup) return group
      const wantedLinks = new Map((wantedGroup.links ?? []).map((link) => [link.id, link]))
      return {
        ...group,
        title: fill(group.title, wantedGroup.title),
        links: (group.links ?? []).map((link) => {
          const wantedLink = wantedLinks.get(link.id)
          if (!wantedLink) return link
          return {
            ...link,
            link: { ...link.link, label: fill(link.link?.label, wantedLink.link.label) },
          }
        }),
      }
    }),
  }
  // "Všechny obory" gets a label only where the cs pass set its target.
  if (current.moreLink?.page != null && wanted.moreLink?.label) {
    next.moreLink = {
      ...current.moreLink,
      label: fill(current.moreLink.label, wanted.moreLink.label),
    }
  }
  if (!changes.length) return { items, changes, missing: [] }
  return { items: items.map((item, i) => (i === at ? next : item)), changes, missing: [] }
}

type LayoutBlock = { blockType: string; anchor?: string | null; image?: unknown }

/** Image ID of each IndustrySection block of the Obory page, by its anchor. */
export const industryImagesOf = (
  layout: LayoutBlock[] | null | undefined,
): Record<IndustryAnchor, number | null> => {
  const images = Object.fromEntries(INDUSTRY_ANCHORS.map((anchor) => [anchor, null])) as Record<
    IndustryAnchor,
    number | null
  >
  for (const block of layout ?? []) {
    const anchor = INDUSTRY_ANCHORS.find((a) => a === block.anchor)
    if (block.blockType !== 'industrySection' || !anchor) continue
    const { image } = block
    if (typeof image === 'number') images[anchor] = image
    else if (image && typeof image === 'object' && 'id' in image && typeof image.id === 'number') {
      images[anchor] = image.id
    }
  }
  return images
}

/** What writeSolutionsMenu needs: the Local API, or the REST client of the content scripts. */
export type MenuClient = Pick<Payload, 'find' | 'findGlobal' | 'updateGlobal'>

/**
 * Writes the submenu into the header global: the cs pass first, then en with the same row IDs.
 * When a page or the header is missing (fresh database before the seed), it writes nothing
 * and returns the reason. The local seed builds its own header. A dry run only reports.
 */
export const writeSolutionsMenu = async (
  payload: MenuClient,
  req?: Partial<PayloadRequest>,
  { dryRun = false }: { dryRun?: boolean } = {},
): Promise<string[]> => {
  const findPage = async (slug: string) => {
    const { docs } = await payload.find({
      collection: 'pages',
      where: { slug: { equals: slug } },
      locale: 'cs',
      depth: 0,
      limit: 1,
      pagination: false,
      req,
    })
    return docs[0] ?? null
  }
  const pageIds = {} as Record<SolutionKey, number>
  const missing: string[] = []
  for (const key of SOLUTION_KEYS) {
    const page = await findPage(SOLUTION_SLUGS_CS[key])
    if (page) pageIds[key] = page.id
    else missing.push(`page "${SOLUTION_SLUGS_CS[key]}"`)
  }
  const industries = await findPage(INDUSTRIES_SLUG_CS)
  if (!industries) missing.push(`page "${INDUSTRIES_SLUG_CS}"`)
  if (missing.length || !industries)
    return [`header submenu skipped, missing: ${missing.join(', ')}`]

  const industryPageIds: Partial<Record<IndustryAnchor, number>> = {}
  for (const anchor of INDUSTRY_ANCHORS) {
    const page = await findPage(INDUSTRY_SLUGS_CS[anchor])
    if (page) industryPageIds[anchor] = page.id
  }

  const log: string[] = []
  const industryImages = industryImagesOf(industries.layout)
  const noImage = INDUSTRY_ANCHORS.filter((anchor) => industryImages[anchor] === null)
  if (noImage.length) log.push(`no industry image for: ${noImage.join(', ')}`)

  for (const locale of ['cs', 'en'] as const) {
    const header = await payload.findGlobal({
      slug: 'header',
      locale,
      fallbackLocale: false,
      depth: 0,
      req,
    })
    const step = applySolutionsMenu(header.navItems ?? [], {
      locale,
      canInsert: locale === 'cs',
      pageIds,
      industriesPageId: industries.id,
      industryImages,
      industryPageIds,
    })
    log.push(`${locale}: ${[...step.changes, ...step.missing].join(', ') || 'unchanged'}`)
    if (!step.changes.length || dryRun) continue
    await payload.updateGlobal({
      slug: 'header',
      locale,
      depth: 0,
      data: { navItems: step.items },
      context: { skipRevalidate: true },
      req,
    })
  }
  return log
}

/**
 * Puts the production-type pages at the end of the footer "Řešení" column
 * (footer.solutionsExtra), so they stay one click away after they left the menu.
 * It writes only an empty list. A list that someone set in the admin stays.
 */
export const writeFooterSolutions = async (
  payload: Payload,
  req?: Partial<PayloadRequest>,
): Promise<string> => {
  const footer = await payload.findGlobal({ slug: 'footer', depth: 0, req })
  if (footer.solutionsExtra?.length) return 'footer: unchanged'
  const ids: number[] = []
  const missing: string[] = []
  for (const key of FOOTER_EXTRA_KEYS) {
    const { docs } = await payload.find({
      collection: 'pages',
      where: { slug: { equals: SOLUTION_SLUGS_CS[key] } },
      locale: 'cs',
      depth: 0,
      limit: 1,
      pagination: false,
      req,
    })
    if (docs[0]) ids.push(docs[0].id)
    else missing.push(SOLUTION_SLUGS_CS[key])
  }
  if (missing.length) return `footer skipped, missing: ${missing.join(', ')}`
  await payload.updateGlobal({
    slug: 'footer',
    depth: 0,
    data: { solutionsExtra: ids },
    context: { skipRevalidate: true },
    req,
  })
  return `footer: ${ids.length} pages in the "Řešení" column`
}
