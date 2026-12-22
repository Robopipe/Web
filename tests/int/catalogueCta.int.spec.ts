import { describe, expect, it } from 'vitest'

import cs from '@/i18n/messages/cs.json'
import en from '@/i18n/messages/en.json'
import {
  CATALOGUE_CTA_CLOSED_DAYS,
  CATALOGUE_CTA_STORAGE_KEY,
  catalogueCtaHref,
  closeCatalogueCta,
  isCatalogueCtaClosed,
  isCatalogueCtaExcluded,
} from '@/lib/catalogueCta'

const DAY = 24 * 60 * 60 * 1000

const memoryStorage = () => {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  }
}

describe('catalogue floating box (#89)', () => {
  it('links to the catalogue form on the pricing page', () => {
    expect(catalogueCtaHref('cs')).toBe('/cs/cenik#catalogue')
    expect(catalogueCtaHref('en')).toBe('/en/pricing#catalogue')
  })

  it('is excluded on the pricing page, the admin and the preview', () => {
    expect(isCatalogueCtaExcluded('/cs/cenik', 'cs')).toBe(true)
    expect(isCatalogueCtaExcluded('/cs/cenik/', 'cs')).toBe(true)
    expect(isCatalogueCtaExcluded('/en/pricing', 'en')).toBe(true)
    expect(isCatalogueCtaExcluded('/admin/collections/pages', 'cs')).toBe(true)
    expect(isCatalogueCtaExcluded('/next/preview', 'en')).toBe(true)
  })

  it('shows on other public pages', () => {
    for (const path of [
      '/cs',
      '/cs/blog',
      '/cs/robopipe-vision',
      '/cs/case-studies/x',
      '/cs/cenik-x',
    ]) {
      expect(isCatalogueCtaExcluded(path, 'cs')).toBe(false)
    }
    // The other language's pricing slug is a normal page path in this locale.
    expect(isCatalogueCtaExcluded('/en/cenik', 'en')).toBe(false)
    expect(isCatalogueCtaExcluded('/en', 'en')).toBe(false)
  })

  it('remembers a close for the set number of days', () => {
    const storage = memoryStorage()
    const now = Date.UTC(2026, 11, 22)
    expect(isCatalogueCtaClosed(storage, now)).toBe(false)
    closeCatalogueCta(storage, now)
    expect(storage.getItem(CATALOGUE_CTA_STORAGE_KEY)).toBe(String(now))
    expect(isCatalogueCtaClosed(storage, now + DAY)).toBe(true)
    expect(isCatalogueCtaClosed(storage, now + CATALOGUE_CTA_CLOSED_DAYS * DAY)).toBe(false)
  })

  it('treats blocked storage as closed and never throws', () => {
    const throwing = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    expect(isCatalogueCtaClosed(null, 0)).toBe(true)
    expect(isCatalogueCtaClosed(throwing, 0)).toBe(true)
    expect(() => closeCatalogueCta(throwing, 0)).not.toThrow()
  })

  it('ignores a broken stored value', () => {
    const storage = memoryStorage()
    storage.setItem(CATALOGUE_CTA_STORAGE_KEY, 'yes')
    expect(isCatalogueCtaClosed(storage, Date.now())).toBe(false)
  })

  it('has the same texts in both languages', () => {
    expect(Object.keys(cs.catalogueCta).sort()).toEqual(Object.keys(en.catalogueCta).sort())
    expect(cs.catalogueCta.button).toBe('Stáhnout katalog')
    for (const value of [...Object.values(cs.catalogueCta), ...Object.values(en.catalogueCta)]) {
      expect(value.trim().length).toBeGreaterThan(0)
    }
  })
})
