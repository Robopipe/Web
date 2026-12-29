import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
  type Locator,
  type Page,
} from '@playwright/test'

import { cleanupTestUser, seedTestUser, testUser } from '../helpers/seedUser'

/**
 * Issue #69: two inspection variants on the home page, the catalogue form on the pricing page.
 * Point 18 (10. 12.) removed the catalogue form from the footer. Pricing round 1 (10. 12.) removed the variant comparison from the pricing
 * page. Round 2 moved the catalogue form after the tier comparison and replaced three pricing
 * FAQs. Needs a local database after `pnpm seed:two-variants` and
 * `pnpm catalogue:upload` (a PDF per language), and a server at E2E_BASE_URL. Test leads use a
 * koala42.com email (testLead) and are deleted after the run.
 */

const baseURL = process.env.E2E_BASE_URL || `http://localhost:${process.env.PORT || '3000'}`

const PAGES = {
  cs: {
    pricing: '/cs/cenik',
    home: '/cs',
    oldName: 'Kontrola z jedné fotky',
    comparison: 'Porovnání tarifů',
    installation: 'V tarifu Pro kameru namontujeme a převezmeme servis',
    faqs: [
      'Kam jdou snímky z kontroly?',
      'Kolik stojí Robopipe Vision?',
      'Kdy Robopipe Vision nestačí?',
    ],
    oldFaqs: ['Kolik stojí vyhodnocení fotky?', 'Jak přejít na druhou variantu kontroly?'],
    twoPaths: 'Dvě cesty ke kontrole kvality',
    links: ['/cs/kamerova-kontrola-kusova-vyroba', '/cs/kamerova-kontrola-kvality'],
    vision: {
      href: '/cs/robopipe-vision',
      // Issue #86: an add-on block under the comparison, as in the catalogue PDF.
      addon: 'Doplněk Robopipe Vision',
      note: 'Slouží k automatické anotaci snímků a ke kontrole bez trénování.',
      inspection: [
        'Kontrola v jednotce u linky',
        'Na vlastním HW',
        'Neomezeně',
        'Neomezeně',
        'Neomezeně',
      ],
      // PlanComparison shows any dash value as "–", like the other empty cells.
      row: [
        '–',
        '0,15 Kč za kontrolu',
        // The seed has "další 0,15 Kč", production "další za 0,15 Kč".
        /^25 000 kontrol měsíčně v ceně, další (za )?0,15 Kč$/,
        'Individuálně',
      ],
    },
    cta: { heading: 'Pomůžeme vám vybrat vhodný tarif' },
    catalogue: { text: 'Parametry a ceník v jednom PDF.' },
  },
  en: {
    pricing: '/en/pricing',
    home: '/en',
    oldName: 'One-Photo Inspection',
    comparison: 'Compare plans',
    installation: 'On-site installation and support included with Pro',
    faqs: [
      'Where do inspection images go?',
      'How much does Robopipe Vision cost?',
      'When is Robopipe Vision not enough?',
    ],
    oldFaqs: [
      'How much does photo evaluation cost?',
      'How do we switch to the other inspection variant?',
    ],
    twoPaths: 'Two ways to inspect quality',
    links: ['/en/camera-quality-control-small-batch-production', '/en/camera-quality-inspection'],
    vision: {
      href: '/en/robopipe-vision',
      addon: 'Robopipe Vision add-on',
      note: 'Used for automatic annotation and inspection without training.',
      inspection: [
        'Inspection in the unit at the line',
        'On your hardware',
        'Unlimited',
        'Unlimited',
        'Unlimited',
      ],
      row: [
        '–',
        '€0.006 per inspection',
        '25,000 inspections per month included, then €0.006 each',
        'Custom',
      ],
    },
    cta: { heading: 'Help choosing the right plan' },
    catalogue: { text: 'Parameters and the price list in one PDF.' },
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

/**
 * Text of each cell. Since #109 (round 2) a dash or a tick is an icon with an aria-label
 * ("–", "✓") and no text, so take the label of the icon when the cell has no text.
 */
const cellTexts = (cells: Locator) =>
  cells.evaluateAll((els) =>
    els.map(
      (el) =>
        el.textContent?.trim() ||
        el.querySelector('[role="img"]')?.getAttribute('aria-label') ||
        '',
    ),
  )
const visionRow = (row: readonly (string | RegExp)[]) =>
  row.map((v) => (v instanceof RegExp ? expect.stringMatching(v) : v))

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

  test(`pricing (${locale}): no variants, Robopipe Vision as an add-on block (#86)`, async ({
    page,
  }) => {
    await page.goto(p.pricing)
    await expect(page.locator('#variants')).toHaveCount(0)
    await expect(page.getByTestId('tier-photo-price')).toHaveCount(0)
    await expect(page.getByText(p.oldName)).toHaveCount(0)

    // No Robopipe Vision item in the tier cards.
    await expect(page.locator('main li', { hasText: /^Robopipe Vision/ })).toHaveCount(0)

    // Main table: the inspection row first, no Vision row.
    const table = page.locator('main table').first()
    await expect(table.getByRole('rowheader', { name: 'Robopipe Vision' })).toHaveCount(0)
    const first = table.locator('tbody tr:has(td)').first()
    await expect(first.locator('th, td')).toHaveText([...p.vision.inspection])

    // Add-on block under the table: heading, link, note and the prices of each tier.
    const addon = page.getByTestId('plan-addon')
    await expect(addon).toHaveCount(1)
    await expect(addon.getByRole('heading', { name: p.vision.addon })).toBeVisible()
    await expect(addon.getByText(p.vision.note).first()).toBeVisible()
    const row = addon.locator('tr', {
      has: page.getByRole('rowheader', { name: /Robopipe Vision/ }),
    })
    await expect(row.getByRole('link', { name: 'Robopipe Vision' })).toHaveAttribute(
      'href',
      p.vision.href,
    )
    await expect.poll(() => cellTexts(row.locator('td'))).toEqual(visionRow(p.vision.row))
    const tableBox = await table.boundingBox()
    const addonBox = await addon.boundingBox()
    expect(addonBox!.y).toBeGreaterThan(tableBox!.y + tableBox!.height)

    // Phone: the add-on is a list of tier and price, without a sideways scroll.
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(addon.locator('table')).toBeHidden()
    await expect.poll(() => cellTexts(addon.locator('dd'))).toEqual(visionRow(p.vision.row))
    const box = await addon.boundingBox()
    expect(box!.x + box!.width).toBeLessThanOrEqual(390)
    await expect(addon.getByRole('link', { name: 'Robopipe Vision' }).last()).toBeVisible()
  })

  test(`pricing round 2 (${locale}): catalogue form after the tier comparison, new FAQs`, async ({
    page,
  }) => {
    await page.goto(p.pricing)
    // Document order of the section headings: comparison, catalogue form, installation.
    // Locators, not page.evaluate: the transpiler adds helpers that do not exist in the page.
    const headings = (await page.locator('main h2').allTextContents()).map((text) => text.trim())
    const form = (await page.locator('#catalogue h2').textContent())?.trim() ?? ''
    const order = [p.comparison, form, p.installation].map((text) => headings.indexOf(text))
    expect(order.every((index) => index >= 0)).toBe(true)
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(order[1]).toBe(order[0] + 1)
    expect(order[2]).toBe(order[1] + 1)

    for (const question of p.faqs) {
      await expect(page.getByText(question, { exact: true })).toHaveCount(1)
    }
    for (const question of p.oldFaqs) {
      await expect(page.getByText(question, { exact: true })).toHaveCount(0)
    }
    await expect(page.getByText(/33 000|33,000|5 000 Kč|€200/)).toHaveCount(0)
  })

  test(`pricing (${locale}): the page ends with the inquiry form, not a dark section`, async ({
    page,
  }) => {
    // Round 2 point 12: the heading of the former dark section stands beside the inquiry form.
    await page.goto(p.pricing)
    const section = page.locator('section#contact')
    await expect(section.getByRole('heading', { name: p.cta.heading })).toBeVisible()
    await expect(section.locator('#lead-name')).toHaveCount(1)
    await expect(page.locator('main [data-block="cta-banner"]')).toHaveCount(0)

    const catalogue = page.locator('#catalogue')
    await expect(catalogue).toContainText(p.catalogue.text)
    const box = catalogue.locator(':scope > div')
    // Tailwind preflight sets a solid border style with zero width, so test the width.
    await expect(box).toHaveCSS('border-top-width', '0px')
  })

  test(`10. 12. (${locale}): home has no "Two paths" section and no link to it`, async ({
    page,
  }) => {
    // Filip removed the section from the home page. Its block had no anchor, so no link can
    // lead to it. The test checks the heading and every in-page link of the home page.
    await page.goto(p.home)
    await expect(page.getByRole('heading', { name: p.twoPaths })).toHaveCount(0)
    // Links to a section of this page: "#id" or the home path with "#id".
    const anchors = await page.locator('a[href*="#"]').evaluateAll((els) =>
      els
        .map((el) => new URL((el as HTMLAnchorElement).href))
        .filter((url) => url.pathname === location.pathname && url.hash.length > 1)
        .map((url) => decodeURIComponent(url.hash.slice(1))),
    )
    for (const id of anchors) {
      expect(await page.locator(`[id="${id}"]`).count(), `#${id}`).toBeGreaterThan(0)
    }
  })

  test(`change 30. 11. (${locale}): the footer links both pages, as the cards`, async ({
    page,
  }) => {
    // Issue #70 (round 2) took the production types out of the menu. The footer "Řešení"
    // column keeps them. headerMenu.e2e.spec.ts tests the header.
    await page.goto(p.home)
    const footerHrefs = await page
      .locator('footer a')
      .evaluateAll((els) => els.map((el) => el.getAttribute('href')))
    for (const href of p.links) expect(footerHrefs).toContain(href)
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

test('criterion 6: the form (en, mobile) stores the time and text of the news consent', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/en/pricing')
  await declineCookies(page)
  const form = page.getByTestId('catalogue-form-card')
  const email = `mobile.${MARK}@koala42.com`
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

test('the pricing page has one catalogue form: the large one, no footer form', async ({ page }) => {
  await page.goto('/cs/cenik')
  await expect(page.getByTestId('catalogue-form-card')).toBeVisible()
  await expect(page.locator('footer form')).toHaveCount(0)
})

test('other pages have no catalogue form (#69 point 18)', async ({ page }) => {
  for (const path of ['/cs', '/cs/kontakt', '/en/blog']) {
    await page.goto(path)
    await expect(page.locator('form[data-testid^="catalogue-form-"]'), path).toHaveCount(0)
  }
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
