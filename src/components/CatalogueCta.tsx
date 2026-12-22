'use client'

import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useEffect, useRef, useState } from 'react'

import { useConsent } from '@/components/consent/ConsentProvider'
import { buttonClasses } from '@/components/ui'
import type { Locale } from '@/i18n/routing'
import { trackEvent } from '@/lib/analytics'
import {
  CATALOGUE_CTA_SCROLL_SHARE,
  browserStorage,
  catalogueCtaHref,
  closeCatalogueCta,
  isCatalogueCtaClosed,
  isCatalogueCtaExcluded,
} from '@/lib/catalogueCta'
import { isLocaleSuggestionSuppressed, suggestedLocale } from '@/lib/localeSuggestion'

/** The language suggestion uses the same corner. The box waits until it is gone. */
const localeSuggestionPending = (locale: Locale): boolean => {
  if (isLocaleSuggestionSuppressed()) return false
  const suggested = suggestedLocale()
  return Boolean(suggested && suggested !== locale)
}

/**
 * Gives the page as much space at its end as the box covers, so the footer can scroll
 * above it, as the cookie banner does. The space is at the end of the page, so nothing
 * above it moves (no layout shift).
 */
const useReservedSpaceBelow = (ref: React.RefObject<HTMLElement | null>, active: boolean) => {
  useEffect(() => {
    const box = ref.current
    if (!active || !box) return
    const reserve = () => {
      // offsetHeight ignores the slide-in transform. The card keeps the same gap above as
      // below it (`bottom`), the bar on phones has none.
      const gap = parseFloat(getComputedStyle(box).bottom) || 0
      const height = `${box.offsetHeight + 2 * gap}px`
      document.body.style.paddingBottom = height
      document.documentElement.style.scrollPaddingBottom = height
    }
    reserve()
    const observer = new ResizeObserver(reserve)
    observer.observe(box)
    window.addEventListener('resize', reserve)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', reserve)
      document.body.style.paddingBottom = ''
      document.documentElement.style.scrollPaddingBottom = ''
    }
  }, [ref, active])
}

type Props = {
  /** False while the language has no catalogue PDF: the form on the pricing page is hidden then. */
  enabled: boolean
}

/**
 * Floating "download catalogue" box (issue #89, model: the consultation box on koala42.com).
 * A bar at the bottom on phones, a card in the bottom right corner from `sm`. It appears
 * after some scrolling, never together with the cookie banner or the language suggestion,
 * and a close keeps it away (localStorage). Renders nothing on the server.
 */
export const CatalogueCta: React.FC<Props> = ({ enabled }) => {
  const t = useTranslations('catalogueCta')
  const locale = useLocale() as Locale
  const pathname = usePathname()
  const bannerOpen = useConsent()?.bannerOpen ?? false
  const ref = useRef<HTMLElement>(null)

  // `closed` starts true, so the server HTML and the first client render have no box.
  const [closed, setClosed] = useState(true)
  const [ready, setReady] = useState(false)

  const excluded = !enabled || isCatalogueCtaExcluded(pathname, locale)

  useEffect(() => {
    // Reading localStorage (an external system) on mount — the sanctioned use of an effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setClosed(isCatalogueCtaClosed(browserStorage(), Date.now()))
  }, [])

  // Shows after the visitor scrolls, so it never covers the first screen with the demo button.
  useEffect(() => {
    if (closed || excluded || bannerOpen) return
    let frame = 0
    const check = () => {
      frame = 0
      const scrolled = window.scrollY > window.innerHeight * CATALOGUE_CTA_SCROLL_SHARE
      setReady(scrolled && !localeSuggestionPending(locale))
    }
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(check)
    }
    check()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [closed, excluded, bannerOpen, locale, pathname])

  const visible = ready && !closed && !excluded && !bannerOpen
  useReservedSpaceBelow(ref, visible)

  if (!visible) return null

  const close = () => {
    closeCatalogueCta(browserStorage(), Date.now())
    trackEvent('catalogue_cta_close', { cta_location: pathname })
    setClosed(true)
    // The box held the focus. Give it back to the page, as the cookie banner does.
    document.getElementById('main')?.focus({ preventScroll: true })
  }

  return (
    <aside
      ref={ref}
      aria-labelledby="catalogue-cta-title"
      data-testid="catalogue-cta"
      className="fixed inset-x-0 bottom-0 z-40 bg-surface-dark text-text-invert shadow-popup transition-[opacity,translate] duration-300 ease-out starting:translate-y-3 starting:opacity-0 motion-reduce:transition-none xl:inset-x-auto xl:right-4 xl:bottom-4 xl:w-80 xl:rounded-md"
    >
      <div className="flex items-center gap-3 py-3 pr-2 pl-4 xl:block xl:p-5 xl:pr-5">
        <div className="min-w-0 flex-1 xl:pr-8">
          <p
            id="catalogue-cta-title"
            className="font-heading text-[15px] leading-5 font-semibold text-white xl:text-lg xl:leading-6"
          >
            {t('title')}
          </p>
          <p className="mt-1 hidden text-sm text-text-invert-60 xl:block">{t('text')}</p>
        </div>
        <Link
          href={catalogueCtaHref(locale)}
          onClick={() => trackEvent('catalogue_cta_click', { cta_location: pathname })}
          className={buttonClasses({
            variant: 'filled',
            className:
              'shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand xl:mt-4 xl:w-full',
          })}
        >
          {t('button')}
        </Link>
        <button
          type="button"
          onClick={close}
          aria-label={t('close')}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm text-text-invert-60 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-brand xl:absolute xl:top-2 xl:right-2"
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5" fill="none">
            <path
              d="M5 5l10 10M15 5L5 15"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </aside>
  )
}
