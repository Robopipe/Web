import { expect, type APIRequestContext, type Page, test } from '@playwright/test'

/**
 * Issue #69, round 2 points 11 and 12 (Filip 10. 12.):
 *
 * - 12: every page except home, contact and the legal pages ends with a white section with the
 *   inquiry form, and the dark footer follows at once. No dark call to action in the content.
 * - 11: the footer starts with the catalogue form in one row (email and button). The pricing
 *   page has the large catalogue form in its content and no footer form.
 *
 * Read only: the tests send no form.
 */

/** Paths of the first published document of a collection, by language. */
const firstPaths = async (
  request: APIRequestContext,
  collection: 'posts' | 'case-studies',
  prefix: string,
): Promise<string[]> => {
  const paths: string[] = []
  for (const locale of ['cs', 'en']) {
    const response = await request.get(
      `/api/${collection}?depth=0&limit=1&locale=${locale}&where[_status][equals]=published`,
    )
    const slug = ((await response.json()) as { docs: { slug?: string }[] }).docs[0]?.slug
    if (slug) paths.push(`/${locale}/${prefix}/${slug}`)
  }
  return paths
}

const ENDING_PAGES = [
  '/cs/pocitani-kusu-kamerou',
  '/en/camera-part-counting',
  '/cs/kontrola-etiket',
  '/cs/kamerova-kontrola-kusova-vyroba',
  '/cs/robopipe-vision',
  '/en/robopipe-vision',
  '/cs/obory',
  '/cs/cenik',
  '/en/pricing',
  '/cs/case-studies',
  '/en/case-studies',
  '/cs/blog',
  '/en/blog',
]

/** The last element of `main`, its id and whether it holds the inquiry form. */
const ending = (page: Page) =>
  page.evaluate(() => {
    const last = document.querySelector('main#main')?.lastElementChild
    return {
      id: last?.id ?? null,
      form: Boolean(last?.querySelector('#lead-name')),
      background: last ? getComputedStyle(last).backgroundColor : null,
    }
  })

const expectFormEnding = async (page: Page, path: string) => {
  await page.goto(path)
  // No dark call to action. A dark content section (pricing: installation) may stay.
  await expect(page.locator('main [data-block="cta-banner"]'), path).toHaveCount(0)
  await expect(page.locator('main #lead-name'), path).toHaveCount(1)
  // White section with the form, then the dark footer.
  expect(await ending(page), path).toEqual({
    id: 'contact',
    form: true,
    background: 'rgb(255, 255, 255)',
  })
  await expect(page.locator('main#main + footer'), path).toHaveCount(1)
}

test.describe('page ending (point 12)', () => {
  for (const path of ENDING_PAGES) {
    test(`${path} ends with the inquiry form`, async ({ page }) => {
      await expectFormEnding(page, path)
    })
  }

  test('a case study and a blog article end with the inquiry form', async ({ page, request }) => {
    const paths = [
      ...(await firstPaths(request, 'case-studies', 'case-studies')),
      ...(await firstPaths(request, 'posts', 'blog')),
    ]
    expect(paths.length).toBeGreaterThan(0)
    for (const path of paths) await expectFormEnding(page, path)
  })

  test('the solution page moves its call to action beside the form', async ({ page }) => {
    await page.goto('/cs/pocitani-kusu-kamerou')
    const contact = page.locator('section#contact')
    await expect(
      contact.getByRole('heading', { level: 2, name: 'Vyzkoušejte počítání kusů' }),
    ).toBeVisible()
  })

  test('home keeps its dark call to action, contact its sidebar, privacy no form', async ({
    page,
  }) => {
    await page.goto('/cs')
    await expect(page.locator('main [data-block="cta-banner"]')).toHaveCount(1)
    await expect(page.locator('main #lead-name')).toHaveCount(0)

    await page.goto('/cs/kontakt')
    await expect(page.locator('main #lead-name')).toHaveCount(1)
    await expect(page.locator('section#contact a[href^="mailto:"]')).not.toHaveCount(0)

    await page.goto('/cs/ochrana-osobnich-udaju')
    await expect(page.locator('main #lead-name')).toHaveCount(0)
    await expect(page.locator('main [data-block="cta-banner"]')).toHaveCount(0)
  })
})

test.describe('footer catalogue form (point 11)', () => {
  for (const path of ['/cs', '/cs/pocitani-kusu-kamerou', '/cs/kontakt', '/en/blog']) {
    test(`${path} starts the footer with the catalogue form`, async ({ page }) => {
      await page.goto(path)
      const strip = page.getByTestId('footer-catalogue')
      await expect(strip).toBeVisible()
      await expect(page.locator('footer').getByTestId('catalogue-form-compact')).toBeVisible()
    })
  }

  test('the pricing page shows only the large catalogue form', async ({ page }) => {
    await page.goto('/cs/cenik')
    await expect(page.getByTestId('catalogue-form-card')).toBeVisible()
    await expect(page.getByTestId('footer-catalogue')).toHaveCount(0)
    await expect(page.getByTestId('catalogue-form-compact')).toHaveCount(0)
  })

  for (const width of [1280, 390]) {
    test(`${width} px: email and button in one row from 640 px, newsletter under them`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/cs')
      const form = page.getByTestId('catalogue-form-compact')
      await form.scrollIntoViewIfNeeded()
      const box = async (selector: string) => (await form.locator(selector).boundingBox())!
      const email = await box('input[name="email"]')
      const button = await box('button[type="submit"]')
      const news = await box('input[name="newsletter"]')
      if (width >= 640) {
        expect(Math.abs(email.y - button.y)).toBeLessThanOrEqual(1)
        expect(button.x).toBeGreaterThan(email.x + email.width)
      } else {
        expect(button.y).toBeGreaterThanOrEqual(email.y + email.height)
      }
      expect(news.y).toBeGreaterThanOrEqual(Math.max(email.y + email.height, button.y))
    })
  }
})
