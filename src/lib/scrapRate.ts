import type { Locale } from '@/i18n/routing'

/**
 * Scrap rate calculator (issue #84). The formulas match the blog post
 * "Zmetkovitost: výpočet, vzorec, PPM":
 *
 *   scrap rate (%) = scrap / all produced pieces × 100
 *   PPM            = scrap / all produced pieces × 1 000 000
 *   yield (%)      = 100 − scrap rate
 *   annual cost    = pieces per year × scrap / all produced pieces × cost per scrap piece
 *
 * Everything runs in the browser. Nothing is sent anywhere.
 */

/** Why a field has no usable value. `null` means the value is fine (or the field is empty). */
export type FieldError =
  'notNumber' | 'negative' | 'notWhole' | 'producedZero' | 'scrapAboveProduced'

export type ParsedField = { value: number | null; error: FieldError | null }

export type ScrapRateInputs = {
  produced: string
  scrap: string
  costPerScrap: string
  annualPieces: string
}

export type ScrapRateResult = {
  errors: Record<keyof ScrapRateInputs, FieldError | null>
  /** Scrap rate, yield and PPM. Null while a required field is empty or wrong. */
  rate: { scrapShare: number; ppm: number; yieldShare: number } | null
  /** Annual cost of scrap. Null while an optional field is empty or wrong, or without a rate. */
  annualCost: number | null
}

const GROUPS = /[\s  ']/g
const MINUS = /^[-−]/

/**
 * Reads a number the way people type it in this language. Spaces between digit groups are
 * always allowed. Czech uses a decimal comma (a decimal point also works). English uses a
 * decimal point and a comma between digit groups.
 */
export function parseNumber(raw: string, locale: Locale, whole: boolean): ParsedField {
  let text = raw.trim().replace(GROUPS, '')
  if (!text) return { value: null, error: null }
  if (MINUS.test(text)) {
    const rest = parseNumber(text.slice(1), locale, whole)
    const notNumber = rest.error === 'notNumber' || (rest.value === null && !rest.error)
    return { value: null, error: notNumber ? 'notNumber' : 'negative' }
  }
  if (locale === 'en') {
    if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)) text = text.replace(/,/g, '')
  } else {
    text = text.replace(',', '.')
  }
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(text)) return { value: null, error: 'notNumber' }
  const value = Number(text)
  if (!Number.isFinite(value)) return { value: null, error: 'notNumber' }
  if (whole && !Number.isInteger(value)) return { value: null, error: 'notWhole' }
  return { value, error: null }
}

export function calculateScrapRate(inputs: ScrapRateInputs, locale: Locale): ScrapRateResult {
  const produced = parseNumber(inputs.produced, locale, true)
  const scrap = parseNumber(inputs.scrap, locale, true)
  const cost = parseNumber(inputs.costPerScrap, locale, false)
  const annual = parseNumber(inputs.annualPieces, locale, true)

  const errors: ScrapRateResult['errors'] = {
    produced: produced.error,
    scrap: scrap.error,
    costPerScrap: cost.error,
    annualPieces: annual.error,
  }
  if (produced.value === 0) errors.produced = 'producedZero'
  if (
    produced.value !== null &&
    scrap.value !== null &&
    produced.value > 0 &&
    scrap.value > produced.value
  ) {
    errors.scrap = 'scrapAboveProduced'
  }

  let rate: ScrapRateResult['rate'] = null
  if (produced.value && scrap.value !== null && !errors.produced && !errors.scrap) {
    const scrapShare = scrap.value / produced.value
    rate = {
      scrapShare,
      ppm: scrapShare * 1_000_000,
      yieldShare: 1 - scrapShare,
    }
  }

  const annualCost =
    rate && cost.value !== null && annual.value !== null && !errors.costPerScrap
      ? annual.value * rate.scrapShare * cost.value
      : null

  return { errors, rate, annualCost }
}

const LOCALE_TAG: Record<Locale, string> = { cs: 'cs-CZ', en: 'en-GB' }

/** The currency of the cost fields: Czech crowns on the Czech site, euros on the English one. */
export const CURRENCY: Record<Locale, 'CZK' | 'EUR'> = { cs: 'CZK', en: 'EUR' }

/** Decimal places for a percentage: small values keep more, so they do not show as 0. */
const percentDigits = (percent: number): number => {
  if (percent === 0 || percent >= 1) return 2
  if (percent >= 0.1) return 3
  return 4
}

/** A share (0.015) as a percentage in the language of the page: "1,5 %" or "1.5%". */
export function formatPercent(share: number, locale: Locale): string {
  return new Intl.NumberFormat(LOCALE_TAG[locale], {
    style: 'percent',
    maximumFractionDigits: percentDigits(share * 100),
  }).format(share)
}

/** PPM as a whole number, below 10 PPM with up to two decimals: "15 000" or "15,000". */
export function formatPpm(ppm: number, locale: Locale): string {
  return new Intl.NumberFormat(LOCALE_TAG[locale], {
    maximumFractionDigits: ppm < 10 ? 2 : 0,
  }).format(ppm)
}

/** An amount of money without decimals: "600 000 Kč" or "€600,000". */
export function formatMoney(amount: number, locale: Locale): string {
  return new Intl.NumberFormat(LOCALE_TAG[locale], {
    style: 'currency',
    currency: CURRENCY[locale],
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(amount)
}
