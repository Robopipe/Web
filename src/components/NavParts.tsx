import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

import type { Locale } from '@/i18n/routing'
import { isActiveHref, isCurrentHref, type NavImage, type NavLink } from '@/lib/nav'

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


/**
 * Image box of a menu card. The box has a fixed size, so the image can load late (`show`
 * turns true when the menu opens) without a layout shift. The label is next to the image,
 * so the image is decorative (empty alt).
 */
export const MenuImage: React.FC<{
  image?: NavImage | null
  show: boolean
  sizes: string
  className: string
}> = ({ image, show, sizes, className }) => (
  <span className={`relative block shrink-0 overflow-hidden rounded-sm bg-surface-5 ${className}`}>
    {show && image && (
      <Image
        src={image.src}
        alt=""
        fill
        sizes={sizes}
        className="object-cover"
        style={image.objectPosition ? { objectPosition: image.objectPosition } : undefined}
      />
    )}
  </span>
)
