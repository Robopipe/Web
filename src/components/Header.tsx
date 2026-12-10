'use client'

import { useLocale, useTranslations } from 'next-intl'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import type { Locale } from '@/i18n/routing'
import { isActiveHref, menuLinks, type HeaderNav, type NavEntry, type NavGroup } from '@/lib/nav'

import { LanguageSwitcher } from './LanguageSwitcher'
import { MobileNav } from './MobileNav'
import { Chevron, currentAttr, MenuImage, NavAnchor } from './NavParts'
import { buttonClasses } from './ui'

type Props = {
  nav: HeaderNav
}

const itemClasses = (active: boolean) =>
  `flex h-11 items-center gap-1.5 whitespace-nowrap rounded-sm px-2.5 text-[15px] transition-colors hover:bg-surface-3 xl:px-3 ${
    active ? 'font-semibold text-brand-fg' : 'text-text-90'
  }`

const groupTitleClasses = 'mb-2 text-xs font-medium uppercase tracking-[0.08em] text-text-55'

/** Industries: two columns of cards with an image and a name. */
const CardGroup: React.FC<{ group: NavGroup; labelId: string; showImages: boolean }> = ({
  group,
  labelId,
  showImages,
}) => {
  const locale = useLocale() as Locale
  const pathname = usePathname()
  return (
    <ul aria-labelledby={labelId} className="grid grid-cols-2 gap-x-3 gap-y-2">
      {group.links.map((link) => {
        const current = currentAttr(link.href, pathname, locale)
        return (
          <li key={link.href}>
            <NavAnchor
              link={link}
              current={current}
              className={`-mx-1.5 flex flex-col gap-2 rounded-sm p-1.5 text-[15px] font-medium leading-snug transition-colors hover:bg-surface-3 ${
                current ? 'text-brand-fg' : 'text-text-90'
              }`}
            >
              <MenuImage
                image={link.image}
                show={showImages}
                sizes="200px"
                className="aspect-[16/10] w-full"
              />
              <span className="flex min-h-6 items-center">{link.label}</span>
            </NavAnchor>
          </li>
        )
      })}
    </ul>
  )
}

/** Tasks: a list of plain links. */
const ListGroup: React.FC<{ group: NavGroup; labelId: string }> = ({ group, labelId }) => {
  const locale = useLocale() as Locale
  const pathname = usePathname()
  return (
    <ul aria-labelledby={labelId}>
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
  )
}

/** Delay before a hover-opened panel closes, so the pointer can cross the gap to the panel. */
const HOVER_CLOSE_DELAY_MS = 200
/** Smallest distance between the panel and the edge of the window. */
const PANEL_EDGE_PX = 16

/** Only a real mouse on a device with hover opens the panel on hover. Touch keeps the click. */
const isHoverPointer = (event: React.PointerEvent) =>
  event.pointerType === 'mouse' && window.matchMedia('(hover: hover)').matches

/**
 * Submenu after the W3C "Disclosure Navigation Menu" pattern: a button with aria-expanded and
 * aria-controls. A click opens and pins the panel. A mouse hover opens it too, and leaving the
 * item closes it after a short delay unless a click pinned it. Esc, a click outside and focus
 * leaving the item close it. The card images load when the panel opens for the first time.
 */
