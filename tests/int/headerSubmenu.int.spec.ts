import { describe, expect, it } from 'vitest'

import { headerNav, isActiveHref, isCurrentHref } from '@/lib/nav'
import type { Header, Media, Page } from '@/payload-types'
import {
  applySolutionsMenu,
  INDUSTRY_ANCHORS,
  industryImagesOf,
  INDUSTRY_ROW_IDS,
  LEGACY_GROUP_ID,
  SOLUTION_KEYS,
  SOLUTIONS_MENU_COPY,
  TASK_KEYS,
  type NavItem,
  type SolutionKey,
} from '@/seed/solutionsMenu'
import { applyNavItems } from '@/seed/twoVariants'

/** Issue #70: header with the "Řešení" submenu (round 2: industries and tasks). */

const pageIds = Object.fromEntries(SOLUTION_KEYS.map((key, i) => [key, 100 + i])) as Record<
  SolutionKey,
  number
>
const INDUSTRIES = 17
const CONTACT = 15
const industryImages = { food: 21, pharma: 12, retail: 13, metal: null }
const targets = { pageIds, industriesPageId: INDUSTRIES, industryImages }
const cs = { locale: 'cs' as const, canInsert: true, ...targets }
const en = { locale: 'en' as const, canInsert: false, ...targets }

const internal = (label: string | null, page: number, id = `row-${page}`): NavItem => ({
  id,
  link: { label: label as string, type: 'internal', page },
})

// The header on production (branch of #69, before #70): 7 items.
const before: NavItem[] = [
  internal('Obory', INDUSTRIES),
  { id: 'row-cs', link: { label: 'Případové studie', type: 'external', url: '/cs/case-studies' } },
  internal('Kusová výroba', pageIds.smallBatch),
  internal('Pásová výroba', pageIds.conveyor),
  internal('Ceník', 16),
  { id: 'row-blog', link: { label: 'Blog', type: 'external', url: '/cs/blog' } },
  internal('Kontakt', CONTACT),
]

/** What findGlobal returns in en (fallbackLocale false) right after the cs write. */
const withoutLabels = (items: NavItem[], keep: (id: string) => boolean = () => false): NavItem[] =>
  items.map((item) =>
    item.groups?.length
      ? {
          ...item,
          link: { ...item.link, label: null as unknown as string },
          moreLink: item.moreLink && { ...item.moreLink, label: null },
          groups: item.groups.map((group) =>
            keep(group.id as string)
              ? group
              : {
                  ...group,
                  title: null as unknown as string,
                  links: group.links?.map((link) => ({
                    ...link,
                    link: { ...link.link, label: null as unknown as string },
                  })),
                },
          ),
        }
      : item,
  )

/** The round 1 submenu (variant A) as it is on the preview database. */
const roundOne: NavItem[] = [
  {
    id: 'hdr_solutions',
    link: { label: 'Řešení', type: 'internal', page: null },
    groups: [
      {
        id: LEGACY_GROUP_ID,
        title: 'Podle typu výroby',
        links: [
          {
            id: `${LEGACY_GROUP_ID}_l1`,
            link: { label: 'Pásová výroba', type: 'internal', page: pageIds.conveyor },
          },
          {
            id: `${LEGACY_GROUP_ID}_l2`,
            link: { label: 'Kusová výroba', type: 'internal', page: pageIds.smallBatch },
          },
          {
            id: `${LEGACY_GROUP_ID}_l3`,
            link: { label: 'Kamera na pronájem', type: 'internal', page: pageIds.rental },
          },
        ],
      },
      {
        id: 'hdr_solutions_g2',
        title: 'Podle úlohy',
        links: TASK_KEYS.map((key, i) => ({
          id: `hdr_solutions_g2_l${i + 1}`,
          link: {
            label: SOLUTIONS_MENU_COPY.cs.tasks.links[key],
            type: 'internal',
            page: pageIds[key],
          },
        })),
      },
    ],
  },
  internal('Obory', INDUSTRIES),
  { id: 'row-cs', link: { label: 'Případové studie', type: 'external', url: '/cs/case-studies' } },
  internal('Ceník', 16),
  { id: 'row-blog', link: { label: 'Blog', type: 'external', url: '/cs/blog' } },
  internal('Kontakt', CONTACT),
]

