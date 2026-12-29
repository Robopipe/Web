'use client'

import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import React, { useActionState, useEffect, useRef } from 'react'

import { submitLead, type LeadFormState } from '@/actions/submitLead'
import type { Locale } from '@/i18n/routing'
import { sendAdsUserData, trackEvent } from '@/lib/analytics'
import { appendPageSource } from '@/lib/leadSource'
import { privacyPath } from '@/lib/paths'

const initialState: LeadFormState = { status: 'idle' }

const inputClasses = 'field'

const labelClasses = 'mb-1.5 block text-sm font-medium text-text-heading'

const INDUSTRIES = ['food', 'pharma', 'retail', 'logistics', 'other'] as const

type Props = {
  microcopy?: string | null
  /**
   * The quick form at the end of pages (#111): no industry, no privacy line (the footer links the
   * policy) and a lower message field. The contact page keeps the full form.
   */
  compact?: boolean
}

export const LeadForm: React.FC<Props> = ({ microcopy, compact = false }) => {
  const t = useTranslations('contact')
  const tIndustries = useTranslations('industries')
  const tForms = useTranslations('forms')
  const locale = useLocale() as Locale
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [state, formAction, pending] = useActionState(submitLead, initialState)
  // Each submission returns a new state object. Re-renders and Strict Mode see the same one.
  const trackedState = useRef<LeadFormState | null>(null)
  // The success state that "send another" closed. The next submission returns a new state object.
  const [dismissedState, setDismissedState] = React.useState<LeadFormState | null>(null)
  const [fieldErrors, setFieldErrors] = React.useState<{
    name?: boolean
    email?: boolean
    message?: boolean
  }>({})

  // The conversion (issue #21). Google Ads imports this GA4 key event. After it, the hashed
  // email for enhanced conversions for leads (issue #26), so GA4 gets generate_lead without it.
  useEffect(() => {
    if (state.status !== 'success' || trackedState.current === state) return
    trackedState.current = state
    const tier = searchParams.get('tier')
    trackEvent('generate_lead', { form_location: pathname, ...(tier ? { tier } : {}) })
    if (state.adsUserData) sendAdsUserData(state.adsUserData)
  }, [state, pathname, searchParams])

  // The form is noValidate — required fields get localized messages instead
  // of the browser's native bubbles.
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const data = new FormData(event.currentTarget)
    const errors = {
      name: !String(data.get('name') ?? '').trim(),
      email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.get('email') ?? '').trim()),
      message: !String(data.get('message') ?? '').trim(),
    }
    setFieldErrors(errors)
    if (errors.name || errors.email || errors.message) event.preventDefault()
  }

  // The utm values and the referrer of the form page at submission (issue #61). Form data only,
  // nothing stored on the device.
  const submit = (data: FormData) => {
    try {
      appendPageSource(data, location.search, document.referrer, [location.hostname])
    } catch {
      // Measurement never stops the lead.
    }
    formAction(data)
  }

  const clearFieldError = (field: 'name' | 'email' | 'message') => () =>
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: false } : prev))

  if (state.status === 'success' && dismissedState !== state) {
    return (
      <div role="status" className="flex flex-col items-center gap-4 py-10 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-tint text-brand-fg">
          <svg viewBox="0 0 24 24" fill="none" className="h-7 w-7" aria-hidden="true">
            <path
              d="M5 12.5l5 5L19 7"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
        </span>
        <h3 className="text-2xl leading-8">{t('successTitle')}</h3>
        <p className="max-w-sm text-sm text-text-60">{t('successText')}</p>
        <button
          type="button"
          onClick={() => setDismissedState(state)}
          className="text-sm font-medium text-brand-fg hover:text-brand-fg-hover"
        >
          {t('sendAnother')}
        </button>
      </div>
    )
  }

  // The rows keep the vertical gap of the form when their fields stack on a phone.
  const rowClasses = `grid gap-x-4 sm:grid-cols-2 ${compact ? 'gap-y-3' : 'gap-y-4'}`

  return (
    <form
      action={submit}
      onSubmit={handleSubmit}
      className={compact ? 'space-y-3' : 'space-y-4'}
      noValidate
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="sourcePage" value={pathname} />
      {searchParams.get('tier') && (
        <input type="hidden" name="tier" value={searchParams.get('tier') ?? ''} />
      )}
      {/* Honeypot — visually hidden, real users never fill it */}
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className={rowClasses}>
        <div>
          <label htmlFor="lead-name" className={labelClasses}>
            {t('name')} *
          </label>
          <input
            id="lead-name"
            name="name"
            required
            maxLength={200}
            placeholder={t('namePlaceholder')}
            className={inputClasses}
            aria-invalid={fieldErrors.name || undefined}
            onInput={clearFieldError('name')}
          />
          {fieldErrors.name && (
            <p role="alert" className="mt-1.5 text-sm text-danger">
              {t('validation.nameRequired')}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="lead-company" className={labelClasses}>
            {t('company')}
          </label>
          <input
            id="lead-company"
            name="company"
            maxLength={200}
            placeholder={t('companyPlaceholder')}
            className={inputClasses}
          />
        </div>
      </div>

      <div className={rowClasses}>
        <div>
          <label htmlFor="lead-email" className={labelClasses}>
            {t('email')} *
          </label>
          <input
            id="lead-email"
            name="email"
            type="email"
            required
            maxLength={320}
            placeholder={t('emailPlaceholder')}
            className={inputClasses}
            aria-invalid={fieldErrors.email || undefined}
            onInput={clearFieldError('email')}
          />
          {fieldErrors.email && (
            <p role="alert" className="mt-1.5 text-sm text-danger">
              {t('validation.emailInvalid')}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="lead-phone" className={labelClasses}>
            {t('phone')}
          </label>
          <input
            id="lead-phone"
            name="phone"
            type="tel"
            maxLength={50}
            placeholder="+420"
            className={inputClasses}
          />
        </div>
      </div>

      {!compact && (
        <div>
          <label htmlFor="lead-industry" className={labelClasses}>
            {t('industry')}
          </label>
          {/* The native arrow sits on the edge and differs per browser. The own arrow keeps
              the right inset of the field text (3.5) and stays vertically centred. */}
          <div className="relative">
            <select
              id="lead-industry"
              name="industry"
              defaultValue=""
              className={`${inputClasses} appearance-none pr-10`}
            >
              <option value="" />
              {INDUSTRIES.map((value) => (
                <option key={value} value={value}>
                  {tIndustries(value)}
                </option>
              ))}
            </select>
            <svg
              data-testid="lead-industry-chevron"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-text-55"
            >
              <path
                d="M4 6l4 4 4-4"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      )}

      <div>
        <label htmlFor="lead-message" className={labelClasses}>
          {t('message')} *
        </label>
        <textarea
          id="lead-message"
          name="message"
          required
          rows={compact ? 2 : 4}
          maxLength={5000}
          placeholder={t('messagePlaceholder')}
          className={`${inputClasses} h-auto! py-3`}
          aria-invalid={fieldErrors.message || undefined}
          onInput={clearFieldError('message')}
        />
        {fieldErrors.message && (
          <p role="alert" className="mt-1.5 text-sm text-danger">
            {t('validation.messageRequired')}
          </p>
        )}
      </div>

      {state.status === 'error' && (
        <p role="alert" className="text-sm font-medium text-danger">
          {t('error')}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-4 pt-2">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 items-center justify-center rounded-sm bg-brand px-5 text-[15px] font-medium text-brand-ink transition-colors hover:bg-brand-hover disabled:opacity-60"
        >
          {pending ? t('submitting') : t('submit')}
        </button>
        {microcopy && <p className="text-[13px] text-text-55">{microcopy}</p>}
      </div>
      {!compact && (
        <p className="text-[13px] text-text-55">
          {tForms.rich('privacyNotice', {
            link: (chunks) => (
              <Link
                href={privacyPath(locale)}
                className="text-brand-fg underline hover:text-brand-fg-hover"
              >
                {chunks}
              </Link>
            ),
          })}
        </p>
      )}
    </form>
  )
}
