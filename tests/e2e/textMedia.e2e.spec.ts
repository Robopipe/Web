import { expect, type Page, test } from '@playwright/test'

/**
 * Robopipe Vision page, round 1 (issue #69): `textMedia` sections at the container width,
 * app screenshots per language, a diagram above the steps, a pricing link, and the page
 * ending with the inquiry form. The footer has no catalogue form (point 18).
 * Points 10 and 11: six steps from howitworks.md, the NOK section, the "Full pricing" link in
 * the text, and the camera screens at steps 3 and 5.
 * Needs the page from upsertVisionPage.ts in the database under test.
 */

const PAGES = {
  cs: {
    path: '/cs/robopipe-vision',
    headings: [
      'Jak to funguje',
      'Co obsluha vidí při NOK',
      'Kdy se hodí',
      'Kdy zvolit kontrolu v jednotce u linky',
      'Cena',
    ],
    pricing: { label: 'Zobrazit ceník', href: '/cs/cenik' },
    fullPricing: 'Celý ceník',
    ending: 'Domluvte si demo',
  },
  en: {
    path: '/en/robopipe-vision',
    headings: [
      'How it works',
      'What the operator sees on NOK',
      'When it fits',
      'When to choose inspection in the unit at the line',
      'Pricing',
    ],
    pricing: { label: 'View pricing', href: '/en/pricing' },
    fullPricing: 'Full pricing',
    ending: 'Book a demo',
  },
} as const

const SHOTS = [
  '02-new-project-details',
  '05-camera-settings-zone',
  '01-capture-live',
  '04-product-reference-checklist',
  '05-run-nok-missing-part',
  '09-check-detail-wrong-place',
]

/** File names in the `src` of the images inside `scope` (next/image encodes the URL). */
const imageSources = async (page: Page, selector: string): Promise<string[]> => {
  const images = page.locator(selector)
  const sources: string[] = []
  for (let i = 0; i < (await images.count()); i++) {
    sources.push(decodeURIComponent((await images.nth(i).getAttribute('src')) ?? ''))
  }
  return sources
}

for (const [locale, spec] of Object.entries(PAGES)) {
  const other = locale === 'cs' ? 'en' : 'cs'

  test(`${locale}: sections at the container width with readable text`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(spec.path)
    const sections = page.locator('section[data-block="text-media"]')
    await expect(sections).toHaveCount(5)
    await expect(sections.locator('h2')).toHaveText([...spec.headings])

    const heroWidth = await page
      .locator('main .container-site')
      .first()
      .evaluate((el) => el.clientWidth)
    for (let i = 0; i < 5; i++) {
      const container = sections.nth(i).locator('.container-site').first()
      expect(await container.evaluate((el) => el.clientWidth)).toBe(heroWidth)
    }
    // Text never runs over the whole container: at most max-w-3xl (768 px).
    const prose = sections.locator('.prose')
    for (let i = 0; i < (await prose.count()); i++) {
      expect(
        await prose.nth(i).evaluate((el) => el.getBoundingClientRect().width),
      ).toBeLessThanOrEqual(768)
    }
  })

  test(`${locale}: diagram above the steps, screenshots of the ${locale} app`, async ({ page }) => {
    await page.goto(spec.path)
    const how = page.locator('section[data-block="text-media"]').first()
    const figure = how.locator('figure[data-media="wide"]')
    const steps = how.locator('ol[data-items="steps"] > li')
    // The row version for wide screens, the column version (data-media-version) for phones.
    await expect(figure.locator('img')).toHaveCount(2)
    await expect(figure.locator('img:visible')).toHaveCount(1)
    await expect(steps).toHaveCount(6)
    const figureBottom = (await figure.boundingBox())!.y + (await figure.boundingBox())!.height
    expect((await steps.first().boundingBox())!.y).toBeGreaterThan(figureBottom)
    // Payload stores a replaced file under a numbered name, for example "...-cs-1.svg".
    expect((await imageSources(page, 'figure[data-media="wide"] img:visible'))[0]).toMatch(
      new RegExp(`robopipe-vision-diagram-${locale}(-\\d+)?\\.svg`),
    )

    const stepSources = await imageSources(page, 'ol[data-items="steps"] img')
    expect(stepSources).toHaveLength(6)
    SHOTS.forEach((shot, i) => {
      expect(stepSources[i]).toContain(`${locale}-${shot}`)
      expect(stepSources[i]).not.toContain(`${other}-`)
    })
    const framed = await imageSources(page, '[data-frame="window"] img')
    expect(framed).toHaveLength(1)
    expect(framed[0]).toContain(`${locale}-08-check-history`)
  })

  test(`${locale}: at 390 px the diagram is a column that fits without sideways scrolling`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(spec.path)
    const figure = page.locator('figure[data-media="wide"]')
    const visible = figure.locator('img:visible')
    await expect(visible).toHaveCount(1)
    expect((await imageSources(page, 'figure[data-media="wide"] img:visible'))[0]).toMatch(
      new RegExp(`robopipe-vision-diagram-mobile-${locale}(-\\d+)?\\.svg`),
    )
    expect(await figure.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
    const box = (await visible.boundingBox())!
    // A column: taller than wide, at the full content width.
    expect(box.height).toBeGreaterThan(box.width)
    expect(box.x + box.width).toBeLessThanOrEqual(390)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  })

  test(`${locale}: pricing link and the page ending with the inquiry form`, async ({ page }) => {
    await page.goto(spec.path)
    const pricing = page.locator('section[data-block="text-media"]').nth(4)
    await expect(pricing.getByRole('link', { name: spec.pricing.label })).toHaveAttribute(
      'href',
      spec.pricing.href,
    )
    await expect(
      pricing.locator('.prose').getByRole('link', { name: spec.fullPricing }),
    ).toHaveAttribute('href', spec.pricing.href)

    const contact = page.locator('section#contact')
    await expect(contact.getByRole('heading', { level: 2, name: spec.ending })).toBeVisible()
    // The dark call-to-action banner is gone: the light form section meets the dark footer.
    await expect(page.locator('main section.bg-surface-dark')).toHaveCount(0)
    await expect(page.locator('main section').last()).toHaveAttribute('id', 'contact')

    // No catalogue form in the footer (point 18).
    await expect(page.locator('footer form')).toHaveCount(0)
  })

  test(`${locale}: no sideways scroll on a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(spec.path)
    await page.locator('footer').waitFor()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
}
