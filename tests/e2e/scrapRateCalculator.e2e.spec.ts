import { expect, type Locator, type Page, test } from '@playwright/test'

/**
 * Scrap rate calculator block in a post (issue #84), on a desktop and on a phone (390 × 844).
 * Needs a post with the block in both languages. By default the post "Zmetkovitost: výpočet,
 * vzorec, PPM" (posts 21); E2E_CALCULATOR_CS and E2E_CALCULATOR_EN set other paths.
 */

const NBSP = ' '

const SPECS = {
  cs: {
    path: process.env.E2E_CALCULATOR_CS || '/cs/blog/zmetkovitost-vypocet-vzorec-ppm',
    title: 'Kalkulačka zmetkovitosti',
    produced: 'Vyrobené kusy celkem',
    scrap: 'Zmetky',
    toggle: 'Roční náklad na zmetky (nepovinné)',
    cost: 'Náklad na jeden zmetek (Kč)',
    annual: 'Vyrobené kusy za rok',
    empty: 'Vyplňte vyrobené kusy a zmetky.',
    invalid: 'Opravte zadání.',
    costEmpty: 'Vyplňte náklad na zmetek a kusy za rok.',
    scrapAboveProduced: 'Zmetků nemůže být víc než vyrobených kusů.',
    producedZero: 'Vyrobených kusů musí být víc než 0.',
    negative: 'Číslo nesmí být záporné.',
    // 120 of 8 000 pieces, as in the post.
    input: { produced: '8 000', scrap: '120', cost: '25', annual: '2 400 000' },
    result: {
      rate: `1,5${NBSP}%`,
      ppm: `15${NBSP}000`,
      yield: `98,5${NBSP}%`,
      cost: `900${NBSP}000${NBSP}Kč`,
    },
  },
  en: {
    path: process.env.E2E_CALCULATOR_EN || '/en/blog/scrap-rate-calculation-formula-ppm',
    title: 'Scrap rate calculator',
    produced: 'Total pieces produced',
    scrap: 'Scrap pieces',
    toggle: 'Annual cost of scrap (optional)',
    cost: 'Cost per scrap piece (EUR)',
    annual: 'Pieces produced per year',
    empty: 'Enter the pieces produced and the scrap.',
    invalid: 'Correct the input.',
    costEmpty: 'Enter the cost per scrap piece and the pieces per year.',
    scrapAboveProduced: 'Scrap cannot be more than the pieces produced.',
    producedZero: 'Pieces produced must be more than 0.',
    negative: 'The number cannot be negative.',
    input: { produced: '8,000', scrap: '120', cost: '1.5', annual: '2,400,000' },
    result: { rate: '1.5%', ppm: '15,000', yield: '98.5%', cost: '€54,000' },
  },
} as const

const VIEWPORTS = {
  desktop: { width: 1280, height: 900 },
  mobile: { width: 390, height: 844 },
} as const

const declineCookies = async (page: Page) => {
  const button = page.getByRole('button', { name: /Odmítnout|Reject|Jen nezbytné|Only necessary/i })
  if (
    await button
      .first()
      .isVisible()
      .catch(() => false)
  )
    await button.first().click()
}

const results = (calc: Locator) => ({
  rate: calc.getByTestId('scrap-rate'),
  ppm: calc.getByTestId('scrap-ppm'),
  yield: calc.getByTestId('scrap-yield'),
  cost: calc.getByTestId('scrap-annual-cost'),
  status: calc.getByTestId('scrap-status'),
})

