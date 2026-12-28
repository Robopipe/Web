'use client'

import { useLocale, useTranslations } from 'next-intl'
import { usePathname } from 'next/navigation'
import React, { useEffect, useRef, useState } from 'react'

import type { Locale } from '@/i18n/routing'
import { isActiveHref, menuLinks, type HeaderNav } from '@/lib/nav'

import { LanguageSwitcher } from './LanguageSwitcher'
import { Chevron, currentAttr, MenuImage, NavAnchor } from './NavParts'
import { buttonClasses, ChevronRight } from './ui'

type Props = {
  nav: HeaderNav
  open: boolean
  onOpenChange: (open: boolean) => void
}

const PANEL_ID = 'mobile-menu'
const FOCUSABLE = 'a[href], button:not([disabled])'

/**
 * Menu under 1024 px (issue #70). It covers the screen under the header bar, locks the page
 * scroll, and closes with Esc and the close button (the header closes it on navigation).
 * Tab stays in the menu.
 */
export const MobileNav: React.FC<Props> = ({ nav, open, onOpenChange }) => {
  const pathname = usePathname()
  const locale = useLocale() as Locale
  const t = useTranslations('nav')
  const [expanded, setExpanded] = useState<string | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const root = document.documentElement
    const previous = root.style.overflow
    root.style.overflow = 'hidden'

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onOpenChange(false)
        buttonRef.current?.focus()
        return
      }
      if (event.key !== 'Tab' || !panelRef.current || !buttonRef.current) return
      // Focus loop: the toggle button, then the menu, then back to the button.
      const stops = [
        buttonRef.current,
        ...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE),
      ]
      const first = stops[0]
      const last = stops[stops.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    // The desktop bar takes over at 1024 px: close, so the page scroll comes back.
    const wide = window.matchMedia('(min-width: 1024px)')
    const onWide = () => wide.matches && onOpenChange(false)

    document.addEventListener('keydown', onKeyDown)
    wide.addEventListener('change', onWide)
    return () => {
      root.style.overflow = previous
      document.removeEventListener('keydown', onKeyDown)
      wide.removeEventListener('change', onWide)
    }
  }, [open, onOpenChange])

  const { items, secondary, cta } = nav
  const rowClasses = (active: boolean) =>
    `flex min-h-13 w-full items-center justify-between px-4 text-[17px] font-semibold transition-colors hover:bg-surface-chip sm:px-6 ${
      active ? 'text-brand-fg' : 'text-text-90'
    } aria-expanded:bg-surface-chip`

  return (
    <div className="lg:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={PANEL_ID}
        aria-label={open ? t('closeMenu') : t('menu')}
        onClick={() => onOpenChange(!open)}
        className="flex h-11 w-11 items-center justify-center rounded-md border border-border-12 text-text-90 hover:bg-surface-chip"
      >
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
          {open ? (
            <path d="M4 4l14 14M18 4L4 18" stroke="currentColor" strokeWidth="2" />
          ) : (
            <path d="M3 6h16M3 11h16M3 16h16" stroke="currentColor" strokeWidth="2" />
          )}
        </svg>
      </button>

      <div
        ref={panelRef}
        id={PANEL_ID}
        hidden={!open}
        className="fixed inset-x-0 bottom-0 top-[73px] z-50 overflow-y-auto overscroll-contain bg-white"
      >
        <div className="flex min-h-full flex-col">
          <nav aria-label={t('main')} className="flex-1">
            <ul>
              {items.map((entry) => {
                if (entry.kind === 'link') {
                  const current = currentAttr(entry.href, pathname, locale)
                  return (
                    <li key={entry.href} className="border-b border-line">
                      <NavAnchor link={entry} current={current} className={rowClasses(!!current)} />
                    </li>
                  )
                }
                const isOpen = expanded === entry.id
                const active = menuLinks(entry).some((link) =>
                  isActiveHref(link.href, pathname, locale),
                )
                const subId = `${entry.id}-mobile`
                return (
                  <li key={entry.id} className="border-b border-line">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={subId}
                      onClick={() => setExpanded(isOpen ? null : entry.id)}
                      className={rowClasses(active)}
                    >
                      {entry.label}
                      <Chevron open={isOpen} />
                    </button>
                    <div id={subId} hidden={!isOpen} className="border-t border-line pb-2">
                      {entry.groups.map((group, g) => (
                        <div key={g}>
                          <p
                            id={`${subId}-g${g}`}
                            className="px-8 pb-1 pt-3 text-xs font-medium uppercase tracking-[0.08em] text-text-55 sm:px-10"
                          >
                            {group.title}
                          </p>
                          <ul aria-labelledby={`${subId}-g${g}`}>
                            {group.links.map((link) => {
                              const current = currentAttr(link.href, pathname, locale)
                              return (
                                <li key={link.href}>
                                  <NavAnchor
                                    link={link}
                                    current={current}
                                    // Same look as the left list of the desktop mega menu
                                    // (#109 round 2): bold, a 2 px brand line at the current link.
                                    className={`flex min-h-12 items-center gap-3 border-l-2 px-8 py-1 text-base font-bold transition-colors hover:text-brand-fg sm:px-10 ${
                                      current
                                        ? 'border-brand-fg text-brand-fg'
                                        : 'border-transparent text-text-heading'
                                    }`}
                                  >
                                    {group.layout === 'cards' && (
                                      // Loads when the submenu opens. The box keeps its size.
                                      <MenuImage
                                        image={link.image}
                                        show={isOpen}
                                        sizes="56px"
                                        className="h-9 w-14"
                                      />
                                    )}
                                    {link.label}
                                  </NavAnchor>
                                </li>
                              )
                            })}
                          </ul>
                        </div>
                      ))}
                      {entry.more && (
                        <NavAnchor
                          link={entry.more}
                          current={currentAttr(entry.more.href, pathname, locale)}
                          className="mt-1 flex min-h-12 items-center gap-1 border-t border-line px-8 text-base font-medium text-brand-fg transition-colors hover:text-brand-fg-hover sm:px-10"
                        >
                          {entry.more.label}
                          <ChevronRight className="h-4 w-4" />
                        </NavAnchor>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          </nav>

          <div className="sticky bottom-0 flex flex-col gap-3 border-t border-border-12 bg-white px-4 py-4 sm:px-6">
            <div className="flex items-center justify-between gap-2">
              <LanguageSwitcher variant="header" />
              {secondary && (
                <NavAnchor
                  link={secondary}
                  className="flex h-11 items-center gap-1 rounded-sm px-2 text-[15px] font-medium text-text-90 hover:bg-surface-3"
                >
                  {secondary.label}
                  <span aria-hidden="true">→</span>
                </NavAnchor>
              )}
            </div>
            {cta && (
              <NavAnchor
                link={cta}
                className={buttonClasses({ size: 'lg', className: 'w-full' })}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
