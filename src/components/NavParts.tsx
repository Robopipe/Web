import Link from 'next/link'
import React from 'react'

import type { Locale } from '@/i18n/routing'
import { isActiveHref, isCurrentHref, type NavLink } from '@/lib/nav'

/** `aria-current`: "page" on the current page, "true" on the section that contains it. */
export const currentAttr = (
  href: string,
  pathname: string,
  locale: Locale,
): 'page' | 'true' | undefined =>
  isCurrentHref(href, pathname) ? 'page' : isActiveHref(href, pathname, locale) ? 'true' : undefined

/** Plain or new-tab link for menu data. */
export const NavAnchor: React.FC<{
  link: NavLink
  className?: string
  current?: 'page' | 'true'
  children?: React.ReactNode
}> = ({ link, className, current, children }) => (
  <Link
    href={link.href}
    className={className}
    aria-current={current}
    {...(link.newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
  >
    {children ?? link.label}
  </Link>
)

export const Chevron: React.FC<{ open: boolean; className?: string }> = ({ open, className }) => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 12 12"
    fill="none"
    aria-hidden="true"
    className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''} ${className ?? ''}`}
  >
    <path d="M2.5 4.5L6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
  </svg>
)

