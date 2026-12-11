// @vitest-environment node
import { getPayload, type Payload } from 'payload'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { GET as catalogueRoute } from '@/app/api/catalogue/[locale]/route'
import { GET as exportRoute } from '@/app/api/google-ads/company-leads.csv/route'
import { catalogueEmail } from '@/lib/catalogueEmail'
import { CONSENT_COOKIE, createConsent, serializeConsent } from '@/lib/consent'
import { conversionActions, hashEmail, isGoogleAdsLead, toExportRows } from '@/lib/googleAds'
import { absoluteUrl } from '@/lib/paths'
import { createRateLimiter } from '@/lib/rateLimit'
import type { Lead, Media } from '@/payload-types'
import config from '@/payload.config'

import { setExportLogin } from '../helpers/exportLogin'

/** Issue #69: the catalogue and price list form (criteria 5, 6 and 7) and the stable PDF link. */

const request = vi.hoisted(() => ({
  headers: {} as Record<string, string>,
  cookies: {} as Record<string, string>,
}))
vi.mock('next/headers', () => ({
  headers: async () => new Headers(request.headers),
  cookies: async () => ({
    get: (name: string) => (name in request.cookies ? { value: request.cookies[name] } : undefined),
  }),
}))

const MARK = `int69-${Date.now()}`
const SALES = `sales.${MARK}@koala42.com`
// Smallest PDF that passes the Payload check (header, xref, EOF): one empty page.
const PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\nstartxref\n0\n%%EOF\n',
)

const SETTINGS = {
  cs: {
    emailSubject: 'Katalog a ceník Robopipe',
    emailBody: 'Dobrý den,\n\nkatalog najdete zde: {link}\n\nRobopipe',
    newsletterConsentText: 'Chci dostávat novinky',
  },
  en: {
    emailSubject: 'Robopipe catalogue and price list',
    emailBody: 'Hello,\n\nyour catalogue: {link}',
    newsletterConsentText: 'I want to receive news',
  },
}

describe('catalogueEmail', () => {
  it('puts the link in place of {link} in the text and the HTML', () => {
    const mail = catalogueEmail({
      subject: 'S',
      body: 'Hi <b>you</b>,\nline two\n\nLink: {link}',
      link: 'https://robopipe.io/api/catalogue/cs',
    })
    expect(mail.subject).toBe('S')
    expect(mail.text).toBe('Hi <b>you</b>,\nline two\n\nLink: https://robopipe.io/api/catalogue/cs')
    expect(mail.html).toBe(
      '<p>Hi &lt;b&gt;you&lt;/b&gt;,<br>line two</p>\n<p>Link: <a href="https://robopipe.io/api/catalogue/cs">https://robopipe.io/api/catalogue/cs</a></p>',
    )
  })

  it('adds the link at the end when the body has no {link}', () => {
    const mail = catalogueEmail({ subject: 'S', body: 'Thanks.\n', link: 'https://x.test/a' })
    expect(mail.text).toBe('Thanks.\n\nhttps://x.test/a')
    expect(mail.html).toContain('<p><a href="https://x.test/a">https://x.test/a</a></p>')
  })
})

describe('createRateLimiter', () => {
  it('allows max hits per window and key, then blocks until the window passes', () => {
    const limited = createRateLimiter({ windowMs: 1000, max: 2 })
    expect(limited('a', 0)).toBe(false)
    expect(limited('a', 10)).toBe(false)
    expect(limited('a', 20)).toBe(true)
    expect(limited('b', 20)).toBe(false)
    expect(limited('a', 1011)).toBe(false)
  })
})

