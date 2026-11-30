import fs from 'node:fs'

import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test'

import { cleanupTestUser, seedTestUser, testUser } from '../helpers/seedUser'

/**
 * Issue #69, tester round 2: recipient limit (S2), email edge cases (D1), newsletter field
 * above the send button (D2). Local only: needs the server log for the email count
 * (E2E_SERVER_LOG, default /tmp/robopipe-web-69.log). Test leads use a koala42.com email and
 * are deleted after the run.
 */

const baseURL = process.env.E2E_BASE_URL || `http://localhost:${process.env.PORT || '3000'}`
const serverLog = process.env.E2E_SERVER_LOG || '/tmp/robopipe-web-69.log'
const shots = process.env.E2E_SHOTS_DIR || '/tmp/t69shots'

let session: APIRequestContext
let token: string
const MARK = `e2e69r2-${Date.now()}`
let ipCounter = 0
const uniqueIp = () => `10.71.${Math.floor(Date.now() / 1000) % 250}.${++ipCounter}`

const findLeads = async (where: string) => {
  const response = await session.get(`/api/leads?depth=0&limit=100&${where}`, {
    headers: { Authorization: `JWT ${token}` },
  })
  expect(response.status()).toBe(200)
  return ((await response.json()) as { docs: { email: string; kind: string }[] }).docs
}

// Emails "sent" to an address: without RESEND_API_KEY Payload logs each attempt.
const mailsTo = (email: string) =>
  fs
    .readFileSync(serverLog, 'utf8')
    .split('\n')
    .filter((line) => line.includes(`To: '${email}'`)).length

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

/** Sends the pricing page card form from a new IP and returns the visible message. */
const sendCatalogue = async (page: Page, email: string) => {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': uniqueIp() })
  await page.goto('/en/pricing')
  await declineCookies(page)
  const form = page.getByTestId('catalogue-form-card')
  await form.getByLabel(/Email/).fill(email)
  await form.getByRole('button', { name: 'Send the catalogue' }).click()
  const message = page
    .getByRole('status')
    .filter({ hasText: 'on its way' })
    .or(form.getByRole('alert'))
  await expect(message.first()).toBeVisible()
  return (await message.first().innerText()).trim()
}

test.beforeAll(async () => {
  fs.mkdirSync(shots, { recursive: true })
  await seedTestUser()
  session = await playwrightRequest.newContext({ baseURL })
  const login = await session.post('/api/users/login', {
    data: { email: testUser.email, password: testUser.password },
  })
  expect(login.status()).toBe(200)
  token = ((await login.json()) as { token: string }).token
})

test.afterAll(async () => {
  for (const kind of ['contains', 'like']) {
    await session.delete(`/api/leads?where[email][${kind}]=${MARK.toLowerCase()}`, {
      headers: { Authorization: `JWT ${token}` },
    })
  }
  await session.delete(`/api/newsletter-subscribers?where[email][contains]=${MARK}`, {
    headers: { Authorization: `JWT ${token}` },
  })
  await session.dispose()
  await cleanupTestUser()
})

test('S2: one recipient gets 3 catalogues an hour from changing IPs, the 4th stores and sends nothing', async ({
  page,
}) => {
  test.skip(!fs.existsSync(serverLog), `No server log at ${serverLog}: set E2E_SERVER_LOG.`)
  test.setTimeout(120_000)
  const email = `s2.${MARK}@koala42.com`
  for (let i = 0; i < 3; i++) expect(await sendCatalogue(page, email)).toContain('on its way')
  await expect.poll(async () => (await findLeads(`where[email][equals]=${email}`)).length).toBe(3)
  const mailsBefore = mailsTo(email)
  expect(mailsBefore).toBe(3)

  const variants = {
    upper: email.toUpperCase(),
    mixed: `S2.${MARK}@Koala42.Com`,
    spaces: `  ${email}  `,
  }
  for (const [name, variant] of Object.entries(variants)) {
    const text = await sendCatalogue(page, variant)
    console.log(`S2 ${name}: ${text}`)
    expect(text, name).toContain('Too many attempts')
  }
  await page.waitForTimeout(1500)
  expect(await findLeads(`where[email][contains]=s2.${MARK.toLowerCase()}`)).toHaveLength(3)
  expect(mailsTo(email)).toBe(mailsBefore)
})

