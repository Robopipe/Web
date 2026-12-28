import { expect, test, type Page } from '@playwright/test'

/**
 * Floating catalogue box (issue #89). Needs a server with a copy of production (pricing page
 * with the catalogue form, measurement IDs set), for example the image of
 * scripts/release/check.sh --keep --smoke: E2E_BASE_URL=http://localhost:3999.
 */

const box = (page: Page) => page.getByTestId('catalogue-cta')

const rejectCookies = async (page: Page, label: RegExp) => {
  const reject = page.getByRole('button', { name: label })
  if (await reject.isVisible()) await reject.click()
}

const scrollDown = async (page: Page) => {
  await page.mouse.wheel(0, 1400)
  await page.waitForTimeout(300)
}

const dataLayerEvents = (page: Page) =>
  page.evaluate(() =>
    (window.dataLayer ?? [])
      .map((entry) => Array.from(entry as ArrayLike<unknown>))
      .filter((args) => args[0] === 'event')
      .map((args) => String(args[1])),
  )

for (const width of [375, 1440]) {
  test.describe(`catalogue box at ${width} px`, () => {
    test.use({ viewport: { width, height: width === 375 ? 740 : 900 } })

    test('waits for the cookie choice and for a scroll, then links to the form', async ({
      page,
    }) => {
      await page.goto('/cs')
      await expect(page.getByRole('region', { name: /Cookies/ })).toBeVisible()
      await scrollDown(page)
      await expect(box(page)).toHaveCount(0)

      await rejectCookies(page, /^Odmítnout$/)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.waitForTimeout(300)
      await expect(box(page)).toHaveCount(0)

      await scrollDown(page)
      await expect(box(page)).toBeVisible()
      const link = box(page).getByRole('link', { name: 'Stáhnout katalog' })
      await expect(link).toHaveAttribute('href', '/cs/cenik#catalogue')
      await expect(box(page).getByRole('button', { name: 'Zavřít nabídku katalogu' })).toBeVisible()

      // The footer reserves the space of the box at its end, in its own colour (issue #106):
      // the footer content ends above the box and nothing white follows the footer.
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await page.waitForTimeout(300)
      const space = await page.getByTestId('footer-reserved-space').boundingBox()
      const cta = await box(page).boundingBox()
      expect(space && cta && space.y <= cta.y + 1).toBe(true)
      expect(space && space.height > 0).toBe(true)
      const gapBelowFooter = await page.evaluate(
        () =>
          document.documentElement.scrollHeight -
          (document.querySelector('footer')!.getBoundingClientRect().bottom + window.scrollY),
      )
      expect(Math.abs(gapBelowFooter)).toBeLessThanOrEqual(1)

      await link.click()
      await page.waitForURL('**/cs/cenik#catalogue')
      expect(await dataLayerEvents(page)).toContain('catalogue_cta_click')
      await expect(page.locator('#catalogue')).toBeInViewport()
      await scrollDown(page)
      await expect(box(page)).toHaveCount(0)
    })

    test('a close is remembered', async ({ page }) => {
      await page.goto('/en')
      await rejectCookies(page, /^Reject$/)
      await scrollDown(page)
      await expect(box(page)).toBeVisible()
      await expect(box(page).getByRole('link', { name: 'Get the catalogue' })).toHaveAttribute(
        'href',
        '/en/pricing#catalogue',
      )

      // Keyboard: focus the close button and press Enter.
      await box(page).getByRole('button', { name: 'Close the catalogue offer' }).focus()
      await page.keyboard.press('Enter')
      await expect(box(page)).toHaveCount(0)
      expect(await dataLayerEvents(page)).toContain('catalogue_cta_close')
      expect(await page.evaluate(() => localStorage.getItem('rp_catalogue_cta_closed'))).toMatch(
        /^\d+$/,
      )

      await page.goto('/en/blog')
      await scrollDown(page)
      await expect(box(page)).toHaveCount(0)
    })
  })
}

test('no box on the pricing page', async ({ page }) => {
  for (const path of ['/cs/cenik', '/en/pricing']) {
    await page.goto(path)
    await rejectCookies(page, /^(Odmítnout|Reject)$/)
    await scrollDown(page)
    await expect(box(page)).toHaveCount(0)
  }
})

test('no layout shift and no motion with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/cs/obory')
  await rejectCookies(page, /^Odmítnout$/)
  await page.evaluate(() => {
    const w = window as unknown as { __shift: number }
    w.__shift = 0
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        w.__shift += (entry as unknown as { value: number }).value
      }
    }).observe({ type: 'layout-shift', buffered: false })
  })
  await scrollDown(page)
  await expect(box(page)).toBeVisible()
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => (window as unknown as { __shift: number }).__shift)).toBe(0)
  const property = await box(page).evaluate((el) => getComputedStyle(el).transitionProperty)
  expect(property).toBe('none')
})