describe('Google Ads export', () => {
  const consented = {
    email: 'jana@firma.cz',
    name: 'Jana',
    attribution: { consentAnalytics: true, consentMarketing: true, gclid: 'Cj0-test' },
  }
  const lead = { name: 'Firemni poptavka (import)', value: 5000, currency: 'CZK' }
  const closed = { name: 'Uzavreny zakaznik', value: 25000, currency: 'CZK' }
  const catalogue = { name: 'Stazeni katalogu', value: 300, currency: 'CZK' }
  const createdAt = '2026-11-30T10:00:00.000Z'
  const closedAt = '2026-11-30T12:00:00.000Z'
  const leads = [
    // A catalogue lead with a close tick still gives no closed row.
    { ...consented, id: 1, createdAt, kind: 'catalogue' as const, closedCustomer: true, closedAt },
    { ...consented, id: 2, createdAt, kind: 'inquiry' as const, closedCustomer: true, closedAt },
    { ...consented, id: 3, createdAt, kind: null },
    { ...consented, id: 4, createdAt, kind: 'catalogue' as const, email: 'jana@gmail.com' },
    {
      ...consented,
      id: 5,
      createdAt,
      kind: 'catalogue' as const,
      attribution: { consentAnalytics: true, consentMarketing: false },
    },
  ]
  const summary = (rows: ReturnType<typeof toExportRows>) =>
    rows.map((row) => [row['Order ID'], row['Conversion Name'], row['Conversion Value']])

  it('the rule is the same for a catalogue request and an inquiry', () => {
    expect(isGoogleAdsLead({ ...consented, kind: 'catalogue' })).toBe(true)
    expect(isGoogleAdsLead({ ...consented, kind: 'inquiry' })).toBe(true)
    expect(isGoogleAdsLead({ ...consented, kind: null })).toBe(true)
    expect(isGoogleAdsLead({ ...consented, name: null, kind: 'catalogue' })).toBe(true)
    expect(isGoogleAdsLead({ ...consented, email: 'jana@gmail.com', kind: 'catalogue' })).toBe(
      false,
    )
  })

  it('a catalogue request gives one row with the catalogue action and its value', () => {
    expect(summary(toExportRows(leads, { lead, closed, catalogue }))).toEqual([
      ['lead-1', 'Stazeni katalogu', '300'],
      ['lead-2', 'Firemni poptavka (import)', '5000'],
      ['lead-2-closed', 'Uzavreny zakaznik', '25000'],
      ['lead-3', 'Firemni poptavka (import)', '5000'],
    ])
  })

  it('without the catalogue action: no catalogue row, the inquiries do not change', () => {
    expect(summary(toExportRows(leads, { lead, closed, catalogue: null }))).toEqual([
      ['lead-2', 'Firemni poptavka (import)', '5000'],
      ['lead-2-closed', 'Uzavreny zakaznik', '25000'],
      ['lead-3', 'Firemni poptavka (import)', '5000'],
    ])
  })

  it('reads the optional catalogue action, a missing one keeps lead and closed', () => {
    const measurement = {
      leadConversionName: lead.name,
      leadConversionValue: lead.value,
      closedCustomerConversionName: closed.name,
      closedCustomerConversionValue: closed.value,
      conversionCurrency: 'czk',
    }
    expect(
      conversionActions({
        ...measurement,
        catalogueConversionName: ' Stazeni katalogu ',
        catalogueConversionValue: 300,
      }),
    ).toEqual({ lead, closed, catalogue })
    for (const missing of [
      {},
      { catalogueConversionName: 'Stazeni katalogu' },
      { catalogueConversionName: 'Stazeni katalogu', catalogueConversionValue: null },
      { catalogueConversionName: 'Stazeni katalogu', catalogueConversionValue: -1 },
      { catalogueConversionName: ' ', catalogueConversionValue: 300 },
    ]) {
      expect(conversionActions({ ...measurement, ...missing }), JSON.stringify(missing)).toEqual({
        lead,
        closed,
        catalogue: null,
      })
    }
  })
})

