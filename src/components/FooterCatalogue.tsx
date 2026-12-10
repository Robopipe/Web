'use client'

import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import React, { useSyncExternalStore } from 'react'

import type { Locale } from '@/i18n/routing'
import { catalogueFormPath } from '@/lib/paths'

import { CatalogueForm } from './CatalogueForm'
import { buttonClasses } from './ui'

/** Page changes (client navigation, Suspense content) can add or remove the inquiry form. */
const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange)
  observer.observe(document.body, { childList: true, subtree: true })
  return () => observer.disconnect()
}

type Mode = 'form' | 'link' | 'none'

// `section#contact` wraps LeadForm (ContactForm block, case study). The server renders it,
// so it is in the page before LeadForm itself renders on the client.
const modeOnClient = (): Mode => (document.getElementById('contact') ? 'link' : 'form')
const modeOnServer = (): Mode => 'none'

/**
 * The catalogue strip at the top of the footer (issue #69). A page never has two submit
 * buttons for leads at once: on a page with the inquiry form, the strip is one row with a
 * link to the catalogue form on the pricing page. On other pages it holds the catalogue
 * form. The strip renders on the client only, after the page tells which case applies.
 */
export const FooterCatalogue: React.FC<{ consentText?: string | null }> = ({ consentText }) => {
  const t = useTranslations('catalogue')
  const locale = useLocale() as Locale
  const mode = useSyncExternalStore(subscribe, modeOnClient, modeOnServer)

  if (mode === 'none') return null
  if (mode === 'link') {
    return (
      <div className="border-b border-border-invert-12" data-testid="footer-catalogue-link">
        <div className="container-site flex flex-col gap-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
          <div>
            <h2 className="text-lg font-semibold text-text-invert">{t('heading')}</h2>
            <p className="mt-1 text-sm text-text-invert-60">{t('text')}</p>
          </div>
          <Link
            href={catalogueFormPath(locale)}
            className={buttonClasses({
              variant: 'outlined-dark',
              className: 'self-start sm:self-auto',
            })}
          >
            {t('toForm')}
          </Link>
        </div>
      </div>
    )
  }
  return (
    <div className="border-b border-border-invert-12">
      <div className="container-site grid gap-6 py-10 lg:grid-cols-[1fr_1.2fr] lg:items-start lg:gap-12">
        <div>
          <h2 className="text-lg font-semibold text-text-invert">{t('heading')}</h2>
          <p className="mt-2 text-sm text-text-invert-60">{t('text')}</p>
        </div>
        <CatalogueForm consentText={consentText} variant="compact" />
      </div>
    </div>
  )
}