const TOP_LEVEL_CS = ['Řešení', 'Případové studie', 'Ceník', 'Blog', 'Kontakt']
const GROUPS_CS = [
  ['Potravinářství', 'Farmacie a zdravotnictví', 'Retail a e-commerce', 'Strojírenství'],
  [
    'Detekce vad',
    'Počítání kusů',
    'Kontrola etiket',
    'Kompletnost balení',
    'Automatické označování snímků',
  ],
]
const labelsOf = (item: NavItem) => item.groups?.map((g) => g.links?.map((l) => l.link.label))

describe('applySolutionsMenu', () => {
  it('cs: submenu with industries and tasks, its pages leave the top level, Kontakt stays last', () => {
    const step = applySolutionsMenu(before, cs)
    expect(step.items.map((item) => item.link.label)).toEqual(TOP_LEVEL_CS)
    const [solutions] = step.items
    expect(solutions.groups?.map((g) => g.title)).toEqual(['Podle oboru', 'Podle úlohy'])
    expect(labelsOf(solutions)).toEqual(GROUPS_CS)
    expect(solutions.groups?.[0].links?.map((l) => [l.link.page, l.anchor, l.image])).toEqual([
      [INDUSTRIES, 'food', 21],
      [INDUSTRIES, 'pharma', 12],
      [INDUSTRIES, 'retail', 13],
      [INDUSTRIES, 'metal', null],
    ])
    expect(solutions.groups?.[1].links?.map((l) => l.link.page)).toEqual(
      TASK_KEYS.map((key) => pageIds[key]),
    )
    expect(solutions.moreLink).toMatchObject({ label: 'Všechny obory', page: INDUSTRIES })
    expect(step.changes).toEqual(['added submenu "Řešení"', 'removed 3 items'])
  })

  it('the menu has no production-type group and no production-type pages', () => {
    const items = applySolutionsMenu(before, cs).items
    const titles = items.flatMap((item) => item.groups?.map((g) => g.title) ?? [])
    expect(titles).not.toContain('Podle typu výroby')
    const pages = items.flatMap((item) => [
      item.link.page,
      ...(item.groups ?? []).flatMap((g) => g.links?.map((l) => l.link.page) ?? []),
    ])
    for (const key of ['conveyor', 'smallBatch', 'rental'] as const) {
      expect(pages).not.toContain(pageIds[key])
    }
  })

  it('cs: upgrades the round 1 submenu and drops the top-level "Obory"', () => {
    const step = applySolutionsMenu(roundOne, cs)
    expect(step.changes).toEqual([
      'replaced group "Podle typu výroby" with "Podle oboru"',
      'removed 1 items',
    ])
    expect(step.items.map((item) => item.link.label)).toEqual(TOP_LEVEL_CS)
    expect(labelsOf(step.items[0])).toEqual(GROUPS_CS)
    // The task group keeps its rows, so its en labels survive.
    expect(step.items[0].groups?.[1]).toBe(roundOne[0].groups?.[1])
    expect(applySolutionsMenu(step.items, cs).changes).toEqual([])
  })

  it('en after the upgrade fills only the new rows', () => {
    const csItems = applySolutionsMenu(roundOne, cs).items
    const enStep = applySolutionsMenu(
      withoutLabels(csItems, (id) => id === 'hdr_solutions_g2'),
      en,
    )
    // "Solutions" (the item label is per locale too), "By industry", 4 industries, "All industries".
    expect(enStep.changes).toHaveLength(7)
    expect(enStep.items[0].groups?.[0].links?.map((l) => l.link.label)).toEqual([
      'Food processing',
      'Pharma & healthcare',
      'Retail & e-commerce',
      'Mechanical engineering',
    ])
    expect(enStep.items[0].moreLink?.label).toBe('All industries')
  })

  it('repeated runs change nothing, and en only fills empty en labels', () => {
    const csItems = applySolutionsMenu(before, cs).items
    expect(applySolutionsMenu(csItems, cs).changes).toEqual([])

    const enStep = applySolutionsMenu(withoutLabels(csItems), en)
    expect(enStep.items[0].link.label).toBe('Solutions')
    expect(enStep.items[0].groups?.map((g) => g.title)).toEqual(['By industry', 'By task'])
    expect(enStep.items[0].id).toBe(csItems[0].id)
    // Item, 2 titles, 4 industries, 5 tasks, "All industries".
    expect(enStep.changes).toHaveLength(13)
    expect(applySolutionsMenu(enStep.items, en).changes).toEqual([])
  })

  it('cs: a task link without a page (the page was created again) leads to the page again', () => {
    const csItems = applySolutionsMenu(before, cs).items
    // A deleted page: the foreign key sets the link page to null, the header hides the link.
    const broken = csItems.map((item, i) =>
      i === 0
        ? {
            ...item,
            groups: item.groups?.map((group) => ({
              ...group,
              links: group.links?.map((entry) =>
                entry.link.page === pageIds.labels
                  ? { ...entry, link: { ...entry.link, page: null } }
                  : entry,
              ),
            })),
          }
        : item,
    )
    const newPage = { ...cs, pageIds: { ...pageIds, labels: 999 } }
    const step = applySolutionsMenu(broken, newPage)
    expect(step.changes).toEqual(['task "Kontrola etiket" links to page 999'])
    const tasks = step.items[0].groups?.find((group) => group.title === 'Podle úlohy')
    expect(tasks?.links?.map((entry) => entry.link.page)).toEqual([
      pageIds.defects,
      pageIds.counting,
      999,
      pageIds.packaging,
      pageIds.annotation,
    ])
    expect(applySolutionsMenu(step.items, newPage).changes).toEqual([])
    // A task link that leads to a page stays, and the en pass does not relink.
    expect(applySolutionsMenu(csItems, newPage).changes).toEqual([])
    expect(applySolutionsMenu(broken, { ...en, pageIds: newPage.pageIds }).changes).toEqual([])
  })

  it('keeps a label that someone edited, and en never builds the submenu', () => {
    const csItems = applySolutionsMenu(before, cs).items
    const edited = csItems.map((item, i) =>
      i === 0 ? { ...item, link: { ...item.link, label: 'Produkt' } } : item,
    )
    expect(applySolutionsMenu(edited, cs)).toEqual({ items: edited, changes: [], missing: [] })
    expect(applySolutionsMenu(before, en).missing).toEqual(['submenu: run the cs pass first'])
  })

  it('has the same structure in cs and en', () => {
    const shape = (locale: 'cs' | 'en') => {
      const copy = SOLUTIONS_MENU_COPY[locale]
      return [Object.keys(copy.industries.links), Object.keys(copy.tasks.links)]
    }
    expect(shape('en')).toEqual(shape('cs'))
    expect(shape('cs')).toEqual([[...INDUSTRY_ANCHORS], [...TASK_KEYS]])
  })

  it('takes the industry images from the Obory sections by anchor', () => {
    expect(
      industryImagesOf([
        { blockType: 'pageHero' },
        { blockType: 'industrySection', anchor: 'pharma', image: 12 },
        { blockType: 'industrySection', anchor: 'food', image: { id: 21 } },
        { blockType: 'industrySection', anchor: 'other', image: 99 },
        { blockType: 'industrySection', anchor: 'retail', image: null },
      ]),
    ).toEqual({ food: 21, pharma: 12, retail: null, metal: null })
  })

  it('seed:two-variants (#69) does not put submenu pages back on the top level', () => {
    const csItems = applySolutionsMenu(before, cs).items
    const step = applyNavItems(
      csItems,
      [
        { label: 'Kusová výroba', pageId: pageIds.smallBatch },
        { label: 'Pásová výroba', pageId: pageIds.conveyor },
      ],
      16,
      { locale: 'cs', canInsert: true, dryRun: false },
    )
    expect(step.missing).toEqual([])
    expect(step.items.map((item) => item.link.label)).toEqual(TOP_LEVEL_CS)
  })
})

