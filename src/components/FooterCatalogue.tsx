'use client'

import { useTranslations } from 'next-intl'
import { usePathname } from 'next/navigation'
import React, { useEffect, useState } from 'react'

import { CatalogueForm } from './CatalogueForm'

/**
 * The catalogue form in the footer (issue #69). A page with the inquiry form keeps that one
 * form: the footer form shows only after the client found no inquiry form section on the page. Before
 * that check the footer renders nothing, so a page never has two submit buttons at once.
 */
export const FooterCatalogue: React.FC<{ consentText?: string | null }> = ({ consentText }) => {
  const t = useTranslations('catalogue')
  const pathname = usePathname()
  const [show, setShow] = useState(false)

  // The footer stays mounted across client navigation: check again on each page.
  useEffect(() => {
    // `section#contact` wraps LeadForm (ContactForm block, case study). The server renders it,
    // so it is in the page before LeadForm itself renders on the client.
    setShow(!document.getElementById('contact'))
  }, [pathname])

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
