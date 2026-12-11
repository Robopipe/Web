import { expect, test, type Page } from '@playwright/test'

/**
 * Issue #69, Filip 11. 12. 2026 (Vibe Annotations):
 * 1. The content of every section has the width of the standard container (as the header).
 * 2. The sheet metal page hero shows the app screenshot with the MP-40 plate, per language.
 * 3. The menu card says "Strojírenství" / "Mechanical engineering".
 *    14:45: the menu card and the Obory section show a crop of the app screenshot with the part
 *    (no UI text), the first section of the sheet metal page shows the app screen Run with the
 *    part instead of the drawing.
 * 4. The dark section of the home page has the "book a demo" button again, no catalogue button.
 */

/** Content width of the header container: its client width without the side padding. */
const containerWidth = (page: Page) =>
  page
    .locator('header .container-site')
    .first()
    .evaluate((el) => {
      const style = getComputedStyle(el)
      return el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    })

const width = (page: Page, selector: string) =>
  page
    .locator(selector)
    .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().width)))

const PAGES = [
  '/cs/kamerova-kontrola-plechovych-dilu',
  '/en/camera-quality-control-sheet-metal-parts',
  '/cs/kamerova-kontrola-potravinarstvi',
  '/cs/detekce-vad-na-vyrobni-lince',
  '/en/defect-detection',
  '/cs/robopipe-vision',
  '/cs/cenik',
  '/cs/case-studies/crocodille-kvalita-na-lince',
]

test.describe('1. sections at the container width', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  for (const path of PAGES) {
    test(path, async ({ page }) => {
      expect((await page.goto(path))?.status()).toBe(200)
      const full = Math.round(await containerWidth(page))
      // Rich text of a content block, the FAQ list and the case study sections.
      const blocks = [
        ...(await width(page, 'main section.container-site > .prose')),
        ...(await width(page, 'main section.container-site > div:has(> details)')),
        ...(await width(page, 'main article .container-site > section')),
      ]
      for (const value of blocks) expect(Math.abs(value - full)).toBeLessThanOrEqual(1)
      // Text-only content sections: no narrower column inside.
      await expect(
        page.locator('section[data-block="text-media"] [class*="max-w-"]:not(.prose)'),
      ).toHaveCount(0)
    })
  }
})

test.describe('2. sheet metal hero', () => {
  for (const [path, locale] of [
    ['/cs/kamerova-kontrola-plechovych-dilu', 'cs'],
    ['/en/camera-quality-control-sheet-metal-parts', 'en'],
  ] as const) {
    test(`${locale}: app screenshot of the language in the app window, with alt text`, async ({
      page,
    }) => {
      await page.goto(path)
      const image = page.locator('main section').first().locator('[data-frame="window"] img')
      await expect(image).toHaveCount(1)
      const src = decodeURIComponent((await image.getAttribute('src')) ?? '')
      expect(src).toContain(`industry-sheet-metal-app-${locale}`)
      expect(((await image.getAttribute('alt')) ?? '').length).toBeGreaterThan(20)
      // First section: app screen Run with the part (language), no drawing, no part photo.
      const first = page.locator('main section[data-block="text-media"]').first().locator('img')
      await expect(first).toHaveCount(1)
      const firstSrc = decodeURIComponent((await first.getAttribute('src')) ?? '')
      expect(firstSrc).toContain(`industry-sheet-metal-run-${locale}`)
      const sources = await page
        .locator('main img')
        .evaluateAll((els) => els.map((el) => decodeURIComponent(el.getAttribute('src') ?? '')))
      expect(sources.filter((src) => /industry-sheet-metal-(part|illustration)/.test(src))).toEqual(
        [],
      )
    })
  }
})

test.describe('3. menu card of the sheet metal industry', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  for (const [locale, label, old] of [
    ['cs', 'Strojírenství', 'Strojírenství a plech'],
    ['en', 'Mechanical engineering', 'Engineering & sheet metal'],
  ] as const) {
    test(`${locale}: label "${label}" and the app image of the part`, async ({ page }) => {
      await page.goto(`/${locale}`)
      const nav = page.locator('header nav').first()
      const button = nav.getByRole('button', { name: locale === 'cs' ? 'Řešení' : 'Solutions' })
      const panel = page.locator(`#${await button.getAttribute('aria-controls')}`)
      await button.click()
      const card = panel.getByRole('link', { name: label, exact: true })
      await expect(card).toBeVisible()
      await expect(panel.getByRole('link', { name: old })).toHaveCount(0)
      const src = decodeURIComponent((await card.locator('img').getAttribute('src')) ?? '')
      expect(src).toContain('industry-sheet-metal-app-part')
      // The same label on the home card and the Obory section.
      await page.goto(`/${locale}`)
      await expect(page.getByText(old, { exact: true })).toHaveCount(0)
      await page.goto(locale === 'cs' ? '/cs/obory' : '/en/industries')
      await expect(page.locator('main').getByText(label, { exact: true }).first()).toBeVisible()
      // The Obory section shows the same app image.
      const sectionImage = page.locator('main section#metal img')
      await expect(sectionImage).toHaveCount(1)
      const sectionSrc = decodeURIComponent((await sectionImage.getAttribute('src')) ?? '')
      expect(sectionSrc).toContain('industry-sheet-metal-app-part')
    })
  }
})

test.describe('4. home: dark section with the demo button', () => {
  for (const [locale, label, href] of [
    ['cs', 'Domluvit demo', '/cs/kontakt'],
    ['en', 'Book a demo', '/en/contact'],
  ] as const) {
    test(`${locale}: "${label}" and no catalogue button`, async ({ page }) => {
      await page.goto(`/${locale}`)
      const banner = page.locator('section[data-block="cta-banner"]')
      await expect(banner.getByRole('link')).toHaveCount(1)
      await expect(banner.getByRole('link', { name: label })).toHaveAttribute('href', href)
    })
  }
})
