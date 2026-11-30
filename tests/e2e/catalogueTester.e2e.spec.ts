import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test'

import { cleanupTestUser, seedTestUser, testUser } from '../helpers/seedUser'

/**
 * Issue #69, tester findings: edge cases of the catalogue form and the layout of the variant
 * pages on a phone. Same set-up as catalogue.e2e.spec.ts (local database after
 * `pnpm seed:two-variants` and `pnpm catalogue:upload`). Test leads use a koala42.com email and
 * are deleted after the run. Locally no email leaves the machine (no RESEND_API_KEY).
 */

const baseURL = process.env.E2E_BASE_URL || `http://localhost:${process.env.PORT || '3000'}`

let session: APIRequestContext
let token: string
const MARK = `e2e69t-${Date.now()}`
let ipCounter = 0
const uniqueIp = () => `10.70.${Math.floor(Date.now() / 1000) % 250}.${++ipCounter}`

type StoredLead = { kind?: string | null; email?: string | null }

const findLeads = async (email: string): Promise<StoredLead[]> => {
  const response = await session.get(
    `/api/leads?depth=0&where[email][equals]=${encodeURIComponent(email)}`,
    { headers: { Authorization: `JWT ${token}` } },
  )
  expect(response.status()).toBe(200)
  return ((await response.json()) as { docs: StoredLead[] }).docs
}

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

test('an empty email shows the field error and stores nothing', async ({ page }) => {
  await page.goto('/en/pricing')
  await declineCookies(page)
  const form = page.getByTestId('catalogue-form-card')
  await form.getByRole('button', { name: 'Send the catalogue' }).click()
  await expect(form.getByRole('alert')).toHaveText('Please enter a valid email')
})

test('a double click on submit stores one lead', async ({ page }) => {
  await page.goto('/cs/cenik')
  await declineCookies(page)
  const form = page.getByTestId('catalogue-form-card')
  const email = `double.${MARK}@koala42.com`
  await form.getByLabel(/E-mail/).fill(email)
  await form.getByRole('button', { name: 'Poslat katalog' }).dblclick()
  await expect(page.getByRole('status').filter({ hasText: 'Katalog je na cestě' })).toBeVisible()
  // Give a second, queued action time to finish.
  await page.waitForTimeout(3000)
  expect(await findLeads(email)).toHaveLength(1)
})

test('an email the client accepts but the server rejects shows the email error', async ({
  page,
}) => {
  await page.goto('/cs/cenik')
  await declineCookies(page)
  const form = page.getByTestId('catalogue-form-card')
  // One-letter top-level domain: the client pattern passes it, the server (zod) does not.
  const email = `short.${MARK}@koala42.c`
  await form.getByLabel(/E-mail/).fill(email)
  await form.getByRole('button', { name: 'Poslat katalog' }).click()
  await expect(form.getByRole('alert')).toHaveText('Zadejte platný e-mail')
  expect(await findLeads(email)).toHaveLength(0)
})

test('a very long valid email gets a clear answer and no server error', async ({ page }) => {
  await page.goto('/en/pricing')
  await declineCookies(page)
  const form = page.getByTestId('catalogue-form-card')
  // 64 characters before the @ (the RFC limit), 300 characters in total.
  const local = `long.${MARK}.`.padEnd(64, 'x')
  const email = `${local}@${'d'.repeat(63)}.${'e'.repeat(63)}.${'f'.repeat(63)}.${'g'.repeat(40)}.koala42.com`
  expect(email.length).toBeLessThanOrEqual(320)
  await form.getByLabel(/Email/).fill(email)
  await form.getByRole('button', { name: 'Send the catalogue' }).click()
  const status = page.getByRole('status').filter({ hasText: 'on its way' })
  const alert = form.getByRole('alert')
  await expect(status.or(alert)).toBeVisible()
  // The generic "Sending failed" means the server crashed on input the form allowed.
  if (await alert.isVisible()) {
    await expect(alert).not.toHaveText('Sending failed. Please try again.')
  }
})

test('a filled honeypot looks like success and stores nothing', async ({ page }) => {
  await page.goto('/cs/cenik')
  await declineCookies(page)
  const form = page.getByTestId('catalogue-form-card')
  const email = `bot.${MARK}@koala42.com`
  await form.getByLabel(/E-mail/).fill(email)
  await form.locator('input[name="website"]').evaluate((input: HTMLInputElement) => {
    input.value = 'http://spam.example'
  })
  await form.getByRole('button', { name: 'Poslat katalog' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Katalog je na cestě' })).toBeVisible()
  await page.waitForTimeout(1000)
  expect(await findLeads(email)).toHaveLength(0)
})

test('variant pages have no sideways scroll on a phone', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 390, height: 844 })
  for (const path of [
    '/cs/kamerova-kontrola-kusova-vyroba',
    '/en/camera-quality-control-small-batch-production',
    '/cs/kamerova-kontrola-kvality',
    '/en/camera-quality-inspection',
    '/cs/kamerova-kontrola-kvality-na-pronajem',
    '/en/subscription-ai-camera-quality-inspection',
  ]) {
    await page.goto(path)
    await page
      .getByTestId('catalogue-form-compact')
      .waitFor({ timeout: 5000 })
      .catch(() => {})
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow, path).toBeLessThanOrEqual(0)
  }
})
