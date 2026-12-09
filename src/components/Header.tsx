'use client'

import { useLocale, useTranslations } from 'next-intl'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useEffect, useRef, useState } from 'react'

import type { Locale } from '@/i18n/routing'
import { isActiveHref, type HeaderNav, type NavEntry } from '@/lib/nav'

import { LanguageSwitcher } from './LanguageSwitcher'
import { MobileNav } from './MobileNav'
import { Chevron, currentAttr, NavAnchor } from './NavParts'
import { buttonClasses } from './ui'

type Props = {
  nav: HeaderNav
}

const itemClasses = (active: boolean) =>
  `flex h-11 items-center gap-1.5 whitespace-nowrap rounded-sm px-2.5 text-[15px] transition-colors hover:bg-surface-3 xl:px-3 ${
    active ? 'font-semibold text-brand-fg' : 'text-text-90'
  }`

/**
 * Submenu on click, after the W3C "Disclosure Navigation Menu" pattern: a button with
 * aria-expanded and aria-controls. Esc, a click outside and focus leaving the item close it.
 */
const DesktopMenu: React.FC<{ entry: Extract<NavEntry, { kind: 'menu' }> }> = ({ entry }) => {
  const locale = useLocale() as Locale
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const itemRef = useRef<HTMLLIElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const [lastPathname, setLastPathname] = useState(pathname)
  if (lastPathname !== pathname) {
    setLastPathname(pathname)
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!itemRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const active = entry.groups.some((group) =>
    group.links.some((link) => isActiveHref(link.href, pathname, locale)),
  )

  return (
    <li
      ref={itemRef}
      className="relative"
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null
        if (next && !itemRef.current?.contains(next)) setOpen(false)
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={entry.id}
        onClick={() => setOpen((v) => !v)}
        className={`${itemClasses(active)} ${open ? 'bg-surface-5' : ''}`}
      >
        {entry.label}
        <Chevron open={open} />
      </button>
      <div
        id={entry.id}
        hidden={!open}
        className="absolute left-0 top-full z-50 mt-3.5 w-[min(640px,calc(100vw-2rem))] rounded-md bg-white p-6 shadow-popup"
      >
        <div className="grid grid-cols-2 gap-8">
          {entry.groups.map((group, g) => (
            <div key={g}>
              <p
                id={`${entry.id}-g${g}`}
                className="mb-2 text-xs font-medium uppercase tracking-[0.08em] text-text-55"
              >
                {group.title}
              </p>
              <ul aria-labelledby={`${entry.id}-g${g}`}>
                {group.links.map((link) => {
                  const current = currentAttr(link.href, pathname, locale)
                  return (
                    <li key={link.href} className="border-b border-border-5 last:border-b-0">
                      <NavAnchor
                        link={link}
                        current={current}
                        className={`-mx-2 flex min-h-11 items-center rounded-sm px-2 text-[15px] font-medium transition-colors hover:bg-surface-3 ${
                          current ? 'text-brand-fg' : 'text-text-90'
                        }`}
                      />
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </li>
  )
}

export const Header: React.FC<Props> = ({ nav }) => {
  const locale = useLocale() as Locale
  const pathname = usePathname()
  const t = useTranslations()
  const { items, secondary, cta } = nav
  const [mobileOpen, setMobileOpen] = useState(false)

  // Close the mobile menu on navigation: render-time state adjustment, not an effect.
  const [lastPathname, setLastPathname] = useState(pathname)
  if (lastPathname !== pathname) {
    setLastPathname(pathname)
    setMobileOpen(false)
  }

  return (
    <>
      <a
        href="#main"
        className="sr-only z-[60] rounded-sm bg-brand px-4 py-3 font-semibold text-brand-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        {t('common.skipToContent')}
      </a>
      <header className="sticky top-0 z-50 border-b border-border-12 bg-white">
        <div className="container-site flex h-18 items-center gap-2">
          <Link
            href={`/${locale}`}
            className="flex min-h-11 shrink-0 flex-col items-end justify-center"
            aria-label="Robopipe by KOALA42"
          >
            <Image
              src="/logo.svg"
              alt="Robopipe"
              width={214}
              height={38}
              priority
              className="h-[22px] w-auto"
            />
            <span className="mt-0.5 text-[10px] font-medium leading-none tracking-wide text-text-60">
              by KOALA42
            </span>
          </Link>

          <nav aria-label={t('nav.main')} className="ml-4 hidden lg:block xl:ml-8">
            <ul className="flex items-center gap-2">
              {items.map((entry) =>
                entry.kind === 'menu' ? (
                  <DesktopMenu key={entry.id} entry={entry} />
                ) : (
                  <li key={entry.href}>
                    <NavAnchor
                      link={entry}
                      current={currentAttr(entry.href, pathname, locale)}
                      className={itemClasses(isActiveHref(entry.href, pathname, locale))}
                    />
                  </li>
                ),
              )}
            </ul>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <LanguageSwitcher variant="header" className="hidden lg:flex" />
            {secondary && (
              <NavAnchor
                link={secondary}
                className="hidden h-11 items-center whitespace-nowrap rounded-sm px-2.5 text-[15px] font-medium text-text-90 transition-colors hover:bg-surface-3 lg:flex xl:px-3"
              />
            )}
            {cta && (
              <NavAnchor
                link={cta}
                className={buttonClasses({
                  size: 'nav',
                  // Under 360 px the logo, button and menu toggle do not fit in one row.
                  className: `max-[359px]:hidden ${mobileOpen ? 'max-lg:hidden' : ''}`,
                })}
              />
            )}
            <MobileNav nav={nav} open={mobileOpen} onOpenChange={setMobileOpen} />
          </div>
        </div>
      </header>
    </>
  )
}
