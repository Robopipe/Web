import type { Payload } from 'payload'

export type NewsletterSubscriberData = {
  email: string
  locale: 'cs' | 'en'
  sourcePage?: string
}

/**
 * Adds the email to `newsletter-subscribers`. A known email is skipped, so a second
 * signup changes nothing. Returns `true` when a new subscriber was stored.
 */
export const addNewsletterSubscriber = async (
  payload: Payload,
  data: NewsletterSubscriberData,
): Promise<boolean> => {
  const existing = await payload.find({
    collection: 'newsletter-subscribers',
    where: { email: { equals: data.email } },
    limit: 1,
    overrideAccess: true,
  })
  if (existing.docs.length) return false
  await payload.create({
    collection: 'newsletter-subscribers',
    data,
    overrideAccess: true,
    context: { skipRevalidate: true },
  })
  return true
}
