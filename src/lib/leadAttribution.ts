import { cookies } from 'next/headers'
import type { Payload } from 'payload'

import { attributionFromCookies, type LeadAttribution } from './googleAds'
import {
  SOURCE_COOKIE,
  leadSourceFields,
  parseLanding,
  sourceFromForm,
  type LeadSourceFields,
} from './leadSource'
import { safeErrorFields } from './logSafe'
import { SERVER_URL } from './paths'

/** Hosts of this site. A referrer from one of them is not a source (issue #61). */
export const ownHosts = (headerList: Headers): string[] => {
  const hosts = [headerList.get('x-forwarded-host'), headerList.get('host')]
  try {
    hosts.push(new URL(SERVER_URL).hostname)
  } catch {
    // A broken SERVER_URL leaves only the request hosts.
  }
  return hosts.flatMap((host) => (host ? host.split(',').map((one) => one.trim()) : []))
}

/**
 * Consent, ad click (issue #26) and visitor source (issue #61) at submission.
 * Measurement never stops the form: a failed part is logged and left out.
 */
export const attributionForRequest = async (
  payload: Payload,
  headerList: Headers,
  formData: FormData,
): Promise<LeadAttribution> => {
  let attribution: LeadAttribution = { consentAnalytics: false, consentMarketing: false }
  try {
    const store = await cookies()
    attribution = attributionFromCookies((name) => store.get(name)?.value, new Date())
  } catch (attributionError) {
    payload.logger.warn({ ...safeErrorFields(attributionError), msg: 'Lead attribution failed' })
  }

  // The first landing from rp_source with analytics consent wins, the form page is the fallback.
  let source: LeadSourceFields = {}
  try {
    const hosts = ownHosts(headerList)
    const store = await cookies()
    const landing = attribution.consentAnalytics
      ? parseLanding(store.get(SOURCE_COOKIE)?.value, hosts, new Date())
      : null
    source = leadSourceFields(
      landing,
      sourceFromForm((name) => formData.get(name), hosts),
    )
  } catch (sourceError) {
    payload.logger.warn({ ...safeErrorFields(sourceError), msg: 'Lead source failed' })
  }
  return { ...attribution, ...source }
}
