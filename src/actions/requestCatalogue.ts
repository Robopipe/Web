'use server'

import { headers } from 'next/headers'
import { z } from 'zod'

import { catalogueEmail } from '@/lib/catalogueEmail'
import { EMAIL_MAX_LENGTH, EMAIL_PATTERN } from '@/lib/emailAddress'
import { hashEmail, isGoogleAdsLead } from '@/lib/googleAds'
import { attributionForRequest } from '@/lib/leadAttribution'
import { notifySales, sourceLines } from '@/lib/leadNotification'
import { createLeadWithAttribution } from '@/lib/leadStore'
import { safeErrorFields } from '@/lib/logSafe'
import { addNewsletterSubscriber } from '@/lib/newsletterStore'
import { absoluteUrl, cataloguePath } from '@/lib/paths'
import { getCatalogueSettings, getPayloadClient } from '@/lib/queries'
import { clientIp, createRateLimiter } from '@/lib/rateLimit'
import type { Lead } from '@/payload-types'

const catalogueSchema = z.object({
  // The same check as in the browser (D1), so the form never shows a general error for it.
  email: z.string().trim().max(EMAIL_MAX_LENGTH).regex(EMAIL_PATTERN),
  newsletter: z.literal('on').optional(),
  locale: z.enum(['cs', 'en']),
  sourcePage: z.string().trim().max(500).optional(),
  // Honeypot: a hidden field that real visitors never fill.
  website: z.string().max(0).optional().or(z.literal('')),
})

export type CatalogueFormState = {
  status: 'idle' | 'success' | 'error'
  error?: 'email' | 'validation' | 'rate-limit' | 'server'
  /** Hashed email for enhanced conversions, as in the inquiry form. Only for a Google Ads lead. */
  adsUserData?: { sha256_email_address: string }
}

// Own limiter: catalogue requests do not use up the inquiry form limit.
const isRateLimited = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 5 })
// Second limit by recipient (issue #69, S2). A client can set `X-Forwarded-For` itself and so
// get past the IP limit. This limit does not use the IP: one address gets at most 3 catalogue
// emails in an hour, so nobody can flood a stranger's mailbox from web@robopipe.io.
const isRecipientLimited = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 3 })

/**
 * Catalogue and price list request (issue #69). Stores a `catalogue` lead with the newsletter
 * consent, emails the visitor the catalogue link in their language and notifies sales. Only
 * a failed save fails the request. Email and newsletter errors go to the log.
 */
export async function requestCatalogue(
  _prev: CatalogueFormState,
  formData: FormData,
): Promise<CatalogueFormState> {
  const parsed = catalogueSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) {
    // A filled honeypot also lands here. Pretend success so bots learn nothing.
    if (typeof formData.get('website') === 'string' && formData.get('website')) {
      return { status: 'success' }
    }
    const badEmail = parsed.error.issues.some((issue) => issue.path[0] === 'email')
    return { status: 'error', error: badEmail ? 'email' : 'validation' }
  }

  const { email, locale, sourcePage, newsletter } = parsed.data

  const headerList = await headers()
  if (isRateLimited(clientIp(headerList)) || isRecipientLimited(email.toLowerCase())) {
    return { status: 'error', error: 'rate-limit' }
  }

  const wantsNews = newsletter === 'on'

  let payload: Awaited<ReturnType<typeof getPayloadClient>>
  let stored: Lead
  let settings: Awaited<ReturnType<typeof getCatalogueSettings>>
  try {
    payload = await getPayloadClient()
    settings = await getCatalogueSettings(locale)
    const catalogue = settings.catalogue

    // The server takes the consent text from the settings, never from the client.
    const newsletterConsent: Lead['newsletterConsent'] = wantsNews
      ? {
          given: true,
          givenAt: new Date().toISOString(),
          text: catalogue?.newsletterConsentText ?? '',
        }
      : { given: false }

    const attribution = await attributionForRequest(payload, headerList, formData)
    stored = await createLeadWithAttribution(
      payload,
      { kind: 'catalogue', email, locale, sourcePage, newsletterConsent },
      attribution,
    )
  } catch (error) {
    console.error('Catalogue request failed', safeErrorFields(error))
    return { status: 'error', error: 'server' }
  }

  if (wantsNews) {
    try {
      await addNewsletterSubscriber(payload, { email, locale, sourcePage })
    } catch (newsletterError) {
      payload.logger.error({
        ...safeErrorFields(newsletterError),
        msg: 'Catalogue newsletter signup failed',
      })
    }
  }

  let sent = false
  const catalogue = settings.catalogue
  if (catalogue?.file) {
    try {
      await payload.sendEmail({
        to: email,
        ...(settings.contactEmail ? { replyTo: settings.contactEmail } : {}),
        ...catalogueEmail({
          subject: catalogue.emailSubject ?? '',
          body: catalogue.emailBody ?? '',
          link: absoluteUrl(cataloguePath(locale)),
        }),
      })
      sent = true
    } catch (emailError) {
      payload.logger.error({ ...safeErrorFields(emailError), msg: 'Catalogue email failed' })
    }
  }
  if (sent) {
    try {
      await payload.update({
        collection: 'leads',
        id: stored.id,
        data: { catalogueSentAt: new Date().toISOString() },
        overrideAccess: true,
        context: { skipRevalidate: true },
      })
    } catch (updateError) {
      payload.logger.error({ ...safeErrorFields(updateError), msg: 'Catalogue sent time failed' })
    }
  }

  try {
    await notifySales(payload, {
      subject: `New catalogue request: ${email}`,
      lines: [
        'Type: catalogue',
        `Email: ${email}`,
        `Locale: ${locale}`,
        sourcePage && `Page: ${sourcePage}`,
        `Newsletter: ${wantsNews ? 'yes' : 'no'}`,
        ...sourceLines(stored.attribution),
        !sent && 'Catalogue email NOT sent',
      ],
    })
  } catch (notifyError) {
    payload.logger.error({ ...safeErrorFields(notifyError), msg: 'Catalogue notification failed' })
  }

  let adsUserData: CatalogueFormState['adsUserData']
  try {
    // The stored attribution decides, so the tag and the export always agree (as in submitLead).
    if (isGoogleAdsLead(stored)) adsUserData = { sha256_email_address: hashEmail(email) }
  } catch (hashError) {
    payload.logger.warn({ ...safeErrorFields(hashError), msg: 'Catalogue email hash failed' })
  }

  return { status: 'success', adsUserData }
}