const DesktopMenu: React.FC<{ entry: Extract<NavEntry, { kind: 'menu' }> }> = ({ entry }) => {
  const locale = useLocale() as Locale
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [opened, setOpened] = useState(false)
  const itemRef = useRef<HTMLLIElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  /** True when a click or a key opened the panel: then leaving with the mouse does not close it. */
  const pinned = useRef(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const cancelClose = () => clearTimeout(closeTimer.current)
  const show = (pin: boolean) => {
    cancelClose()
    pinned.current = pin
    setOpen(true)
    setOpened(true)
  }
  const hide = useCallback(() => {
    clearTimeout(closeTimer.current)
    pinned.current = false
    setOpen(false)
  }, [])

  const [lastPathname, setLastPathname] = useState(pathname)
  if (lastPathname !== pathname) {
    setLastPathname(pathname)
    setOpen(false)
  }

  useEffect(() => () => clearTimeout(closeTimer.current), [])

  // The panel starts at the left edge of the item. Near the right edge of the window it moves
  // left so it does not overflow (the centred bar leaves less room on narrow screens).
  useLayoutEffect(() => {
    const item = itemRef.current
    const panel = panelRef.current
    if (!open || !item || !panel) return
    const place = () => {
      const left = item.getBoundingClientRect().left
      const room = document.documentElement.clientWidth - PANEL_EDGE_PX - left
      const overflow = panel.offsetWidth - room
      const shift = overflow > 0 ? Math.min(overflow, left - PANEL_EDGE_PX) : 0
      panel.style.left = `${-Math.max(shift, 0)}px`
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!itemRef.current?.contains(event.target as Node)) hide()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      hide()
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, hide])

  const active = menuLinks(entry).some((link) => isActiveHref(link.href, pathname, locale))
  const more = entry.more
  const moreCurrent = more ? currentAttr(more.href, pathname, locale) : undefined

  return (
    <li
      ref={itemRef}
      className="relative"
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null
        if (next && !itemRef.current?.contains(next)) hide()
      }}
      onPointerEnter={(event) => {
        if (!isHoverPointer(event)) return
        if (open) cancelClose()
        else show(false)
      }}
      onPointerLeave={(event) => {
        if (!isHoverPointer(event) || !open || pinned.current) return
        cancelClose()
        closeTimer.current = setTimeout(() => setOpen(false), HOVER_CLOSE_DELAY_MS)
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={entry.id}
        onClick={() => {
          // A click on a hover-opened panel pins it instead of closing it under the pointer.
          if (open && pinned.current) hide()
          else show(true)
        }}
        className={`${itemClasses(active)} ${open ? 'bg-surface-5' : ''}`}
      >
        {entry.label}
        <Chevron open={open} />
      </button>
      {/* The ::before strip covers the gap under the button, so hover does not drop there. */}
      <div
        ref={panelRef}
        id={entry.id}
        hidden={!open}
        className="absolute left-0 top-full z-50 mt-3.5 w-[min(760px,calc(100vw-2rem))] rounded-md bg-white p-6 shadow-popup before:absolute before:inset-x-0 before:bottom-full before:h-3.5 before:content-['']"
      >
        <div className="flex gap-8">
          {entry.groups.map((group, g) => {
            const labelId = `${entry.id}-g${g}`
            return (
              <div
                key={g}
                className={`min-w-0 ${group.layout === 'cards' ? 'flex-[3]' : 'flex-[2]'}`}
              >
                <p id={labelId} className={groupTitleClasses}>
                  {group.title}
                </p>
                {group.layout === 'cards' ? (
                  <CardGroup group={group} labelId={labelId} showImages={opened} />
                ) : (
                  <ListGroup group={group} labelId={labelId} />
                )}
              </div>
            )
          })}
        </div>
        {more && (
          <div className="mt-4 border-t border-border-5 pt-2">
            <NavAnchor
              link={more}
              current={moreCurrent}
              className={`-mx-2 inline-flex min-h-11 items-center gap-1.5 rounded-sm px-2 text-[15px] font-semibold transition-colors hover:bg-surface-3 ${
                moreCurrent ? 'text-brand-fg' : 'text-text-90'
              }`}
            >
              {more.label}
              <span aria-hidden="true">→</span>
            </NavAnchor>
          </div>
        )}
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
        {/*
          From lg: logo left, main menu in the centre, the rest right (grid 1fr auto 1fr).
          The bar is wider than the page content (88rem), so the right block fits in its half
          with a 32 px gap and the menu is exactly in the centre from 1280 px. Between 1024 and
          1279 px the right block is wider than its half: the grid moves the menu a little left
          instead of overlapping it.
        */}
        <div className="container-site flex h-18 items-center gap-2 lg:grid lg:max-w-[88rem] lg:grid-cols-[1fr_auto_1fr] lg:gap-x-8">
          <Link
            href={`/${locale}`}
            className="flex min-h-11 shrink-0 flex-col items-end justify-center justify-self-start"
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

          <nav aria-label={t('nav.main')} className="hidden lg:block">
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

          <div className="ml-auto flex items-center gap-2 lg:ml-0 lg:justify-self-end">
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
            {/* The language switch is the last item, after the demo button (#70 round 4). */}
            <LanguageSwitcher variant="header" className="hidden lg:flex" />
            <MobileNav nav={nav} open={mobileOpen} onOpenChange={setMobileOpen} />
          </div>
        </div>
      </header>
    </>
  )
}
