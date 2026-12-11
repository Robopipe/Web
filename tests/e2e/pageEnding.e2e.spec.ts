import { expect, type APIRequestContext, type Page, test } from '@playwright/test'

/**
 * Issue #69, round 2 points 12 and 18 (Filip 10. 12.):
 *
 * - Every page except home and contact ends with a white section with the inquiry form, and the
 *   dark footer follows at once. The legal pages too (point 18). No dark call to action in the
 *   content, and never two inquiry forms on one page.
 * - Point 18 removed the catalogue strip from the footer (point 11 added it). The pricing page
 *   keeps its large catalogue form under the tier comparison.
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
  '/cs/ochrana-osobnich-udaju',
  '/en/privacy-policy',
  // Industry pages (seed:industry-pages, Filip 10. 12.).
  '/cs/kamerova-kontrola-potravinarstvi',
  '/en/camera-quality-control-food-industry',
  '/cs/kamerova-kontrola-plechovych-dilu',
  '/en/camera-quality-control-sheet-metal-parts',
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

test.describe('page ending (points 12 and 18)', () => {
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

  test('home keeps its dark call to action, contact its sidebar', async ({ page }) => {
    await page.goto('/cs')
    await expect(page.locator('main [data-block="cta-banner"]')).toHaveCount(1)
    await expect(page.locator('main #lead-name')).toHaveCount(0)

    await page.goto('/cs/kontakt')
    await expect(page.locator('main #lead-name')).toHaveCount(1)
    await expect(page.locator('section#contact a[href^="mailto:"]')).not.toHaveCount(0)
  })
})

test.describe('footer without the catalogue (point 18)', () => {
  for (const path of [
    '/cs',
    '/cs/pocitani-kusu-kamerou',
    '/cs/kontakt',
    '/cs/cenik',
    '/en/blog',
    '/cs/ochrana-osobnich-udaju',
  ]) {
    test(`${path}: no catalogue form or link in the footer`, async ({ page }) => {
      await page.goto(path)
      const footer = page.locator('footer')
      await expect(footer).toBeVisible()
      await expect(footer.locator('form')).toHaveCount(0)
      await expect(footer.getByText(/Stáhnout katalog|Download the catalogue/)).toHaveCount(0)
      await expect(footer.locator('a[href*="#catalogue"]')).toHaveCount(0)
    })
  }

  test('the pricing page keeps the catalogue form after the tier comparison', async ({ page }) => {
    await page.goto('/cs/cenik')
    await expect(page.getByTestId('catalogue-form-card')).toBeVisible()
    await expect(page.locator('form[data-testid^="catalogue-form-"]')).toHaveCount(1)
  })
})
