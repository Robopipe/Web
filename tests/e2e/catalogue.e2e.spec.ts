import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test'

import { cleanupTestUser, seedTestUser, testUser } from '../helpers/seedUser'

/**
 * Issue #69: two inspection variants on the home page, the catalogue form on the pricing page
 * and in the footer. Pricing round 1 (10. 12.) removed the variant comparison from the pricing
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
    variants: ['Robopipe Vision', 'Kontrola v taktu linky'],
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
      features: [
        'Robopipe Vision: 0,15 Kč za kontrolu',
        'Robopipe Vision: 25 000 kontrol měsíčně v ceně, další 0,15 Kč',
      ],
      // PlanComparison shows any dash value as "–", like the other empty cells.
      row: [
        '–',
        '0,15 Kč za kontrolu',
        '25 000 kontrol měsíčně v ceně, další 0,15 Kč',
        'Individuálně',
      ],
    },
    cta: {
      heading: 'Pomůžeme vám vybrat vhodný tarif',
      demo: 'Domluvit demo',
      demoHref: '/cs/kontakt',
    },
    catalogue: { button: 'Stáhnout katalog', text: 'Parametry a ceník v jednom PDF.' },
  },
  en: {
    pricing: '/en/pricing',
    home: '/en',
    variants: ['Robopipe Vision', 'Line-Speed Inspection'],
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
      features: [
        'Robopipe Vision: €0.006 per inspection',
        'Robopipe Vision: 25,000 inspections per month included, then €0.006 each',
      ],
      row: [
        '–',
        '€0.006 per inspection',
        '25,000 inspections per month included, then €0.006 each',
        'Custom',
      ],
    },
    cta: { heading: 'Help choosing the right plan', demo: 'Book a demo', demoHref: '/en/contact' },
    catalogue: {
      button: 'Download the catalogue',
      text: 'Parameters and the price list in one PDF.',
    },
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

  test(`pricing round 1 (${locale}): no variants, Robopipe Vision in the cards and the comparison`, async ({
    page,
  }) => {
    await page.goto(p.pricing)
    await expect(page.locator('#variants')).toHaveCount(0)
    await expect(page.getByTestId('tier-photo-price')).toHaveCount(0)
    await expect(page.getByText(p.oldName)).toHaveCount(0)

    // One item per Standard and Pro card. "Robopipe Vision" is the link, the rest is text.
    for (const text of p.vision.features) {
      const item = page.locator('li', { hasText: text })
      await expect(item).toHaveCount(1)
      const link = item.getByRole('link', { name: 'Robopipe Vision', exact: true })
      await expect(link).toHaveAttribute('href', p.vision.href)
    }

    const row = page.locator('tr', {
      has: page.getByRole('rowheader', { name: 'Robopipe Vision' }),
    })
    await expect(row).toHaveCount(1)
    await expect(row.getByRole('link', { name: 'Robopipe Vision' })).toHaveAttribute(
      'href',
      p.vision.href,
    )
    await expect(row.locator('td')).toHaveText(p.vision.row.map((value) => value))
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

  test(`pricing round 1 (${locale}): the dark section books a demo and opens the catalogue`, async ({
    page,
  }) => {
    await page.goto(p.pricing)
    const section = page.locator('section', {
      has: page.getByRole('heading', { name: p.cta.heading }),
    })
    const links = section.getByRole('link')
    await expect(links).toHaveText([p.cta.demo, p.catalogue.button])
    await expect(links.nth(0)).toHaveAttribute('href', p.cta.demoHref)
    await expect(links.nth(1)).toHaveAttribute('href', '#catalogue')

    const catalogue = page.locator('#catalogue')
    await expect(catalogue).toContainText(p.catalogue.text)
    const box = catalogue.locator(':scope > div')
    // Tailwind preflight sets a solid border style with zero width, so test the width.
    await expect(box).toHaveCSS('border-top-width', '0px')
    await links.nth(1).click()
    await expect(page).toHaveURL(/#catalogue$/)
    await expect(catalogue).toBeInViewport()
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
