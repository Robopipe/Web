import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test'

import { cleanupTestUser, seedTestUser, testUser } from '../helpers/seedUser'

/**
 * Issue #69: two inspection variants on the pricing and home pages, the catalogue form on the
 * pricing page and in the footer. Needs a local database after `pnpm seed:two-variants` and
 * `pnpm catalogue:upload` (a PDF per language), and a server at E2E_BASE_URL. Test leads use a
 * koala42.com email (testLead) and are deleted after the run.
 */

const baseURL = process.env.E2E_BASE_URL || `http://localhost:${process.env.PORT || '3000'}`

const PAGES = {
  cs: {
    pricing: '/cs/cenik',
    home: '/cs',
    variants: ['Kontrola z jedné fotky', 'Kontrola v taktu linky'],
    rule: 'Jeden kus za 5 sekund nebo pomaleji? Stačí jedna fotka.',
    twoPaths: 'Dvě cesty ke kontrole kvality',
    links: ['/cs/kamerova-kontrola-kusova-vyroba', '/cs/kamerova-kontrola-kvality'],
    nav: [
      'Obory',
      'Případové studie',
      'Kusová výroba',
      'Pásová výroba',
      'Ceník',
      'Blog',
      'Kontakt',
    ],
    photoPrice: ['0,15 Kč za každou fotku od první', 'vyhodnocení za 5 000 Kč měsíčně v ceně'],
  },
  en: {
    pricing: '/en/pricing',
    home: '/en',
    variants: ['One-Photo Inspection', 'Line-Speed Inspection'],
    rule: 'One part every 5 seconds or slower? One photo is enough.',
    twoPaths: 'Two ways to inspect quality',
    links: ['/en/camera-quality-control-small-batch-production', '/en/camera-quality-inspection'],
    nav: [
      'Industries',
      'Case studies',
      'Piece production',
      'Conveyor production',
      'Pricing',
      'Blog',
      'Contact',
    ],
    photoPrice: ['CZK 0.15 per photo from the first one', 'evaluation worth CZK 5,000 per month'],
  },
} as const

let session: APIRequestContext
let token: string
const MARK = `e2e69-${Date.now()}`
let ipCounter = 0
/** Unique per test: the form allows 5 requests per IP and hour. */
const uniqueIp = () => `10.69.${Math.floor(Date.now() / 1000) % 250}.${++ipCounter}`

type StoredLead = {
  kind?: string | null
  locale?: string | null
  sourcePage?: string | null
  catalogueSentAt?: string | null
  newsletterConsent?: { given?: boolean | null; givenAt?: string | null; text?: string | null }
}

const findLeads = async (email: string): Promise<StoredLead[]> => {
  const response = await session.get(
    `/api/leads?depth=0&where[email][equals]=${encodeURIComponent(email)}`,
    { headers: { Authorization: `JWT ${token}` } },
  )
  expect(response.status()).toBe(200)
  return ((await response.json()) as { docs: StoredLead[] }).docs
}

/** Records gtag events. Without measurement IDs the site loads no Google tag. */
// A string, not a function: the transpiler adds helpers that do not exist in the page.
const recordEvents = (page: Page) =>
  page.addInitScript(
    'window.__events = []; window.gtag = function () { window.__events.push(Array.from(arguments)) }',
  )
const events = (page: Page) =>
  page.evaluate(() => (window as unknown as { __events: unknown[][] }).__events)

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

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  await seedTestUser()
  session = await playwrightRequest.newContext({ baseURL })
  const login = await session.post('/api/users/login', {
    data: { email: testUser.email, password: testUser.password },
  })
  expect(login.status()).toBe(200)
  token = ((await login.json()) as { token: string }).token
})

test.afterAll(async () => {
  await session.delete(`/api/leads?where[email][contains]=${MARK}`, {
    headers: { Authorization: `JWT ${token}` },
  })
  await session.delete(`/api/newsletter-subscribers?where[email][contains]=${MARK}`, {
    headers: { Authorization: `JWT ${token}` },
  })
  await session.dispose()
  await cleanupTestUser()
})

test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': uniqueIp() })
})