describe('industry cards lead to the industry pages (Filip, 10. 12. 2026)', () => {
  const industryPageIds = { food: 201, pharma: 202, retail: 203, metal: 204 }
  const withPages = { ...cs, industryPageIds }
  const cardsOf = (items: NavItem[]) =>
    items[0].groups?.[0].links?.map((l) => [l.link.label, l.link.page, l.anchor ?? null])

  /** The menu on the test web before the change: 4 cards to the Obory sections, l4 Logistika. */
  const sectionMenu = (): NavItem[] => {
    const items = applySolutionsMenu(before, cs).items
    const [solutions, ...rest] = items
    const [industries, ...groups] = solutions.groups ?? []
    const links = [
      ...(industries.links ?? []).slice(0, 3),
      {
        id: 'hdr_solutions_industries_l4',
        link: { label: 'Logistika', type: 'internal' as const, page: INDUSTRIES },
        anchor: 'logistics',
        image: 14,
      },
    ]
    return [{ ...solutions, groups: [{ ...industries, links }, ...groups] }, ...rest]
  }

  it('a new menu links each card to its page, without an anchor', () => {
    expect(cardsOf(applySolutionsMenu(before, withPages).items)).toEqual([
      ['Potravinářství', 201, null],
      ['Farmacie a zdravotnictví', 202, null],
      ['Retail a e-commerce', 203, null],
      ['Strojírenství', 204, null],
    ])
  })

  it('cs: relinks the section cards, Logistika goes, Strojírenství comes in a new row', () => {
    const step = applySolutionsMenu(sectionMenu(), withPages)
    expect(cardsOf(step.items)).toEqual([
      ['Potravinářství', 201, null],
      ['Farmacie a zdravotnictví', 202, null],
      ['Retail a e-commerce', 203, null],
      ['Strojírenství', 204, null],
    ])
    expect(step.items[0].groups?.[0].links?.map((l) => l.id)).toEqual(
      INDUSTRY_ANCHORS.map((key) => INDUSTRY_ROW_IDS[key]),
    )
    expect(step.changes).toEqual([
      'card "Potravinářství" links to page 201',
      'card "Farmacie a zdravotnictví" links to page 202',
      'card "Retail a e-commerce" links to page 203',
      'added card "Strojírenství"',
      'removed card "Logistika"',
    ])
    // The task group and the top level stay as they were.
    expect(step.items[0].groups?.[1]).toEqual(sectionMenu()[0].groups?.[1])
    expect(step.items.map((item) => item.link.label)).toEqual(TOP_LEVEL_CS)
    expect(applySolutionsMenu(step.items, withPages).changes).toEqual([])
  })

  it('en fills only the label of the new card', () => {
    const csItems = applySolutionsMenu(sectionMenu(), withPages).items
    const enItems = csItems.map((item, i) =>
      i === 0
        ? {
            ...item,
            groups: item.groups?.map((group, g) =>
              g === 0
                ? {
                    ...group,
                    links: group.links?.map((l) =>
                      l.id === INDUSTRY_ROW_IDS.metal
                        ? { ...l, link: { ...l.link, label: null as unknown as string } }
                        : l,
                    ),
                  }
                : group,
            ),
          }
        : item,
    )
    const step = applySolutionsMenu(enItems, { ...en, industryPageIds })
    expect(step.changes).toEqual(['label "Mechanical engineering"'])
  })

  it('keeps an image that someone set in the admin, fills a missing one', () => {
    const images = { ...industryImages, metal: 129 }
    const step = applySolutionsMenu(sectionMenu(), { ...withPages, industryImages: images })
    expect(step.items[0].groups?.[0].links?.map((l) => l.image)).toEqual([21, 12, 13, 129])
    const edited = step.items.map((item, i) =>
      i === 0
        ? {
            ...item,
            groups: item.groups?.map((group, g) =>
              g === 0
                ? {
                    ...group,
                    links: group.links?.map((l) =>
                      l.id === INDUSTRY_ROW_IDS.food ? { ...l, image: 77 } : l,
                    ),
                  }
                : group,
            ),
          }
        : item,
    )
    expect(applySolutionsMenu(edited, { ...withPages, industryImages: images }).changes).toEqual([])
  })

  it('without the page a card falls back to its Obory section', () => {
    const step = applySolutionsMenu(sectionMenu(), { ...cs, industryPageIds: { food: 201 } })
    expect(cardsOf(step.items)).toEqual([
      ['Potravinářství', 201, null],
      ['Farmacie a zdravotnictví', INDUSTRIES, 'pharma'],
      ['Retail a e-commerce', INDUSTRIES, 'retail'],
      ['Strojírenství', INDUSTRIES, 'metal'],
    ])
  })
})

