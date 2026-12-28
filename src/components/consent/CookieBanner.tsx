'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import React, { useRef } from 'react'

import { buttonClasses } from '@/components/ui'
import { useReservedSpaceBelow } from '@/lib/useReservedSpaceBelow'

type Props = {
  privacyHref: string
  onAcceptAll: () => void
  onReject: () => void
  onSettings: () => void
}

// Accept and reject must look the same (issue #21, criterion 2): same variant, same width.
// The settings dialog uses the same classes.
export const choiceButtonClasses = buttonClasses({
  variant: 'filled',
  className: 'w-full sm:w-auto sm:min-w-40',
})

/** Not modal: it takes no focus and the page stays usable behind it. */
export const CookieBanner: React.FC<Props> = ({
  privacyHref,
  onAcceptAll,
  onReject,
  onSettings,
}) => {
  const t = useTranslations('consent')
  const ref = useRef<HTMLElement>(null)
  // The visitor can scroll the footer (with the only language switch) above the banner.
  useReservedSpaceBelow(ref, 'cookie-banner')

  return (
    <section
      ref={ref}
      role="region"
      aria-labelledby="cookie-banner-title"
      className="fixed inset-x-0 bottom-0 z-50 max-h-[50vh] overflow-y-auto border-t border-border-12 bg-white"
    >
      {/* DOM order: text, reject, accept, settings, privacy link. Tab reaches "reject" first.
          Below `sm` the buttons sit in two columns (reject | accept, settings | link) to keep
          the banner low on phones, with "accept" on the right under the thumb. The DOM follows
          this phone layout, so there the focus order matches the visual order.
          From `sm` up, `sm:order-first` shows "accept" on the left again. There Tab still goes
          reject, accept, settings. Accept and reject keep the same width and look. */}
      <div className="container-site grid grid-cols-2 gap-x-2 gap-y-3 py-4 sm:grid-cols-1 sm:gap-x-8 sm:py-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="col-span-2 max-w-2xl sm:col-span-1">
          <h2
            id="cookie-banner-title"
            className="text-base leading-6 font-semibold text-text-heading"
          >
            {t('bannerTitle')}
          </h2>
          <p className="mt-1 text-sm text-text-60">{t('bannerText')}</p>
        </div>
        <div className="contents sm:flex sm:flex-row sm:items-center sm:gap-3 lg:row-span-2">
          <button type="button" onClick={onReject} className={choiceButtonClasses}>
            {t('rejectAll')}
          </button>
          <button
            type="button"
            onClick={onAcceptAll}
            className={`${choiceButtonClasses} sm:order-first`}
          >
            {t('acceptAll')}
          </button>
          <button
            type="button"
            onClick={onSettings}
            className={buttonClasses({ variant: 'outlined', className: 'w-full sm:w-auto' })}
          >
            {t('settings')}
          </button>
        </div>
        <p className="self-center text-sm lg:row-start-2">
          <Link
            href={privacyHref}
            className="font-medium text-brand-fg underline underline-offset-2 hover:text-brand-fg-hover"
          >
            {t('privacyLink')}
          </Link>
        </p>
      </div>
    </section>
  )
}
