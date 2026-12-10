'use client'

import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useActionState, useEffect, useId, useRef, useState } from 'react'

import { requestCatalogue, type CatalogueFormState } from '@/actions/requestCatalogue'
import type { Locale } from '@/i18n/routing'
import { sendAdsUserData, trackEvent } from '@/lib/analytics'
import { EMAIL_MAX_LENGTH, isValidEmail } from '@/lib/emailAddress'
import { appendPageSource } from '@/lib/leadSource'
import { privacyPath } from '@/lib/paths'

const initialState: CatalogueFormState = { status: 'idle' }

const styles = {
  card: {
    form: 'space-y-4',
    field: '',
    label: 'mb-1.5 block text-sm font-medium text-text-heading',
    input:
      'h-12 w-full rounded-sm border border-border-12 bg-white px-3.5 text-sm text-text-90 placeholder:text-text-55 focus:border-border-focus focus:outline-none focus:ring-2 focus:ring-brand-tint',
    check: 'text-sm text-text-90',
    notice: 'text-[13px] text-text-55',
    link: 'text-brand-fg underline hover:text-brand-fg-hover',
    success: 'text-text-heading',
    successText: 'text-sm text-text-60',
  },
  compact: {
    form: 'space-y-3',
    field: 'sm:flex-1',
    label: 'sr-only',
    input:
      'h-12 w-full rounded-sm border border-border-invert-12 bg-white/5 px-3.5 text-sm text-text-invert placeholder:text-text-invert-60 focus:border-brand focus:outline-none',
    check: 'text-sm text-text-invert-60',
    notice: 'text-xs text-text-invert-60',
    link: 'underline hover:text-text-invert',
    success: 'text-brand',
    successText: 'text-sm text-text-invert-60',
  },
} as const

type Props = {
  /** Label of the newsletter checkbox from site-settings. The server stores its own copy. */
  consentText?: string | null
  /**
   * `card` on a light page block: the fields one under another. `compact` in the dark footer:
   * the email and the send button in one row, the newsletter choice under them (issue #69, 11).
   */
  variant?: keyof typeof styles
}

/** Catalogue and price list form (issue #69). The main call to action of the site stays the demo. */
export const CatalogueForm: React.FC<Props> = ({ consentText, variant = 'card' }) => {
  const t = useTranslations('catalogue')
  const tForms = useTranslations('forms')
  const locale = useLocale() as Locale
  const pathname = usePathname()
  // Two forms can share a page (pricing block and footer): ids must differ.
  const id = useId()
  const [state, formAction, pending] = useActionState(requestCatalogue, initialState)
  const trackedState = useRef<CatalogueFormState | null>(null)
  const [emailError, setEmailError] = useState(false)
  // The server email error stays until the visitor edits the field.
  const [editedAfter, setEditedAfter] = useState<CatalogueFormState | null>(null)
  const showEmailError = emailError || (state.error === 'email' && editedAfter !== state)
  const s = styles[variant]

  // Own GA4 event, never generate_lead: that event is the inquiry conversion. The catalogue
  // conversion in Google Ads comes from the export (issue #69). After the event, the hashed email
  // for enhanced conversions, with the same mechanism as the inquiry form.
  useEffect(() => {
    if (state.status !== 'success' || trackedState.current === state) return
    trackedState.current = state
    trackEvent('catalogue_request', { form_location: pathname, form_variant: variant })
    if (state.adsUserData) sendAdsUserData(state.adsUserData)
  }, [state, pathname, variant])

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const email = String(new FormData(event.currentTarget).get('email') ?? '').trim()
    const invalid = !isValidEmail(email)
    setEmailError(invalid)
    if (invalid) event.preventDefault()
  }

  // The utm values and the referrer of the page, as in the inquiry form (issue #61).
  const submit = (data: FormData) => {
    try {
      appendPageSource(data, location.search, document.referrer, [location.hostname])
    } catch {
      // Measurement never stops the request.
    }
    formAction(data)
  }

  if (state.status === 'success') {
    return (
      <div role="status" className="space-y-1">
        <p className={`text-base font-semibold ${s.success}`}>{t('successTitle')}</p>
        <p className={s.successText}>{t('successText')}</p>
      </div>
    )
  }

  const emailField = (
    <div className={s.field}>
      <label htmlFor={`${id}-email`} className={s.label}>
        {t('emailLabel')} *
      </label>
      <input
        id={`${id}-email`}
        name="email"
        type="email"
        required
        maxLength={EMAIL_MAX_LENGTH}
        autoComplete="email"
        placeholder={t('emailPlaceholder')}
        className={s.input}
        aria-invalid={showEmailError || undefined}
        aria-describedby={showEmailError ? `${id}-email-error` : undefined}
        onInput={() => {
          setEmailError(false)
          if (state.error === 'email') setEditedAfter(state)
        }}
      />
      {showEmailError && (
        <p id={`${id}-email-error`} role="alert" className="mt-1.5 text-sm text-danger">
          {t('emailInvalid')}
        </p>
      )}
    </div>
  )
  const newsletterField = consentText && (
    <div className="flex items-start gap-2.5">
      <input
        id={`${id}-newsletter`}
        name="newsletter"
        type="checkbox"
        className="mt-0.5 h-4 w-4 shrink-0 accent-brand"
      />
      <label htmlFor={`${id}-newsletter`} className={s.check}>
        {consentText}
      </label>
    </div>
  )
  const submitButton = (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-12 w-full shrink-0 items-center justify-center rounded-sm bg-brand px-6 text-base font-semibold text-brand-ink transition-colors hover:bg-brand-hover disabled:opacity-60 sm:w-auto"
    >
      {pending ? t('submitting') : t('submit')}
    </button>
  )

  return (
    <form
      action={submit}
      onSubmit={handleSubmit}
      className={s.form}
      noValidate
      data-testid={`catalogue-form-${variant}`}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="sourcePage" value={pathname} />
      {/* Honeypot: visually hidden, real visitors never fill it. */}
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {variant === 'compact' ? (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            {emailField}
            {submitButton}
          </div>
          {/* In one row, the newsletter choice goes under the email and the button. */}
          {newsletterField}
        </>
      ) : (
        <>
          {emailField}
          {/* The newsletter choice comes before the send button (issue #69, D2). */}
          {newsletterField}
          {submitButton}
        </>
      )}

      {state.status === 'error' && state.error !== 'email' && (
        <p role="alert" className="text-sm font-medium text-danger">
          {state.error === 'rate-limit' ? t('rateLimit') : t('error')}
        </p>
      )}

      <p className={s.notice}>
        {tForms.rich('privacyNotice', {
          link: (chunks) => (
            <Link href={privacyPath(locale)} className={s.link}>
              {chunks}
            </Link>
          ),
        })}
      </p>
    </form>
  )
}
