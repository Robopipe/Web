'use client'

import { useTranslations } from 'next-intl'
import React, { useSyncExternalStore } from 'react'

import { CatalogueForm } from './CatalogueForm'

/** Page changes (client navigation, Suspense content) can add or remove the inquiry form. */
const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange)
  observer.observe(document.body, { childList: true, subtree: true })
  return () => observer.disconnect()
}

// `section#contact` wraps LeadForm (ContactForm block, case study). The server renders it,
// so it is in the page before LeadForm itself renders on the client.
const noInquiryForm = () => !document.getElementById('contact')
const onServer = () => false

/**
 * The catalogue form in the footer (issue #69). A page with the inquiry form keeps that one
 * form: the footer form shows only on the client and only while the page has no inquiry form
 * section. A page therefore never has two submit buttons at once.
 */
export const FooterCatalogue: React.FC<{ consentText?: string | null }> = ({ consentText }) => {
  const t = useTranslations('catalogue')
  const show = useSyncExternalStore(subscribe, noInquiryForm, onServer)

  if (!show) return null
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