test('S2 report: what passes the recipient limit (plus tag, dots)', async ({ page }) => {
  test.setTimeout(180_000)
  const base = `s2b.${MARK}@koala42.com`
  for (let i = 0; i < 3; i++) await sendCatalogue(page, base)
  const results: Record<string, string> = {}
  const variants = {
    plusTag: `s2b.${MARK}+x@koala42.com`,
    noDots: `s2b${MARK}@koala42.com`,
    extraDot: `s2.b.${MARK}@koala42.com`,
  }
  for (const [name, variant] of Object.entries(variants)) {
    results[name] = await sendCatalogue(page, variant)
  }
  console.log('S2 bypass', JSON.stringify(results))
})

test('S2: the recipient limit does not touch the inquiry form', async ({ page }) => {
  const email = `s2.${MARK}@koala42.com`
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': uniqueIp() })
  await page.goto('/cs/kontakt')
  await declineCookies(page)
  await page.locator('#lead-name').fill('TEST E2E 69 round 2')
  await page.locator('#lead-email').fill(email)
  await page.locator('#lead-message').fill('Test of the inquiry form after the catalogue limit.')
  await page.locator('form button[type="submit"]').click()
  await expect(page.getByRole('status')).toBeVisible()
  const leads = await findLeads(`where[email][equals]=${email}`)
  expect(leads.filter((lead) => lead.kind === 'inquiry')).toHaveLength(1)
})

const edgeEmails = {
  oneLetterTld: 'jan@firma.c',
  long318: `${MARK}${'a'.repeat(64 - MARK.length)}@${'b'.repeat(250)}.cz`,
  long320ok: `${'a'.repeat(60)}.${MARK}@${'b'.repeat(60)}.${'c'.repeat(60)}.koala42.com`,
  diacriticsLocal: 'jiří@firma.cz',
  diacriticsDomain: `${MARK}@firmá.cz`,
  innerSpace: 'jan @firma.cz',
  noAt: 'jan.firma.cz',
}

for (const locale of ['cs', 'en'] as const) {
  test(`D1 ${locale}: edge emails give the email error, never the general one`, async ({
    page,
  }) => {
    test.setTimeout(120_000)
    const path = locale === 'cs' ? '/cs/cenik' : '/en/pricing'
    const invalid = locale === 'cs' ? 'Zadejte platný e-mail' : 'Please enter a valid email'
    const general = locale === 'cs' ? /nezdařilo/ : /went wrong|failed|try again/i
    const results: Record<string, string> = {}
    for (const [name, value] of Object.entries(edgeEmails)) {
      await page.setExtraHTTPHeaders({ 'x-forwarded-for': uniqueIp() })
      await page.goto(path)
      await declineCookies(page)
      const form = page.getByTestId('catalogue-form-card')
      await form.locator('input[name="email"]').fill(value)
      await form.locator('button[type="submit"]').click()
      const message = page
        .getByRole('status')
        .filter({ hasText: /na cestě|on its way/ })
        .or(form.getByRole('alert'))
      await expect(message.first()).toBeVisible()
      results[name] = (await message.first().innerText()).trim()
      expect(results[name], name).not.toMatch(general)
      if (['oneLetterTld', 'diacriticsLocal', 'innerSpace', 'noAt'].includes(name))
        expect(results[name], name).toBe(invalid)
    }
    console.log(`D1 ${locale}`, JSON.stringify(results))
  })
}

for (const width of [1280, 390]) {
  for (const locale of ['cs', 'en'] as const) {
    test(`D2 ${locale} ${width}: the newsletter field is above the send button in every form`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(locale === 'cs' ? '/cs/cenik' : '/en/pricing')
      await declineCookies(page)
      for (const variant of ['card', 'compact']) {
        const form = page.getByTestId(`catalogue-form-${variant}`)
        await form.scrollIntoViewIfNeeded()
        const box = async (selector: string) => (await form.locator(selector).boundingBox())!
        const email = await box('input[name="email"]')
        const news = await box('input[name="newsletter"]')
        const button = await box('button[type="submit"]')
        console.log(
          `D2 ${locale} ${width} ${variant}: email y=${Math.round(email.y)} news y=${Math.round(news.y)} button y=${Math.round(button.y)} w=${Math.round(button.width)} formW=${Math.round((await form.boundingBox())!.width)}`,
        )
        expect(news.y + news.height).toBeLessThanOrEqual(button.y)
        expect(email.y + email.height).toBeLessThanOrEqual(news.y)
        await form.screenshot({ path: `${shots}/d2-${locale}-${width}-${variant}.png` })
      }
    })
  }
}
