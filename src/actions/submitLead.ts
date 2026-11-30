'use server'

import { headers } from 'next/headers'
import { z } from 'zod'

import { hashEmail, isGoogleAdsLead } from '@/lib/googleAds'
import { attributionForRequest } from '@/lib/leadAttribution'
import { notifySales, sourceLines } from '@/lib/leadNotification'
import { createLeadWithAttribution } from '@/lib/leadStore'
import { safeErrorFields } from '@/lib/logSafe'
import { getPayloadClient } from '@/lib/queries'
import { clientIp, createRateLimiter } from '@/lib/rateLimit'

const leadSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(320),
  company: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(50).optional(),
  message: z.string().trim().min(1).max(5000),
  industry: z
    .enum(['food', 'pharma', 'retail', 'logistics', 'other'])
    .optional()
    .or(z.literal('').transform(() => undefined)),
  tier: z.string().trim().max(100).optional(),
  locale: z.enum(['cs', 'en']),
  sourcePage: z.string().trim().max(500).optional(),
  // Honeypot — hidden field real users never fill.
  website: z.string().max(0).optional().or(z.literal('')),
})

export type LeadFormState = {
  status: 'idle' | 'success' | 'error'
  error?: 'validation' | 'rate-limit' | 'server'
  /** Hashed email for enhanced conversions for leads (issue #26). Only for a Google Ads lead. */
  adsUserData?: { sha256_email_address: string }
}

const isRateLimited = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 5 })

export async function submitLead(_prev: LeadFormState, formData: FormData): Promise<LeadFormState> {
  const parsed = leadSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) {
    // Honeypot hits also land here — pretend success so bots learn nothing.
    if (typeof formData.get('website') === 'string' && formData.get('website')) {
      return { status: 'success' }
    }
    return { status: 'error', error: 'validation' }
  }

  const headerList = await headers()
  const ip = clientIp(headerList)
  if (isRateLimited(ip)) {
    return { status: 'error', error: 'rate-limit' }
  }

  const { website: _honeypot, ...lead } = parsed.data

  try {
    const payload = await getPayloadClient()

    // Consent, ad click (issue #26) and visitor source (issue #61). Never stops the lead.
    const attribution = await attributionForRequest(payload, headerList, formData)
    const stored = await createLeadWithAttribution(payload, lead, attribution)

    await notifySales(payload, {
      subject: `New lead: ${lead.name}${lead.company ? ` (${lead.company})` : ''}`,
      lines: [
        `Name: ${lead.name}`,
        `Email: ${lead.email}`,
        lead.company && `Company: ${lead.company}`,
        lead.phone && `Phone: ${lead.phone}`,
        lead.industry && `Industry: ${lead.industry}`,
        lead.tier && `Pricing tier: ${lead.tier}`,
        `Locale: ${lead.locale}`,
        lead.sourcePage && `Page: ${lead.sourcePage}`,
        ...sourceLines(stored.attribution),
        lead.message,
      ],
    })

    let adsUserData: LeadFormState['adsUserData']
    try {
      // The stored attribution decides, so the tag and the export always agree.
      if (isGoogleAdsLead(stored)) {
        adsUserData = { sha256_email_address: hashEmail(lead.email) }
      }
    } catch (hashError) {
      payload.logger.warn({ ...safeErrorFields(hashError), msg: 'Lead email hash failed' })
    }
    return { status: 'success', adsUserData }
  } catch (error) {
    console.error('Lead submission failed', safeErrorFields(error))
    return { status: 'error', error: 'server' }
  }
}
