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
 * 5. 14:46: section headings everywhere as on the home page: centred in a narrower column. The
 *    content under them keeps the container width. A heading beside a picture or a form stays
 *    in its column.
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
        page.locator(
          'section[data-block="text-media"] [class*="max-w-"]:not(.prose):not([data-section-heading])',
        ),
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

test.describe('5. section headings centred and narrower, content at the container width', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  // Page, and the least number of section headings on it.
  const HEADING_PAGES: [string, number][] = [
    ['/cs', 4],
    ['/cs/kamerova-kontrola-plechovych-dilu', 3],
    ['/cs/detekce-vad-na-vyrobni-lince', 4],
    ['/cs/robopipe-vision', 4],
    ['/cs/cenik', 3],
    ['/cs/case-studies/crocodille-kvalita-na-lince', 4],
    ['/cs/ochrana-osobnich-udaju', 3],
    ['/en/defect-detection', 4],
    ['/en/pricing', 3],
  ]

  for (const [path, least] of HEADING_PAGES) {
    test(path, async ({ page }) => {
      expect((await page.goto(path))?.status()).toBe(200)
      const full = await containerWidth(page)
      const headerBox = await page.locator('header .container-site').first().boundingBox()
      const centre = headerBox!.x + headerBox!.width / 2

      const headings = await page
        .locator('main [data-section-heading] > h2, main .section-headings > h2')
        .evaluateAll((els) =>
          els.map((el) => {
            const box = el.getBoundingClientRect()
            return {
              text: el.textContent ?? '',
              align: getComputedStyle(el).textAlign,
              width: box.width,
              centre: box.left + box.width / 2,
            }
          }),
        )
      expect(headings.length).toBeGreaterThanOrEqual(least)
      for (const heading of headings) {
        expect(heading.align, heading.text).toBe('center')
        // max-w-2xl: 42rem, narrower than the container.
        expect(heading.width, heading.text).toBeLessThanOrEqual(672.5)
        expect(heading.width, heading.text).toBeLessThan(full - 100)
        expect(Math.abs(heading.centre - centre), heading.text).toBeLessThanOrEqual(1)
      }

      // The content under the headings keeps the container width: rich text, FAQ list,
      // card grids and the case study sections.
      const content = [
        ...(await width(page, 'main section.container-site > .prose')),
        ...(await width(page, 'main section.container-site > div:has(> details)')),
        ...(await width(page, 'main [data-section-heading] + .grid')),
        ...(await width(page, 'main [data-section-heading] ~ div > .prose')),
        ...(await width(page, 'main section[data-block="text-media"] .container-site > .grid')),
        ...(await width(page, 'main article .container-site > section')),
      ]
      expect(content.length).toBeGreaterThan(0)
      for (const value of content) expect(Math.abs(value - full)).toBeLessThanOrEqual(1)

      // Every other h2 of the main content is a card title or a heading beside a picture or a
      // form (text-media, industry section, catalogue form, page ending): the agreed exceptions.
      const loose = await page
        .locator('main h2:not([data-section-heading] > h2):not(.section-headings > h2)')
        .evaluateAll((els) =>
          els
            .filter(
              (el) =>
                !el.closest(
                  '.grid, li, #contact, #catalogue, [data-block="cta-banner"], [data-testid="blog-newsletter"]',
                ),
            )
            .map((el) => el.textContent),
        )
      expect(loose).toEqual([])
    })
  }

  test('a heading beside a picture stays in its column (exception)', async ({ page }) => {
    await page.goto('/cs/detekce-vad-na-vyrobni-lince')
    const heading = page.locator('section[data-block="text-media"] .grid h2').first()
    await expect(heading).toHaveText('Jaké vady kamera najde')
    expect(await heading.evaluate((el) => getComputedStyle(el).textAlign)).not.toBe('center')
  })
})

/**
 * 6. 15:37: the title block of a case study (logo, industry, h1, excerpt, results) is centred in
 *    the narrower column of the section headings, as on the case study list and the home page.
 */
test.describe('6. case study title centred and narrower', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  const STUDIES = [
    '/cs/case-studies/crocodille-kvalita-na-lince',
    '/cs/case-studies/wolfberry-pocitani-kapsli',
    '/cs/case-studies/ai-tagovani-produktu',
    '/cs/case-studies/mg-servis-kontrola-baleni',
    '/en/case-studies/crocodille-line-quality',
    '/en/case-studies/mg-servis-packaging-checks',
  ]

  for (const path of STUDIES) {
    test(path, async ({ page }) => {
      expect((await page.goto(path))?.status()).toBe(200)
      const headerBox = await page.locator('header .container-site').first().boundingBox()
      const centre = headerBox!.x + headerBox!.width / 2
      const title = page.locator('main [data-case-study-header]')
      const box = (await title.boundingBox())!
      expect(box.width).toBeLessThanOrEqual(672.5)
      expect(Math.abs(box.x + box.width / 2 - centre)).toBeLessThanOrEqual(1)
      const h1 = title.locator('h1')
      await expect(h1).toBeVisible()
      expect(await h1.evaluate((el) => getComputedStyle(el).textAlign)).toBe('center')
    })
  }

  test('the case study list has the same title column', async ({ page }) => {
    await page.goto('/cs/case-studies')
    const box = (await page.locator('main h1').boundingBox())!
    const headerBox = (await page.locator('header .container-site').first().boundingBox())!
    expect(box.width).toBeLessThanOrEqual(672.5)
    expect(
      Math.abs(box.x + box.width / 2 - (headerBox.x + headerBox.width / 2)),
    ).toBeLessThanOrEqual(1)
  })
})

/**
 * 7. 15:37: "Podle úlohy" lost "Kontrola etiket". A test deleted and created the page again,
 *    the header link kept no page and the header hid it. All five tasks, cs and en, desktop
 *    and phone.
 */
test.describe('7. all five tasks in the Solutions menu', () => {
  const TASKS = {
    cs: [
      'Detekce vad',
      'Počítání kusů',
      'Kontrola etiket',
      'Kompletnost balení',
      'Automatické označování snímků',
    ],
    en: [
      'Defect detection',
      'Part counting',
      'Label inspection',
      'Packaging completeness',
      'Auto annotation',
    ],
  }
  const TITLE = { cs: 'Podle úlohy', en: 'By task' }
  const BUTTON = { cs: 'Řešení', en: 'Solutions' }

  for (const locale of ['cs', 'en'] as const) {
    test(`${locale}: desktop`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto(`/${locale}`)
      const nav = page.locator('header nav').first()
      await nav.getByRole('button', { name: BUTTON[locale] }).click()
      // The mega menu of #109 puts the task list first and the industry cards last, so find
      // the list by its group title (aria-labelledby), not by its position.
      const group = nav.getByRole('list', { name: TITLE[locale] })
      await expect(group.getByRole('link')).toHaveText(TASKS[locale])
    })

    test(`${locale}: phone`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(`/${locale}`)
      await page.getByRole('button', { name: 'Menu', exact: true }).click()
      const panel = page.locator('#mobile-menu')
      await panel.getByRole('button', { name: BUTTON[locale] }).click()
      for (const task of TASKS[locale]) {
        await expect(panel.getByRole('link', { name: task, exact: true })).toBeVisible()
      }
    })
  }
})
