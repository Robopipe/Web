import type { Payload, PayloadRequest } from 'payload'

import type { Locale } from '@/i18n/routing'
import type { Header } from '@/payload-types'

/**
 * Issue #70 (variant A, approved by Filip on 9. 12. 2026): the main menu gets one item
 * "Řešení" with a submenu of two groups. Its pages leave the top level, and so does
 * "Kontakt" (the "Domluvit demo" button and the footer keep the contact page).
 *
 * The migration 20261209_052430_header_submenu and the local seed use this module.
 */

export type NavItem = NonNullable<Header['navItems']>[number]

/** Keys of the submenu pages, in menu order. */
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

/** cs slug of each submenu page. The pages exist on production (checked 9. 12. 2026). */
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

/** cs slug of the contact page, which leaves the top level. */
export const CONTACT_SLUG_CS = 'kontakt'

type MenuCopy = {
  label: string
  groups: { title: string; links: { key: SolutionKey; label: string }[] }[]
}

export const SOLUTIONS_MENU_COPY: Record<Locale, MenuCopy> = {
  cs: {
    label: 'Řešení',
    groups: [
      {
        title: 'Podle typu výroby',
        links: [
          { key: 'conveyor', label: 'Pásová výroba' },
          { key: 'smallBatch', label: 'Kusová výroba' },
          { key: 'rental', label: 'Kamera na pronájem' },
        ],
      },
      {
        title: 'Podle úlohy',
        links: [
          { key: 'defects', label: 'Detekce vad' },
          { key: 'counting', label: 'Počítání kusů' },
          { key: 'labels', label: 'Kontrola etiket' },
          { key: 'packaging', label: 'Kompletnost balení' },
          { key: 'annotation', label: 'Automatické označování snímků' },
        ],
      },
    ],
  },
  en: {
    label: 'Solutions',
    groups: [
      {
        title: 'By production type',
        links: [
          // "Conveyor lines" and "Small batches" are the en labels of the old top-level items.
          { key: 'conveyor', label: 'Conveyor lines' },
          { key: 'smallBatch', label: 'Small batches' },
          { key: 'rental', label: 'Camera subscription' },
        ],
      },
      {
        title: 'By task',
        links: [
          { key: 'defects', label: 'Defect detection' },
          { key: 'counting', label: 'Part counting' },
          { key: 'labels', label: 'Label inspection' },
          { key: 'packaging', label: 'Packaging completeness' },
          { key: 'annotation', label: 'Auto annotation' },
        ],
      },
    ],
  },
}

/** Fixed row IDs: the cs and en writes must address the same array rows. */
const ITEM_ID = 'hdr_solutions'
const groupId = (g: number) => `${ITEM_ID}_g${g + 1}`
const linkId = (g: number, l: number) => `${groupId(g)}_l${l + 1}`

const pageIdOf = (page: NavItem['link']['page']): number | null =>
  page == null ? null : typeof page === 'object' ? page.id : page

/** The submenu item for one locale, with fixed row IDs. */
export const solutionsItem = (locale: Locale, pageIds: Record<SolutionKey, number>): NavItem => {
  const copy = SOLUTIONS_MENU_COPY[locale]
  return {
    id: ITEM_ID,
    link: { label: copy.label, type: 'internal', page: null, newTab: false },
    groups: copy.groups.map((group, g) => ({
      id: groupId(g),
      title: group.title,
      links: group.links.map((link, l) => ({
        id: linkId(g, l),
        link: { label: link.label, type: 'internal', page: pageIds[link.key], newTab: false },
      })),
    })),
  }
}

type Pass = {
  locale: Locale
  /** Only the cs pass changes the item structure. The en pass fills en labels. */
  canInsert: boolean
  pageIds: Record<SolutionKey, number>
  contactId: number | null
}

/**
 * Plans the header change for one locale. Repeated runs change nothing.
 *
 * - No item with groups yet (cs pass): drop top-level items to the submenu pages and to the
 *   contact page, then put the submenu item first.
 * - An item with groups exists: fill only empty labels of this locale. A label that someone
 *   edited stays, and a submenu that someone rebuilt in the admin is not touched otherwise.
 */
export const applySolutionsMenu = (
  items: NavItem[],
  { locale, canInsert, pageIds, contactId }: Pass,
): { items: NavItem[]; changes: string[]; missing: string[] } => {
  const at = items.findIndex((item) => (item.groups?.length ?? 0) > 0)
  if (at < 0) {
    if (!canInsert) return { items, changes: [], missing: ['submenu: run the cs pass first'] }
    const moved = new Set<number>([...Object.values(pageIds), ...(contactId ? [contactId] : [])])
    const kept = items.filter((item) => {
      const id = item.link?.type === 'internal' ? pageIdOf(item.link.page) : null
      return id === null || !moved.has(id)
    })
    const removed = items.length - kept.length
    return {
      items: [solutionsItem(locale, pageIds), ...kept],
      changes: [`added submenu "${SOLUTIONS_MENU_COPY[locale].label}"`, `removed ${removed} items`],
      missing: [],
    }
  }

  const wanted = solutionsItem(locale, pageIds)
  const changes: string[] = []
  const current = items[at]
  const fill = (value: string | null | undefined, label: string): string => {
    if (value) return value
    changes.push(`label "${label}"`)
    return label
  }
  const next: NavItem = {
    ...current,
    link: { ...current.link, label: fill(current.link?.label, wanted.link.label) },
    groups: (current.groups ?? []).map((group, g) => {
      const wantedGroup = wanted.groups?.[g]
      return {
        ...group,
        title: wantedGroup ? fill(group.title, wantedGroup.title) : group.title,
        links: (group.links ?? []).map((link, l) => {
          const wantedLink = wantedGroup?.links?.[l]
          if (!wantedLink) return link
          return { ...link, link: { ...link.link, label: fill(link.link?.label, wantedLink.link.label) } }
        }),
      }
    }),
  }
  if (!changes.length) return { items, changes, missing: [] }
  return { items: items.map((item, i) => (i === at ? next : item)), changes, missing: [] }
}

/**
 * Writes the submenu into the header global: the cs pass first, then en with the same row IDs.
 * When a submenu page or the header is missing (fresh database before the seed), it writes
 * nothing and returns the reason. The local seed builds its own header.
 */
export const writeSolutionsMenu = async (
  payload: Payload,
  req?: Partial<PayloadRequest>,
): Promise<string[]> => {
  const idOf = async (slug: string): Promise<number | null> => {
    const { docs } = await payload.find({
      collection: 'pages',
      where: { slug: { equals: slug } },
      locale: 'cs',
      depth: 0,
      limit: 1,
      pagination: false,
      req,
    })
    return docs[0]?.id ?? null
  }
  const pageIds = {} as Record<SolutionKey, number>
  const missing: string[] = []
  for (const key of SOLUTION_KEYS) {
    const id = await idOf(SOLUTION_SLUGS_CS[key])
    if (id === null) missing.push(`page "${SOLUTION_SLUGS_CS[key]}"`)
    else pageIds[key] = id
  }
  if (missing.length) return [`header submenu skipped, missing: ${missing.join(', ')}`]
  const contactId = await idOf(CONTACT_SLUG_CS)

  const log: string[] = []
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
      contactId,
    })
    log.push(`${locale}: ${[...step.changes, ...step.missing].join(', ') || 'unchanged'}`)
    if (!step.changes.length) continue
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
