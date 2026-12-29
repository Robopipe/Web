import { getLocale } from 'next-intl/server'
import React from 'react'

import { CatalogueForm } from '@/components/CatalogueForm'
import type { Locale } from '@/i18n/routing'
import { getCatalogueSettings } from '@/lib/queries'
import type { CatalogueFormBlock } from '@/payload-types'

/** Catalogue form on a page (issue #69). Renders nothing while the language has no PDF. */
export const CatalogueFormComponent: React.FC<CatalogueFormBlock & { flat?: boolean }> = async ({
  heading,
  text,
  flat = false,
}) => {
  const locale = (await getLocale()) as Locale
  const { catalogue } = await getCatalogueSettings(locale)
  if (!catalogue?.file) return null

  // scroll-mt: the floating catalogue box (#89) links here, below the sticky header.
  return (
    <section className="container-site scroll-mt-24 pb-16 lg:pb-24" id="catalogue">
      {/* Large panel after ui.com (f6, issue #109 round 2). Flat after another panel (round 3). */}
      <div
        className={`grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-center lg:gap-12 ${
          flat ? '' : 'surface-panel p-6 sm:p-10'
        }`}
        data-panel={flat ? undefined : ''}
        data-flat={flat ? '' : undefined}
      >
        <div>
          {heading && <h2 className="text-2xl leading-8 tracking-[-0.01em]">{heading}</h2>}
          {text && <p className="mt-3 text-base whitespace-pre-line text-text-60">{text}</p>}
        </div>
        <CatalogueForm consentText={catalogue.newsletterConsentText} variant="card" />
      </div>
    </section>
  )
}
