'use client'

import { useTranslations } from 'next-intl'
import React, { useSyncExternalStore } from 'react'

import { CatalogueForm } from './CatalogueForm'

/** Page changes (client navigation, Suspense content) can add or remove the catalogue block. */
const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange)
  observer.observe(document.body, { childList: true, subtree: true })
  return () => observer.disconnect()
}

type Mode = 'form' | 'none'

// `section#catalogue` is the catalogue block (pricing page). The server renders it, so it is in
// the page before the footer strip renders on the client.
const modeOnClient = (): Mode => (document.getElementById('catalogue') ? 'none' : 'form')
const modeOnServer = (): Mode => 'none'

/**
 * The catalogue strip at the top of the footer (issue #69, point 11): heading, text and the
 * one-row form, on every page. A page with the large catalogue form in its content (pricing)
 * leaves the strip out, so the page does not show the same form twice. The strip renders on
 * the client only, after the page tells which case applies.
 */
export const FooterCatalogue: React.FC<{ consentText?: string | null }> = ({ consentText }) => {
  const t = useTranslations('catalogue')
  const mode = useSyncExternalStore(subscribe, modeOnClient, modeOnServer)

  if (mode === 'none') return null
  return (
    <div className="border-b border-border-invert-12" data-testid="footer-catalogue">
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