describe('headerNav', () => {
  const page = (id: number, slug: string) => ({ id, slug }) as Page
  const header = {
    id: 1,
    navItems: [
      {
        id: 'hdr_solutions',
        link: { label: 'Řešení', type: 'internal', page: null },
        groups: [
          {
            id: 'g1',
            title: 'Podle typu výroby',
            links: [
              {
                id: 'l1',
                link: {
                  label: 'Pásová výroba',
                  type: 'internal',
                  page: page(20, 'kamerova-kontrola-kvality'),
                },
              },
              // An unpublished or deleted page: no link.
              { id: 'l2', link: { label: 'Smazaná', type: 'internal', page: 99 } },
            ],
          },
          { id: 'g2', title: 'Prázdná', links: [] },
          {
            id: 'g3',
            title: 'Podle oboru',
            links: [
              {
                id: 'l3',
                link: { label: 'Potravinářství', type: 'internal', page: page(17, 'obory') },
                anchor: '#food',
                image: {
                  id: 21,
                  url: '/api/media/file/food.png',
                  sizes: { thumbnail: { url: '/api/media/file/food-400x388.png' } },
                  focalX: 50,
                  focalY: 40,
                } as Media,
              },
              // A card without an image keeps its link.
              {
                id: 'l4',
                link: { label: 'Logistika', type: 'internal', page: page(17, 'obory') },
                anchor: 'logistics',
              },
            ],
          },
        ],
        moreLink: { label: 'Všechny obory', type: 'internal', page: page(17, 'obory') },
      },
      { id: 'b', link: { label: 'Blog', type: 'external', url: '/cs/blog' } },
    ],
    secondaryLink: {
      link: { label: 'Přihlášení', type: 'external', url: 'https://app.robopipe.io', newTab: true },
    },
    cta: { link: { label: 'Domluvit demo', type: 'internal', page: page(15, 'kontakt') } },
  } as Header

  it('resolves plain links and drops empty groups and links', () => {
    expect(headerNav(header, 'cs')).toEqual({
      items: [
        {
          kind: 'menu',
          id: 'nav-menu-hdr_solutions',
          label: 'Řešení',
          groups: [
            {
              title: 'Podle typu výroby',
              layout: 'list',
              links: [
                { label: 'Pásová výroba', href: '/cs/kamerova-kontrola-kvality', newTab: false },
              ],
            },
            {
              title: 'Podle oboru',
              layout: 'cards',
              links: [
                {
                  label: 'Potravinářství',
                  href: '/cs/obory#food',
                  newTab: false,
                  image: { src: '/api/media/file/food-400x388.png', objectPosition: '50% 40%' },
                },
                { label: 'Logistika', href: '/cs/obory#logistics', newTab: false },
              ],
            },
          ],
          more: { label: 'Všechny obory', href: '/cs/obory', newTab: false },
        },
        { kind: 'link', label: 'Blog', href: '/cs/blog', newTab: false },
      ],
      secondary: { label: 'Přihlášení', href: 'https://app.robopipe.io', newTab: true },
      cta: { label: 'Domluvit demo', href: '/cs/kontakt', newTab: false },
    })
  })

  it('marks the current page and its section', () => {
    expect(isCurrentHref('/cs/blog', '/cs/blog')).toBe(true)
    expect(isActiveHref('/cs/blog', '/cs/blog/clanek', 'cs')).toBe(true)
    expect(isCurrentHref('/cs/blog', '/cs/blog/clanek')).toBe(false)
    expect(isActiveHref('/cs', '/cs/blog', 'cs')).toBe(false)
    expect(isActiveHref('https://app.robopipe.io', '/cs', 'cs')).toBe(false)
    // A section link is never current: "Všechny obory" carries the state of the page.
    expect(isActiveHref('/cs/obory#food', '/cs/obory', 'cs')).toBe(false)
    expect(isCurrentHref('/cs/obory#food', '/cs/obory')).toBe(false)
  })
})
