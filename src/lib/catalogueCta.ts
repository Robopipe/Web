import type { Locale } from '@/i18n/routing'
import { PRICING_SLUGS } from '@/lib/paths'

/**
 * Floating "download catalogue" box (issue #89). It links to the existing catalogue form
 * under the plan comparison on the pricing page. Nothing new on the server.
 */

/** localStorage key. The value is the time of the close in milliseconds. */
export const CATALOGUE_CTA_STORAGE_KEY = 'rp_catalogue_cta_closed'

/** A close keeps the box away for this long, on every page and in every tab. */
export const CATALOGUE_CTA_CLOSED_DAYS = 30

/** The box shows after the visitor scrolls this share of the window height. */
export const CATALOGUE_CTA_SCROLL_SHARE = 0.6

/** Id of the catalogue form section on the pricing page (`src/blocks/CatalogueForm`). */
export const CATALOGUE_ANCHOR = 'catalogue'

export const pricingPath = (locale: Locale): string => `/${locale}/${PRICING_SLUGS[locale]}`

export const catalogueCtaHref = (locale: Locale): string =>
  `${pricingPath(locale)}#${CATALOGUE_ANCHOR}`

/**
 * Pages without the box: the pricing page (it has the catalogue form), the admin and the
 * preview routes. The site has no separate page after a form is sent: the forms show
 * their success text in place.
 */
export const isCatalogueCtaExcluded = (pathname: string, locale: Locale): boolean => {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (path === pricingPath(locale)) return true
  return /^\/(admin|next)(\/|$)/.test(path)
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

const DAY_MS = 24 * 60 * 60 * 1000

/** True while a close is newer than `CATALOGUE_CTA_CLOSED_DAYS`. Errors count as closed. */
export const isCatalogueCtaClosed = (storage: StorageLike | null, now: number): boolean => {
  if (!storage) return true
  try {
    const value = storage.getItem(CATALOGUE_CTA_STORAGE_KEY)
    if (value === null) return false
    const closedAt = Number(value)
    if (!Number.isFinite(closedAt)) return false
    return now - closedAt < CATALOGUE_CTA_CLOSED_DAYS * DAY_MS
  } catch {
    // Blocked storage: never show a box that the visitor cannot close for good.
    return true
  }
}

export const closeCatalogueCta = (storage: StorageLike | null, now: number): void => {
  try {
    storage?.setItem(CATALOGUE_CTA_STORAGE_KEY, String(now))
  } catch {
    // Blocked storage: the box stays closed until the next page load.
  }
}

/** `window.localStorage`, or null when the browser blocks it. */
export const browserStorage = (): Storage | null => {
  try {
    return window.localStorage
  } catch {
    return null
  }
}
