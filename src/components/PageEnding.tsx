import { getLocale, getTranslations } from 'next-intl/server'
import React from 'react'

import { ContactFormComponent } from '@/blocks/ContactForm/Component'
import type { Locale } from '@/i18n/routing'
import { endingBlock, type EndingCopy } from '@/lib/pageEnding'

import leadFormCopy from '../../seed-assets/copy/landing-lead-form.json'

/** Heading, text and microcopy of a page ending without its own words. */
export const defaultEndingCopy = async (): Promise<EndingCopy> => {
  const locale = (await getLocale()) as Locale
  const t = await getTranslations('pageEnding')
  return { heading: t('heading'), text: t('text'), microcopy: leadFormCopy[locale].microcopy }
}

/**
 * The end of a page that is not built from blocks (blog, case studies): the white section with
 * the inquiry form (issue #69, point 12). Pages from blocks get it from `withPageEnding`.
 */
export const PageEnding: React.FC<{ heading?: string | null; text?: string | null }> = async ({
  heading,
  text,
}) => {
  const copy = await defaultEndingCopy()
  return (
    <ContactFormComponent
      {...endingBlock({ ...copy, heading: heading || copy.heading, text: text || copy.text })}
    />
  )
}