for (const [locale, spec] of Object.entries(SPECS)) {
  for (const [device, viewport] of Object.entries(VIEWPORTS)) {
    test.describe(`scrap rate calculator ${locale} ${device}`, () => {
      test.use({ viewport })

      test.beforeEach(async ({ page }) => {
        await page.goto(spec.path)
        await declineCookies(page)
      })

      test('sits in the post body with an empty state', async ({ page }) => {
        const calc = page.locator('[data-scrap-calculator]')
        await expect(calc).toHaveCount(1)
        await expect(
          page.locator('article [data-scrap-calculator], main [data-scrap-calculator]'),
        ).toHaveCount(1)
        await expect(calc.getByRole('heading', { name: spec.title })).toBeVisible()
        const r = results(calc)
        for (const value of [r.rate, r.ppm, r.yield]) await expect(value).toHaveText('–')
        await expect(r.status).toHaveText(spec.empty)
        await expect(r.cost).toHaveCount(0)
        // The placeholder line of the draft is gone.
        await expect(
          page.getByText(/\[\[(kalkulacka-zmetkovitosti|scrap-rate-calculator)\]\]/),
        ).toHaveCount(0)
      })

      test('calculates as the post, by keyboard, and sends nothing', async ({ page }) => {
        const calc = page.locator('[data-scrap-calculator]')
        // The page may send its own measurement pings (consent mode). The calculator must
        // never post to the site, and no request may carry the numbers typed in.
        const origin = new URL(page.url()).origin
        const typed = spec.input.annual.replace(/\D/g, '')
        const requests: string[] = []
        page.on('request', (request) => {
          const sent = `${request.url()} ${request.postData() ?? ''}`.replace(/%20|%2C|[ ,]/gi, '')
          const ownPost = request.method() !== 'GET' && request.url().startsWith(origin)
          if (ownPost || sent.includes(typed)) requests.push(`${request.method()} ${request.url()}`)
        })

        await calc.getByLabel(spec.produced).fill(spec.input.produced)
        await page.keyboard.press('Tab')
        await expect(calc.getByLabel(spec.scrap)).toBeFocused()
        await page.keyboard.type(spec.input.scrap)

        const r = results(calc)
        await expect(r.rate).toHaveText(spec.result.rate)
        await expect(r.ppm).toHaveText(spec.result.ppm)
        await expect(r.yield).toHaveText(spec.result.yield)
        await expect(r.status).toHaveCount(0)

        // The optional part opens from the keyboard.
        await page.keyboard.press('Tab')
        await expect(calc.getByText(spec.toggle)).toBeFocused()
        await page.keyboard.press('Enter')
        await expect(calc.getByLabel(spec.cost)).toBeVisible()
        await page.keyboard.press('Tab')
        await page.keyboard.type(spec.input.cost)
        await expect(r.cost).toHaveText('–')
        await expect(calc.getByTestId('scrap-cost-status')).toHaveText(spec.costEmpty)
        await page.keyboard.press('Tab')
        await expect(calc.getByLabel(spec.annual)).toBeFocused()
        await page.keyboard.type(spec.input.annual)
        await expect(r.cost).toHaveText(spec.result.cost)

        expect(requests).toEqual([])
      })

      test('explains wrong input next to the field', async ({ page }) => {
        const calc = page.locator('[data-scrap-calculator]')
        const produced = calc.getByLabel(spec.produced)
        const scrap = calc.getByLabel(spec.scrap)
        const r = results(calc)

        await produced.fill('100')
        await scrap.fill('101')
        await expect(scrap).toHaveAttribute('aria-invalid', 'true')
        await expect(scrap).toHaveAccessibleDescription(new RegExp(spec.scrapAboveProduced))
        await expect(r.rate).toHaveText('–')
        await expect(r.status).toHaveText(spec.invalid)

        await produced.fill('0')
        await scrap.fill('0')
        await expect(calc.getByText(spec.producedZero)).toBeVisible()
        await expect(produced).toHaveAttribute('aria-invalid', 'true')

        await produced.fill('-5')
        await expect(calc.getByText(spec.negative)).toBeVisible()

        await produced.fill('')
        await scrap.fill('')
        await expect(produced).not.toHaveAttribute('aria-invalid', 'true')
        await expect(r.status).toHaveText(spec.empty)
      })

      test('fits the screen', async ({ page }) => {
        const calc = page.locator('[data-scrap-calculator]')
        await calc.getByText(spec.toggle).click()
        await calc.getByLabel(spec.produced).fill('1 000 000')
        await calc.getByLabel(spec.scrap).fill('1')
        await calc.getByLabel(spec.cost).fill('99999')
        await calc.getByLabel(spec.annual).fill('100000000')
        const box = await calc.boundingBox()
        expect(box).not.toBeNull()
        expect(box!.x).toBeGreaterThanOrEqual(0)
        expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width)
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        )
        expect(overflow).toBeLessThanOrEqual(0)
      })
    })
  }
}
