import { expect, test, type Page } from '@playwright/test'

/**
 * Issue #69 (Filip, 10. 12. 2026 19:10): a page for each industry, cs and en, and
 * "Strojírenství a plech" instead of "Logistika" on the home page and the Obory page.
 * Needs the data of `pnpm seed:industry-pages`. Read only: the tests send no form.
 */

const PAGES = [
  {
    name: { cs: 'Potravinářství', en: 'Food processing' },
    cs: '/cs/kamerova-kontrola-potravinarstvi',
    en: '/en/camera-quality-control-food-industry',
    h1: {
      cs: 'Kontrola každého kusu v tempu potravinářské linky',
      en: 'Inspect every item at full food-line speed',
    },
  },
  {
    name: { cs: 'Farmacie a zdravotnictví', en: 'Pharma & healthcare' },
    cs: '/cs/kamerova-kontrola-farmacie-zdravotnictvi',
    en: '/en/camera-quality-control-pharma-healthcare',
    h1: {
      cs: 'Kontrola plnění, uzávěrů a etiket kus po kusu',
      en: 'Piece-by-piece fill, closure, and label inspection',
    },
  },
  {
    name: { cs: 'Retail a e-commerce', en: 'Retail & e-commerce' },
    cs: '/cs/strojove-videni-retail-ecommerce',
    en: '/en/machine-vision-retail-ecommerce',
    h1: {
      cs: 'Automatické štítkování katalogu, kontrola expedice a regálů',
      en: 'Automated catalogue tagging, dispatch checks, and shelf monitoring',
    },
  },
  {
    name: { cs: 'Strojírenství a plech', en: 'Engineering & sheet metal' },
    cs: '/cs/kamerova-kontrola-plechovych-dilu',
    en: '/en/camera-quality-control-sheet-metal-parts',
    h1: {
      cs: 'Kamerová kontrola plechových dílů pro linky i malé série',
      en: 'Camera quality control for sheet metal parts on lines and small batches',
    },
  },
] as const
const LOCALES = ['cs', 'en'] as const

/**
 * Pages of the texts that exist on robopipe.io (pages 16 to 18, checked 10. 12. 2026), but not
 * in the seed and the test database. The tests skip them when the server returns 404.
 */
const PRODUCTION_ONLY = new Set([
  '/cs/kamerova-kontrola-svaru-obalu',
  '/cs/kamerova-kontrola-do-mokreho-provozu',
  '/cs/pocitani-kapsli-kamerou',
  '/en/camera-package-seal-inspection',
  '/en/ip67-washdown-camera-quality-inspection',
  '/en/camera-capsule-and-tablet-counting',
])

const internalLinks = (page: Page) =>
  page
    .locator('main a[href^="/"]')
    .evaluateAll((links) => [...new Set(links.map((a) => a.getAttribute('href') ?? ''))])

for (const entry of PAGES) {
  for (const locale of LOCALES) {
    const path = entry[locale]

    test(`${path}: hero, one inquiry form, links that work`, async ({ page, request }) => {
      const response = await page.goto(path)
      expect(response?.status()).toBe(200)
      await expect(page.locator('main h1')).toHaveText(entry.h1[locale])
      // The first section has the industry illustration beside the text.
      await expect(page.locator('main [data-block="text-media"] img').first()).toBeVisible()
      await expect(page.locator('main #lead-name')).toHaveCount(1)
      await expect(page.locator('main [data-block="cta-banner"]')).toHaveCount(0)
      await expect(page.locator('main')).not.toContainText(/google|gemini/i)
      // The page in the other language through the hreflang link.
      const otherLocale = locale === 'cs' ? 'en' : 'cs'
      await expect(
        page.locator(`link[rel="alternate"][hreflang="${otherLocale}"]`),
      ).toHaveAttribute('href', new RegExp(`${entry[otherLocale]}$`))

      for (const href of await internalLinks(page)) {
        const target = href.split('#')[0]
        if (!target) continue
        const status = (await request.get(target, { maxRedirects: 0 })).status()
        if (status === 404 && PRODUCTION_ONLY.has(target)) continue
        expect(status, `${path} → ${target}`).toBe(200)
      }
    })
  }
}

test.describe('Strojírenství a plech instead of Logistika', () => {
  for (const locale of LOCALES) {
    test(`${locale}: home cards lead to the industry pages`, async ({ page }) => {
      await page.goto(`/${locale}`)
      for (const entry of PAGES) {
        const card = page.locator('main a', { hasText: entry.name[locale] }).filter({
          has: page.locator('img'),
        })
        await expect(card).toHaveCount(1)
        await expect(card).toHaveAttribute('href', entry[locale])
      }
      const cards = page.locator('main a').filter({ has: page.locator('img') })
      await expect(cards.filter({ hasText: /Logisti/ })).toHaveCount(0)
    })

    test(`${locale}: Obory sections link to the industry pages`, async ({ page }) => {
      await page.goto(locale === 'cs' ? '/cs/obory' : '/en/industries')
      // The industry sections, then the inquiry form of the page ending.
      const sections = page.locator('main section[id]')
      expect(await sections.evaluateAll((all) => all.map((s) => s.id))).toEqual([
        'food',
        'pharma',
        'retail',
        'metal',
        'contact',
      ])
      const label = locale === 'cs' ? 'Více o oboru' : 'See industry'
      const links = page.locator('main section[id]').getByRole('link', { name: label })
      expect(await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')))).toEqual(
        PAGES.map((entry) => entry[locale]),
      )
      // The "Odvětví" field of the inquiry form keeps its Logistika option (lead data).
      for (const id of ['food', 'pharma', 'retail', 'metal']) {
        await expect(page.locator(`main section#${id}`)).not.toContainText(/Logisti/)
      }
      expect(await page.title()).not.toMatch(/logisti/i)
    })
  }
})
