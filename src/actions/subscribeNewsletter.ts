'use server'

import { headers } from 'next/headers'
import { z } from 'zod'

import { addNewsletterSubscriber } from '@/lib/newsletterStore'
import { getPayloadClient } from '@/lib/queries'
import { clientIp, createRateLimiter } from '@/lib/rateLimit'

const subscribeSchema = z.object({
  email: z.string().trim().email().max(320),
  locale: z.enum(['cs', 'en']),
  sourcePage: z.string().trim().max(500).optional(),
  // Honeypot — hidden field real users never fill.
  website: z.string().max(0).optional().or(z.literal('')),
})

export type NewsletterFormState = {
  status: 'idle' | 'success' | 'error'
  error?: 'validation' | 'rate-limit' | 'server'
}

// Own limiter: newsletter signups do not use up the lead form limit.
const isRateLimited = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 5 })

export async function subscribeNewsletter(
  _prev: NewsletterFormState,
  formData: FormData,
): Promise<NewsletterFormState> {
  const parsed = subscribeSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) {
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

  const { website: _honeypot, ...data } = parsed.data

  try {
    const payload = await getPayloadClient()
    await addNewsletterSubscriber(payload, data)
    // Duplicate signups also report success — nothing for the visitor to fix.
    return { status: 'success' }
  } catch (error) {
    console.error('Newsletter signup failed', error)
    return { status: 'error', error: 'server' }
  }
}