for (const locale of ['cs', 'en'] as const) {
  const p = PAGES[locale]

  test(`criterion 1 (${locale}): pricing shows the comparison, the rule and the photo prices`, async ({
    page,
  }) => {
    await page.goto(p.pricing)
    const comparison = page.locator('#variants')
    await expect(comparison.getByRole('columnheader', { name: p.variants[0] })).toBeVisible()
    await expect(comparison.getByRole('columnheader', { name: p.variants[1] })).toBeVisible()
    await expect(comparison).toContainText(p.rule)
    const prices = page.getByTestId('tier-photo-price')
    await expect(prices).toHaveCount(2)
    await expect(prices.nth(0)).toContainText(p.photoPrice[0])
    await expect(prices.nth(1)).toContainText(p.photoPrice[1])
    // The comparison is above the tiers.
    const order = await page.evaluate(() => {
      const variants = document.getElementById('variants')!
      const tier = document.querySelector('[data-testid="tier-photo-price"]')!
      return variants.compareDocumentPosition(tier) & Node.DOCUMENT_POSITION_FOLLOWING
    })
    expect(order).toBeTruthy()
  })

  test(`criterion 2 (${locale}): home shows "Two paths" and the cards lead to the right pages`, async ({
    page,
  }) => {
    await page.goto(p.home)
    const block = page.locator('section', {
      has: page.getByRole('heading', { name: p.twoPaths }),
    })
    await expect(block).toBeVisible()
    for (const [i, title] of p.variants.entries()) {
      const card = block.locator('div', { has: page.getByRole('heading', { name: title }) }).last()
      await expect(card.locator('li')).toHaveCount(3)
      await expect(card.getByRole('link')).toHaveAttribute('href', p.links[i])
    }
    for (const href of p.links) {
      expect((await session.get(href)).status()).toBe(200)
    }
  })

  test(`change 30. 11. (${locale}): the menu has both items before pricing, as the cards`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(p.home)
    const nav = page.getByRole('navigation', { name: 'Main' })
    await expect(nav.getByRole('link')).toHaveText([...p.nav])
    for (const [i, href] of p.links.entries()) {
      await expect(nav.getByRole('link', { name: p.nav[2 + i], exact: true })).toHaveAttribute(
        'href',
        href,
      )
    }
  })

  test(`header (${locale}): below 1280 px the mobile menu, from 1280 px one line next to the logo`, async ({
    page,
  }) => {
    const header = page.locator('header')
    const main = page.getByRole('navigation', { name: 'Main' })
    const toggle = header.locator('button[aria-expanded]')

    for (const width of [1024, 1279]) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(p.home)
      await expect(main, `${width}`).toBeHidden()
      await expect(toggle, `${width}`).toBeVisible()
      await toggle.click()
      await expect(page.getByRole('navigation', { name: 'Mobile' }).getByRole('link')).toHaveText([
        ...p.nav,
        /.+/,
        /.+/,
      ])
    }

    for (const width of [1280, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(p.home)
      await expect(main, `${width}`).toBeVisible()
      await expect(toggle, `${width}`).toBeHidden()
      const layout = await header.evaluate((el) => {
        // No named helper here: the tsx loader adds __name(), which the page does not have.
        const range = document.createRange()
        const logo = el.querySelector('a[aria-label]')!.getBoundingClientRect()
        const links = [...el.querySelectorAll('a')]
          .slice(1)
          .filter((a) => a.getBoundingClientRect().width > 0)
          .map((a) => {
            range.selectNodeContents(a)
            const tops = [...range.getClientRects()].map((r) => Math.round(r.top))
            const box = a.getBoundingClientRect()
            return {
              text: a.textContent?.trim(),
              left: box.left,
              right: box.right,
              lines: new Set(tops).size,
            }
          })
        return { logoRight: logo.right, links }
      })
      // 7 menu items, the login link and the CTA
      expect(layout.links, `${width}`).toHaveLength(9)
      expect(layout.links[0].left, `${width}`).toBeGreaterThanOrEqual(layout.logoRight)
      for (const [i, link] of layout.links.entries()) {
        expect(link.lines, `${width} ${link.text}`).toBe(1)
        if (i > 0)
          expect(link.left, `${width} ${link.text}`).toBeGreaterThanOrEqual(
            layout.links[i - 1].right,
          )
      }
    }
  })

  test(`criterion 5 (${locale}): the stable link opens the PDF of the language`, async () => {
    const response = await session.get(`/api/catalogue/${locale}`, { maxRedirects: 0 })
    expect(response.status()).toBe(302)
    expect(response.headers()['location']).toContain(`robopipe-catalogue-${locale}`)
    const pdf = await session.get(`/api/catalogue/${locale}`)
    expect(pdf.status()).toBe(200)
    expect(pdf.headers()['content-type']).toContain('application/pdf')
  })
}

