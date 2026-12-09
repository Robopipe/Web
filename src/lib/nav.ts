import type { Locale } from '@/i18n/routing'
import type { Header } from '@/payload-types'

import { hrefFor, type LinkData } from '@/components/CMSLink'

/**
 * Header menu as plain links (issue #70). The layout resolves it on the server, so the client
 * gets labels and paths, not the populated page documents.
 */
export type NavLink = { label: string; href: string; newTab: boolean }
export type NavGroup = { title: string; links: NavLink[] }
export type NavEntry =
  | ({ kind: 'link' } & NavLink)
  | { kind: 'menu'; id: string; label: string; groups: NavGroup[] }
export type HeaderNav = { items: NavEntry[]; secondary: NavLink | null; cta: NavLink | null }

const toLink = (link: LinkData | null | undefined, locale: Locale): NavLink | null => {
  const href = hrefFor(link, locale)
  if (!href || !link?.label) return null
  return { label: link.label, href, newTab: link.type === 'external' && !!link.newTab }
}

export const headerNav = (header: Header, locale: Locale): HeaderNav => {
  const items: NavEntry[] = []
  for (const [i, item] of (header.navItems ?? []).entries()) {
    const groups = (item.groups ?? [])
      .map((group) => ({
        title: group.title,
        links: (group.links ?? [])
          .map((entry) => toLink(entry.link, locale))
          .filter((link): link is NavLink => link !== null),
      }))
      .filter((group) => group.links.length > 0)
    if (groups.length) {
      if (item.link?.label) {
        items.push({ kind: 'menu', id: `nav-menu-${item.id ?? i}`, label: item.link.label, groups })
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

/** True when `href` is the current page or a section that contains it. */
export const isActiveHref = (href: string, pathname: string, locale: Locale): boolean => {
  if (/^https?:/.test(href)) return false
  if (href === `/${locale}`) return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** True when the current page is exactly `href` (for aria-current="page"). */
export const isCurrentHref = (href: string, pathname: string): boolean => pathname === href
