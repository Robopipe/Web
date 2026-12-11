import type { Payload } from 'payload'

import type { Lead } from '@/payload-types'

import { safeErrorFields } from './logSafe'

/** Lines for the notification email. None when the lead has no source. */
export const sourceLines = (source: Lead['attribution']): string[] =>
  [
    source?.utmSource && `utm_source: ${source.utmSource}`,
    source?.utmMedium && `utm_medium: ${source.utmMedium}`,
    source?.utmCampaign && `utm_campaign: ${source.utmCampaign}`,
    source?.utmTerm && `utm_term: ${source.utmTerm}`,
    source?.utmContent && `utm_content: ${source.utmContent}`,
    source?.referrer && `Referrer: ${source.referrer}`,
    source?.sourceFrom &&
      `Source from: ${source.sourceFrom === 'landing' ? `first landing ${source.landedAt ?? ''}`.trim() : 'form page'}`,
  ].filter((line): line is string => Boolean(line))

/**
 * Sends the sales notification to `site-settings.leadNotificationEmail`. Empty values from
 * optional fields (and empty strings) are left out. The lead is already stored: a failed
 * email is only logged.
 */
export const notifySales = async (
  payload: Payload,
  { subject, lines }: { subject: string; lines: Array<string | false | null | undefined> },
): Promise<void> => {
  const settings = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
  const to = settings.leadNotificationEmail
  if (!to) return
  try {
    await payload.sendEmail({
      to,
      subject,
      text: lines.filter(Boolean).join('\n'),
    })
  } catch (emailError) {
    payload.logger.error({
      ...safeErrorFields(emailError),
      msg: 'Lead notification email failed',
    })
  }
}