test('criteria 5 and 6: the pricing form stores a catalogue lead without news consent', async ({
  page,
}) => {
  await recordEvents(page)
  await page.goto('/cs/cenik?utm_source=e2e')
  await declineCookies(page)
  const form = page.getByTestId('catalogue-form-card')
  const email = `pricing.${MARK}@koala42.com`
  await form.getByLabel(/E-mail/).fill(email)
  await expect(form.getByLabel('Chci dostávat novinky')).not.toBeChecked()
  await expect(form.getByRole('link', { name: 'zásady ochrany osobních údajů' })).toHaveAttribute(
    'href',
    '/cs/ochrana-osobnich-udaju',
  )
  await form.getByRole('button', { name: 'Poslat katalog' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Katalog je na cestě' })).toBeVisible()

  await expect.poll(async () => (await findLeads(email)).length).toBe(1)
  const [lead] = await findLeads(email)
  expect(lead).toMatchObject({ kind: 'catalogue', locale: 'cs', sourcePage: '/cs/cenik' })
  expect(lead.newsletterConsent?.given).toBe(false)
  expect(lead.newsletterConsent?.givenAt ?? null).toBeNull()
  expect(lead.catalogueSentAt).toBeTruthy()

  const names = (await events(page)).map((args) => args[1])
  expect(names).toContain('catalogue_request')
  expect(names).not.toContain('generate_lead')
})

test('criterion 6: the footer form (en, mobile) stores the time and text of the news consent', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/en')
  await declineCookies(page)
  const form = page.getByTestId('catalogue-form-compact')
  const email = `footer.${MARK}@koala42.com`
  await form.getByLabel(/Email/).fill(email)
  await form.getByLabel('I want to receive news').check()
  await form.getByRole('button', { name: 'Send the catalogue' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'on its way' })).toBeVisible()

  await expect.poll(async () => (await findLeads(email)).length).toBe(1)
  const [lead] = await findLeads(email)
  expect(lead.locale).toBe('en')
  expect(lead.newsletterConsent).toMatchObject({ given: true, text: 'I want to receive news' })
  expect(lead.newsletterConsent?.givenAt).toBeTruthy()
})

test('criterion 7: an invalid email shows an error and stores nothing', async ({ page }) => {
  await page.goto('/cs/cenik')
  await declineCookies(page)
  const form = page.getByTestId('catalogue-form-card')
  await form.getByLabel(/E-mail/).fill(`bad-${MARK}`)
  await form.getByRole('button', { name: 'Poslat katalog' }).click()
  await expect(form.getByRole('alert')).toHaveText('Zadejte platný e-mail')
  expect(await findLeads(`bad-${MARK}`)).toHaveLength(0)
})

test('two forms on the pricing page have their own field ids', async ({ page }) => {
  await page.goto('/cs/cenik')
  // The footer form renders on the client.
  await expect(page.getByTestId('catalogue-form-compact')).toBeVisible()
  const ids = await page
    .locator('form[data-testid^="catalogue-form"] input[name="email"]')
    .evaluateAll((inputs) => inputs.map((input) => input.id))
  expect(ids).toHaveLength(2)
  expect(new Set(ids).size).toBe(2)
})

test('a page with the inquiry form has no footer catalogue form', async ({ page }) => {
  await page.goto('/cs/kontakt')
  await expect(page.locator('#lead-email')).toBeVisible()
  await expect(page.getByTestId('catalogue-form-compact')).toHaveCount(0)
  await expect(page.locator('form button[type="submit"]')).toHaveCount(1)
})

test('criterion 11: pricing and home have no sideways scroll on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const path of ['/cs/cenik', '/cs', '/en/pricing', '/en']) {
    await page.goto(path)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow, path).toBeLessThanOrEqual(0)
  }
})
