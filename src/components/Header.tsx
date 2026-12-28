'use client'

import { useLocale, useTranslations } from 'next-intl'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import type { Locale } from '@/i18n/routing'
import { isActiveHref, menuLinks, type HeaderNav, type NavEntry, type NavGroup } from '@/lib/nav'

import { LanguageSwitcher } from './LanguageSwitcher'
import { MobileNav } from './MobileNav'
import { Chevron, currentAttr, MenuImage, NavAnchor } from './NavParts'
import { buttonClasses, ChevronRight } from './ui'

type Props = {
  nav: HeaderNav
}

const itemClasses = (active: boolean) =>
  `flex h-11 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-[15px] nav-hover xl:px-3 ${
    active ? 'font-semibold text-brand-fg' : 'text-text-90'
  }`

/** Open item of the header: light fill, radius 6 px, brand colour (ui.com #f4f5f6). */
const openItemClasses = 'bg-surface-chip text-brand-fg!'

const groupTitleClasses = 'mb-3 text-xs font-medium uppercase tracking-[0.08em] text-text-55'

/**
 * Industries: one row of cards with an image, a bold name and a chevron, as the right side of
 * the mega menu of ui.com (f3, issue #109 round 2).
 */
const CardGroup: React.FC<{ group: NavGroup; labelId: string; showImages: boolean }> = ({
  group,
  labelId,
  showImages,
}) => {
  const locale = useLocale() as Locale
  const pathname = usePathname()
  return (
    <ul aria-labelledby={labelId} className="grid grid-cols-4 gap-4">
      {group.links.map((link) => {
        const current = currentAttr(link.href, pathname, locale)
        return (
          <li key={link.href}>
            <NavAnchor
              link={link}
              current={current}
              className={`group/card flex flex-col items-center gap-3 rounded-md p-1.5 text-center text-[15px] leading-snug font-bold nav-hover ${
                current ? 'text-brand-fg' : 'text-text-heading'
              }`}
            >
              <MenuImage
                image={link.image}
                show={showImages}
                sizes="240px"
                className="aspect-[16/10] w-full"
              />
              {/* The chevron stays inline, so it follows the last word of a two-line name. */}
              <span className="min-h-6">
                {link.label}
                <ChevronRight className="ml-0.5 inline-block h-3.5 w-3.5 align-[-2px] text-brand-fg" />
              </span>
            </NavAnchor>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Tasks: the left list of the mega menu (ui.com f3). Bold links. The current link and the link
 * under the pointer get the brand colour and a 2 px brand line on the dividing line.
 */
const ListGroup: React.FC<{ group: NavGroup; labelId: string }> = ({ group, labelId }) => {
  const locale = useLocale() as Locale
  const pathname = usePathname()
  return (
    <ul aria-labelledby={labelId}>
      {group.links.map((link) => {
        const current = currentAttr(link.href, pathname, locale)
        return (
          <li key={link.href}>
            <NavAnchor
              link={link}
              current={current}
              className={`-mr-px flex min-h-11 items-center border-r-2 py-2 pr-8 text-[15px] leading-snug font-bold transition-colors hover:border-brand-fg hover:text-brand-fg ${
                current ? 'border-brand-fg text-brand-fg' : 'border-transparent text-text-heading'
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
        className={`${itemClasses(active)} ${open ? openItemClasses : ''}`}
      >
        {entry.label}
        <Chevron open={open} />
      </button>
      {/*
        Mega menu after ui.com (f3, issue #109 round 2): a white panel over the full width
        under the header (the sticky header is its containing block). Left the list of tasks
        with a vertical dividing line, right the industry cards. The page under it is blurred
        and dimmed. The dimming lets the pointer through, so a click on the page closes the
        menu and leaving the item with the mouse closes it too. The ::before strip covers the
        gap between the button and the panel.
      */}
      {open && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-full z-40 h-screen bg-black/40 backdrop-blur-[20px]"
          data-menu-backdrop=""
        />
      )}
      <div
        id={entry.id}
        hidden={!open}
        className="absolute inset-x-0 top-full z-50 border-t border-border-12 bg-white before:absolute before:inset-x-0 before:bottom-full before:h-4 before:content-['']"
      >
        <div className="container-site flex py-6">
          {entry.groups
            .filter((group) => group.layout === 'list')
            .map((group) => {
              const labelId = `${entry.id}-g${entry.groups.indexOf(group)}`
              return (
                <div key={labelId} className="w-64 shrink-0 border-r border-border-12">
                  <p id={labelId} className={groupTitleClasses}>
                    {group.title}
                  </p>
                  <ListGroup group={group} labelId={labelId} />
                </div>
              )
            })}
          <div className="min-w-0 flex-1 pl-10">
            {entry.groups
              .filter((group) => group.layout === 'cards')
              .map((group) => {
                const labelId = `${entry.id}-g${entry.groups.indexOf(group)}`
                return (
                  <div key={labelId}>
                    <p id={labelId} className={groupTitleClasses}>
                      {group.title}
                    </p>
                    <CardGroup group={group} labelId={labelId} showImages={opened} />
                  </div>
                )
              })}
            {more && (
              <NavAnchor
                link={more}
                current={moreCurrent}
                className={`mt-3 inline-flex min-h-11 items-center gap-1 text-[15px] font-medium hover:text-brand-fg-hover ${
                  moreCurrent ? 'text-brand-fg-hover' : 'text-brand-fg'
                }`}
              >
                {more.label}
                <ChevronRight className="h-4 w-4" />
              </NavAnchor>
            )}
          </div>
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
        {/*
          The bar is as wide as the page content. From lg: logo left, the rest right, and the
          main menu in the middle of the free space between them. The space from the logo to
          the first menu label equals the space from the last menu label to the login label
          (#70 round 5).
        */}
        <div className="container-site flex h-18 items-center gap-2 lg:justify-between">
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

          {/* The left padding equals the padding of the login link, so both label gaps match. */}
          <nav aria-label={t('nav.main')} className="hidden lg:block lg:pl-2.5 xl:pl-3">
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

          <div className="ml-auto flex items-center gap-2 lg:ml-0">
            {secondary && (
              <NavAnchor
                link={secondary}
                className="hidden h-11 items-center whitespace-nowrap rounded-sm px-2.5 text-[15px] font-medium text-text-90 nav-hover lg:flex xl:px-3"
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