describe('requestCatalogue', () => {
  let payload: Payload
  let pdf: Media
  let previous: Record<'cs' | 'en', unknown>
  let previousSales: string | null | undefined
  let ip = 10

  const send = async (fields: Record<string, string>, fromIp = `203.0.113.${ip++}`) => {
    request.headers = { 'x-forwarded-for': fromIp, host: 'localhost' }
    const { requestCatalogue } = await import('@/actions/requestCatalogue')
    const form = new FormData()
    form.set('locale', 'cs')
    form.set('sourcePage', '/cs/cenik')
    for (const [name, value] of Object.entries(fields)) form.set(name, value)
    return requestCatalogue({ status: 'idle' }, form)
  }

  const leadsFor = async (email: string): Promise<Lead[]> =>
    (
      await payload.find({
        collection: 'leads',
        where: { email: { equals: email } },
        overrideAccess: true,
        depth: 0,
      })
    ).docs

  const setCatalogue = async (locale: 'cs' | 'en', file: number | null) =>
    payload.updateGlobal({
      slug: 'site-settings',
      locale,
      data: { catalogue: { file, ...SETTINGS[locale] } },
      overrideAccess: true,
      context: { skipRevalidate: true },
    })

  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    const read = (locale: 'cs' | 'en') =>
      payload.findGlobal({ slug: 'site-settings', locale, fallbackLocale: false, depth: 0 })
    const [cs, en] = await Promise.all([read('cs'), read('en')])
    previous = { cs: cs.catalogue, en: en.catalogue }
    previousSales = cs.leadNotificationEmail
    pdf = await payload.create({
      collection: 'media',
      data: { alt: `TEST catalogue ${MARK}` },
      file: { data: PDF, mimetype: 'application/pdf', name: `${MARK}.pdf`, size: PDF.length },
      overrideAccess: true,
      context: { skipRevalidate: true },
    })
    await setCatalogue('cs', pdf.id)
    await setCatalogue('en', pdf.id)
    await payload.updateGlobal({
      slug: 'site-settings',
      data: { leadNotificationEmail: SALES },
      overrideAccess: true,
      context: { skipRevalidate: true },
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    request.cookies = {}
  })

  afterAll(async () => {
    for (const locale of ['cs', 'en'] as const) {
      const old = (previous[locale] ?? {}) as Record<string, unknown>
      const file = old.file
      await payload.updateGlobal({
        slug: 'site-settings',
        locale,
        data: {
          catalogue: {
            ...old,
            file: file && typeof file === 'object' ? (file as Media).id : (file as number | null),
          },
        },
        overrideAccess: true,
        context: { skipRevalidate: true },
      })
    }
    await payload.updateGlobal({
      slug: 'site-settings',
      data: { leadNotificationEmail: previousSales ?? null },
      overrideAccess: true,
      context: { skipRevalidate: true },
    })
    await payload.delete({
      collection: 'leads',
      where: { email: { contains: MARK } },
      overrideAccess: true,
      context: { skipRevalidate: true },
    })
    await payload.delete({
      collection: 'newsletter-subscribers',
      where: { email: { contains: MARK } },
      overrideAccess: true,
      context: { skipRevalidate: true },
    })
    await payload.delete({
      collection: 'media',
      id: pdf.id,
      overrideAccess: true,
      context: { skipRevalidate: true },
    })
  })

  it('criterion 5: stores a catalogue lead and emails the link in the language of the form', async () => {
    const sendEmail = vi.spyOn(payload, 'sendEmail').mockResolvedValue(undefined)
    const email = `cs.${MARK}@koala42.com`
    expect(await send({ email })).toEqual({ status: 'success' })

    const [lead] = await leadsFor(email)
    expect(lead).toMatchObject({ kind: 'catalogue', locale: 'cs', sourcePage: '/cs/cenik' })
    expect(lead.name ?? null).toBeNull()
    expect(lead.catalogueSentAt).toBeTruthy()

    const visitorMail = sendEmail.mock.calls.find(([mail]) => mail.to === email)?.[0]
    expect(visitorMail).toMatchObject({ subject: SETTINGS.cs.emailSubject })
    expect(visitorMail?.text).toContain(absoluteUrl('/api/catalogue/cs'))
    expect(visitorMail?.html).toContain(`href="${absoluteUrl('/api/catalogue/cs')}"`)

    const salesMail = sendEmail.mock.calls.find(([mail]) => mail.to === SALES)?.[0]
    expect(salesMail?.subject).toBe(`New catalogue request: ${email}`)
    expect(salesMail?.text).toContain('Type: catalogue')
    expect(salesMail?.text).toContain('Newsletter: no')
    expect(salesMail?.text).not.toContain('NOT sent')
  })

  it('criterion 5: an English visitor gets the English email and link', async () => {
    const sendEmail = vi.spyOn(payload, 'sendEmail').mockResolvedValue(undefined)
    const email = `en.${MARK}@koala42.com`
    expect(await send({ email, locale: 'en', sourcePage: '/en/pricing' })).toEqual({
      status: 'success',
    })
    const visitorMail = sendEmail.mock.calls.find(([mail]) => mail.to === email)?.[0]
    expect(visitorMail?.subject).toBe(SETTINGS.en.emailSubject)
    expect(visitorMail?.text).toContain(absoluteUrl('/api/catalogue/en'))
  })

  it('returns the hashed email for enhanced conversions only for a Google Ads lead', async () => {
    vi.spyOn(payload, 'sendEmail').mockResolvedValue(undefined)
    // koala42.com is a test address, so a company domain that is not a test domain.
    const company = `ads.${MARK}@firma-int69.cz`
    request.cookies = { [CONSENT_COOKIE]: serializeConsent(createConsent(true, true)) }
    expect(await send({ email: company })).toEqual({
      status: 'success',
      adsUserData: { sha256_email_address: hashEmail(company) },
    })
    expect((await send({ email: `ads.${MARK}@gmail.com` })).adsUserData).toBeUndefined()
    request.cookies = { [CONSENT_COOKIE]: serializeConsent(createConsent(true, false)) }
    expect((await send({ email: `nomkt.${MARK}@firma-int69.cz` })).adsUserData).toBeUndefined()
  })

  it('company-leads.csv: one catalogue row with its value, none without the action', async () => {
    vi.spyOn(payload, 'sendEmail').mockResolvedValue(undefined)
    const email = `csv.${MARK}@firma-int69.cz`
    request.cookies = { [CONSENT_COOKIE]: serializeConsent(createConsent(true, true)) }
    await send({ email })
    const [lead] = await leadsFor(email)
    const saved = (await payload.findGlobal({ slug: 'site-settings', depth: 0 })).measurement
    const restoreLogin = await setExportLogin(
      payload,
      `int69-${MARK}`,
      'Int69-Export-Password-2026!',
    )
    const auth = { authorization: `Basic ${btoa(`int69-${MARK}:Int69-Export-Password-2026!`)}` }
    const rowsFor = async () => {
      const response = await exportRoute(
        new Request('http://localhost/api/google-ads/company-leads.csv', { headers: auth }),
      )
      expect(response.status).toBe(200)
      return (await response.text())
        .split('\n')
        .filter((line) => line.startsWith(`lead-${lead.id}`))
    }
    const setAction = (name: string | null, value: number | null) =>
      payload.updateGlobal({
        slug: 'site-settings',
        data: {
          measurement: { ...saved, catalogueConversionName: name, catalogueConversionValue: value },
        },
        overrideAccess: true,
        context: { skipRevalidate: true },
      })
    try {
      await setAction('Stazeni katalogu', 300)
      const rows = await rowsFor()
      expect(rows).toHaveLength(1)
      const fields = rows[0].split(',')
      expect(fields[0]).toBe(`lead-${lead.id}`)
      expect(fields[1]).toBe('Stazeni katalogu')
      expect(fields.slice(-2)).toEqual(['300', saved?.conversionCurrency ?? 'CZK'])
      await setAction('Stazeni katalogu', null)
      expect(await rowsFor()).toEqual([])
    } finally {
      await setAction(
        saved?.catalogueConversionName ?? null,
        saved?.catalogueConversionValue ?? null,
      )
      await restoreLogin()
    }
  })

  it('criterion 6: without the tick the consent is "no", without time and text', async () => {
    vi.spyOn(payload, 'sendEmail').mockResolvedValue(undefined)
    const email = `nonews.${MARK}@koala42.com`
    await send({ email })
    const [lead] = await leadsFor(email)
    expect(lead.newsletterConsent?.given).toBe(false)
    expect(lead.newsletterConsent?.givenAt ?? null).toBeNull()
    expect(lead.newsletterConsent?.text ?? null).toBeNull()
    const subscribers = await payload.find({
      collection: 'newsletter-subscribers',
      where: { email: { equals: email } },
      overrideAccess: true,
    })
    expect(subscribers.docs).toHaveLength(0)
  })

  it('criterion 6: with the tick it stores the time and the text from the settings', async () => {
    const sendEmail = vi.spyOn(payload, 'sendEmail').mockResolvedValue(undefined)
    const email = `news.${MARK}@koala42.com`
    const before = Date.now()
    // The client cannot choose the stored text: an extra field is ignored.
    await send({ email, newsletter: 'on', locale: 'en', consentText: 'forged' })
    const [lead] = await leadsFor(email)
    expect(lead.newsletterConsent?.given).toBe(true)
    expect(lead.newsletterConsent?.text).toBe(SETTINGS.en.newsletterConsentText)
    expect(new Date(lead.newsletterConsent?.givenAt ?? 0).getTime()).toBeGreaterThanOrEqual(
      before - 1000,
    )
    const subscribers = await payload.find({
      collection: 'newsletter-subscribers',
      where: { email: { equals: email } },
      overrideAccess: true,
    })
    expect(subscribers.docs).toHaveLength(1)
    const salesMail = sendEmail.mock.calls.find(([mail]) => mail.to === SALES)?.[0]
    expect(salesMail?.text).toContain('Newsletter: yes')

    // A second request with the tick adds no second subscriber.
    await send({ email, newsletter: 'on', locale: 'en' })
    const again = await payload.find({
      collection: 'newsletter-subscribers',
      where: { email: { equals: email } },
      overrideAccess: true,
    })
    expect(again.docs).toHaveLength(1)
    expect(await leadsFor(email)).toHaveLength(2)
  })

  it('criterion 7: an invalid email stores nothing and sends nothing', async () => {
    const sendEmail = vi.spyOn(payload, 'sendEmail').mockResolvedValue(undefined)
    const email = `not-an-email-${MARK}`
    expect(await send({ email })).toEqual({ status: 'error', error: 'email' })
    expect(await leadsFor(email)).toHaveLength(0)
    expect(await send({ email: '' })).toEqual({ status: 'error', error: 'email' })
    expect(await send({ email: `x.${MARK}@koala42.com`, locale: 'de' })).toEqual({
      status: 'error',
      error: 'validation',
    })
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('criterion 7: a filled honeypot looks like success but stores and sends nothing', async () => {
    const sendEmail = vi.spyOn(payload, 'sendEmail').mockResolvedValue(undefined)
    const email = `bot.${MARK}@koala42.com`
    expect(await send({ email, website: 'https://spam.example' })).toEqual({ status: 'success' })
    expect(await leadsFor(email)).toHaveLength(0)
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('criterion 7: the sixth request in an hour from one IP stores and sends nothing', async () => {
    const sendEmail = vi.spyOn(payload, 'sendEmail').mockResolvedValue(undefined)
    const fromIp = '203.0.113.250'
    for (let i = 0; i < 5; i++) {
      expect(await send({ email: `limit${i}.${MARK}@koala42.com` }, fromIp)).toEqual({
        status: 'success',
      })
    }
    sendEmail.mockClear()
    const email = `limit5.${MARK}@koala42.com`
    expect(await send({ email }, fromIp)).toEqual({ status: 'error', error: 'rate-limit' })
    expect(await leadsFor(email)).toHaveLength(0)
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('S2: the fourth request in an hour for one recipient stores and sends nothing, from any IP', async () => {
    const sendEmail = vi.spyOn(payload, 'sendEmail').mockResolvedValue(undefined)
    const email = `flood.${MARK}@koala42.com`
    for (let i = 0; i < 3; i++) {
      // A new IP for each request: the IP limit never stops these.
      expect(await send({ email }, `198.51.100.${10 + i}`)).toEqual({ status: 'success' })
    }
    expect(await leadsFor(email)).toHaveLength(3)
    sendEmail.mockClear()
    // Other letter case, new IP: still the same mailbox.
    expect(await send({ email: email.toUpperCase() }, '198.51.100.20')).toEqual({
      status: 'error',
      error: 'rate-limit',
    })
    expect(await leadsFor(email)).toHaveLength(3)
    expect(sendEmail).not.toHaveBeenCalled()
    // Another recipient from the same IP still works.
    expect(await send({ email: `other.${MARK}@koala42.com` }, '198.51.100.20')).toEqual({
      status: 'success',
    })
  })

  it('D1: an email with a one-letter top-level domain gives the email error, not a general one', async () => {
    const email = `short.${MARK}@koala42.c`
    expect(await send({ email })).toEqual({ status: 'error', error: 'email' })
    expect(await leadsFor(email)).toHaveLength(0)
  })

  it('a failed visitor email keeps the lead and tells sales', async () => {
    const sendEmail = vi
      .spyOn(payload, 'sendEmail')
      .mockImplementation(async (mail) =>
        (mail as { to?: string }).to === SALES
          ? undefined
          : Promise.reject(new Error('Resend down')),
      )
    const email = `fail.${MARK}@koala42.com`
    expect(await send({ email })).toEqual({ status: 'success' })
    const [lead] = await leadsFor(email)
    expect(lead.kind).toBe('catalogue')
    expect(lead.catalogueSentAt ?? null).toBeNull()
    const salesMail = sendEmail.mock.calls.find(([mail]) => mail.to === SALES)?.[0]
    expect(salesMail?.text).toContain('Catalogue email NOT sent')
  })

  it('without a PDF for the language: lead stored, no visitor email, sales told', async () => {
    const sendEmail = vi.spyOn(payload, 'sendEmail').mockResolvedValue(undefined)
    await setCatalogue('en', null)
    try {
      const email = `nopdf.${MARK}@koala42.com`
      expect(await send({ email, locale: 'en' })).toEqual({ status: 'success' })
      expect(await leadsFor(email)).toHaveLength(1)
      expect(sendEmail.mock.calls.some(([mail]) => mail.to === email)).toBe(false)
      const salesMail = sendEmail.mock.calls.find(([mail]) => mail.to === SALES)?.[0]
      expect(salesMail?.text).toContain('Catalogue email NOT sent')
      // No fallback to the Czech PDF on the stable link either.
      const response = await catalogueRoute(new Request('http://localhost/api/catalogue/en'), {
        params: Promise.resolve({ locale: 'en' }),
      })
      expect(response.status).toBe(404)
    } finally {
      await setCatalogue('en', pdf.id)
    }
  })

  it('an inquiry still needs a name and a message', async () => {
    await expect(
      payload.create({
        collection: 'leads',
        data: { email: `inq.${MARK}@koala42.com`, locale: 'cs' },
        overrideAccess: true,
        context: { skipRevalidate: true },
      }),
    ).rejects.toThrow()
  })

  describe('/api/catalogue/[locale]', () => {
    const get = (locale: string) =>
      catalogueRoute(new Request(`http://localhost/api/catalogue/${locale}`), {
        params: Promise.resolve({ locale }),
      })

    it('redirects to the current PDF, without cache', async () => {
      const response = await get('cs')
      expect(response.status).toBe(302)
      expect(response.headers.get('Cache-Control')).toBe('no-store')
      const location = response.headers.get('Location') ?? ''
      expect(location).toContain(`${MARK}.pdf`)
      expect(location.startsWith('http')).toBe(true)
    })

    it('returns 404 for an unknown language', async () => {
      expect((await get('xx')).status).toBe(404)
      expect((await get('de')).status).toBe(404)
    })
  })
})
