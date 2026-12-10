import type { Locale } from '@/i18n/routing'
import type { Header } from '@/payload-types'

import { hrefFor, type LinkData } from '@/components/CMSLink'
import { focalStyle, relativize } from '@/components/Media'

/**
 * Header menu as plain links (issue #70). The layout resolves it on the server, so the client
 * gets labels and paths, not the populated page documents.
 */
export type NavImage = { src: string; objectPosition?: string }
export type NavLink = { label: string; href: string; newTab: boolean; image?: NavImage | null }
/** A group whose links have images shows them as cards (industries). */
export type NavGroup = { title: string; layout: 'cards' | 'list'; links: NavLink[] }
export type NavEntry =
  | ({ kind: 'link' } & NavLink)
  | { kind: 'menu'; id: string; label: string; groups: NavGroup[]; more: NavLink | null }
export type HeaderNav = { items: NavEntry[]; secondary: NavLink | null; cta: NavLink | null }

type GroupLink = NonNullable<
  NonNullable<NonNullable<Header['navItems']>[number]['groups']>[number]['links']
>[number]

const toLink = (link: LinkData | null | undefined, locale: Locale): NavLink | null => {
  const href = hrefFor(link, locale)
  if (!href || !link?.label) return null
  return { label: link.label, href, newTab: link.type === 'external' && !!link.newTab }
}

/** The thumbnail size (400 px wide) is enough for a menu card. */
const toImage = (media: GroupLink['image']): NavImage | null => {
  if (!media || typeof media === 'number') return null
  const url = media.sizes?.thumbnail?.url ?? media.url
  if (!url) return null
  const objectPosition = focalStyle(media)?.objectPosition
  return {
    src: relativize(url),
    ...(objectPosition ? { objectPosition: String(objectPosition) } : {}),
  }
}

const toGroupLink = (entry: GroupLink, locale: Locale): NavLink | null => {
  const link = toLink(entry.link, locale)
  if (!link) return null
  const anchor = entry.anchor?.trim().replace(/^#/, '')
  const image = toImage(entry.image)
  return {
    ...link,
    ...(anchor ? { href: `${link.href}#${anchor}` } : {}),
    ...(image ? { image } : {}),
  }
}

export const headerNav = (header: Header, locale: Locale): HeaderNav => {
  const items: NavEntry[] = []
  for (const [i, item] of (header.navItems ?? []).entries()) {
    const groups = (item.groups ?? [])
      .map((group) => ({
        title: group.title,
        links: (group.links ?? [])
          .map((entry) => toGroupLink(entry, locale))
          .filter((link): link is NavLink => link !== null),
      }))
      .filter((group) => group.links.length > 0)
      .map((group) => ({
        ...group,
        layout: group.links.some((link) => link.image) ? ('cards' as const) : ('list' as const),
      }))
    if (groups.length) {
      if (item.link?.label) {
        items.push({
          kind: 'menu',
          id: `nav-menu-${item.id ?? i}`,
          label: item.link.label,
          groups,
          more: toLink(item.moreLink, locale),
        })
      }
      continue
    }
    const link = toLink(item.link, locale)
    if (link) items.push({ kind: 'link', ...link })
  }
  return {
    items,
    secondary: toLink(header.secondaryLink?.link, locale),
    cta: toLink(header.cta?.link, locale),
  }
}

/** All links of a submenu, for its active state. */
export const menuLinks = (entry: Extract<NavEntry, { kind: 'menu' }>): NavLink[] => [
  ...entry.groups.flatMap((group) => group.links),
  ...(entry.more ? [entry.more] : []),
]

/**
 * True when `href` is the current page or a section that contains it. A link to a section of
 * a page (`#anchor`) is never active: the page link ("Všechny obory") carries that state.
 */
export const isActiveHref = (href: string, pathname: string, locale: Locale): boolean => {
  if (/^https?:/.test(href) || href.includes('#')) return false
  if (href === `/${locale}`) return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** True when the current page is exactly `href` (for aria-current="page"). */
export const isCurrentHref = (href: string, pathname: string): boolean => pathname === href
