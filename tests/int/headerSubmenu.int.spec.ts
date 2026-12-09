import { describe, expect, it } from 'vitest'

import { headerNav, isActiveHref, isCurrentHref } from '@/lib/nav'
import type { Header, Page } from '@/payload-types'
import {
  applySolutionsMenu,
  SOLUTION_KEYS,
  SOLUTIONS_MENU_COPY,
  type NavItem,
  type SolutionKey,
} from '@/seed/solutionsMenu'
import { applyNavItems } from '@/seed/twoVariants'

/** Issue #70: header with the "Řešení" submenu (variant A). */

const pageIds = Object.fromEntries(SOLUTION_KEYS.map((key, i) => [key, 100 + i])) as Record<
  SolutionKey,
  number
>
const CONTACT = 15
const internal = (label: string | null, page: number, id = `row-${page}`): NavItem => ({
  id,
  link: { label: label as string, type: 'internal', page },
})

// The header on the branch of #69: 7 items.
const before: NavItem[] = [
  internal('Obory', 17),
  { id: 'row-cs', link: { label: 'Případové studie', type: 'external', url: '/cs/case-studies' } },
  internal('Kusová výroba', pageIds.smallBatch),
  internal('Pásová výroba', pageIds.conveyor),
  internal('Ceník', 16),
  { id: 'row-blog', link: { label: 'Blog', type: 'external', url: '/cs/blog' } },
  internal('Kontakt', CONTACT),
]

const cs = { locale: 'cs' as const, canInsert: true, pageIds, contactId: CONTACT }
const en = { locale: 'en' as const, canInsert: false, pageIds, contactId: CONTACT }

/** What findGlobal returns in en (fallbackLocale false) right after the cs write. */
const withoutLabels = (items: NavItem[]): NavItem[] =>
  items.map((item) =>
    item.groups?.length
      ? {
          ...item,
          link: { ...item.link, label: null as unknown as string },
          groups: item.groups.map((group) => ({
            ...group,
            title: null as unknown as string,
            links: group.links?.map((link) => ({
              ...link,
              link: { ...link.link, label: null as unknown as string },
            })),
          })),
        }
      : item,
  )

describe('applySolutionsMenu', () => {
  it('cs: submenu first, solution pages and "Kontakt" leave the top level', () => {
    const step = applySolutionsMenu(before, cs)
    expect(step.items.map((item) => item.link.label)).toEqual([
      'Řešení',
      'Obory',
      'Případové studie',
      'Ceník',
      'Blog',
    ])
    const [solutions] = step.items
    expect(solutions.groups?.map((g) => g.title)).toEqual(['Podle typu výroby', 'Podle úlohy'])
    expect(solutions.groups?.map((g) => g.links?.map((l) => l.link.label))).toEqual([
      ['Pásová výroba', 'Kusová výroba', 'Kamera na pronájem'],
      [
        'Detekce vad',
        'Počítání kusů',
        'Kontrola etiket',
        'Kompletnost balení',
        'Automatické označování snímků',
      ],
    ])
    expect(solutions.groups?.flatMap((g) => g.links?.map((l) => l.link.page))).toEqual(
      SOLUTION_KEYS.map((key) => pageIds[key]),
    )
    expect(step.changes).toEqual(['added submenu "Řešení"', 'removed 3 items'])
  })

  it('repeated runs change nothing, and en only fills empty en labels', () => {
    const csItems = applySolutionsMenu(before, cs).items
    expect(applySolutionsMenu(csItems, cs).changes).toEqual([])

    const enStep = applySolutionsMenu(withoutLabels(csItems), en)
    expect(enStep.items[0].link.label).toBe('Solutions')
    expect(enStep.items[0].groups?.map((g) => g.title)).toEqual(['By production type', 'By task'])
    expect(enStep.items[0].id).toBe(csItems[0].id)
    expect(enStep.changes).toHaveLength(11)
    expect(applySolutionsMenu(enStep.items, en).changes).toEqual([])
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
    const shape = (locale: 'cs' | 'en') =>
      SOLUTIONS_MENU_COPY[locale].groups.map((g) => g.links.map((l) => l.key))
    expect(shape('en')).toEqual(shape('cs'))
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
    expect(step).toEqual({ items: csItems, changes: [], missing: [] })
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
              { id: 'l1', link: { label: 'Pásová výroba', type: 'internal', page: page(20, 'kamerova-kontrola-kvality') } },
              // An unpublished or deleted page: no link.
              { id: 'l2', link: { label: 'Smazaná', type: 'internal', page: 99 } },
            ],
          },
          { id: 'g2', title: 'Prázdná', links: [] },
        ],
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
              links: [{ label: 'Pásová výroba', href: '/cs/kamerova-kontrola-kvality', newTab: false }],
            },
          ],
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
  })
})
