'use client'

import { useLocale, useTranslations } from 'next-intl'
import React, { useId, useState } from 'react'

import type { Locale } from '@/i18n/routing'
import {
  calculateScrapRate,
  formatMoney,
  formatPercent,
  formatPpm,
  type FieldError,
  type ScrapRateInputs,
} from '@/lib/scrapRate'

const inputClasses =
  'h-12 w-full rounded-sm border border-border-12 bg-white px-3.5 text-base text-text-90 tabular-nums placeholder:text-text-55 focus:border-border-focus focus:outline-none focus:ring-2 focus:ring-brand-tint aria-invalid:border-danger'

const labelClasses = 'block text-sm font-medium text-text-heading'

const EMPTY: ScrapRateInputs = { produced: '', scrap: '', costPerScrap: '', annualPieces: '' }

type FieldProps = {
  id: string
  label: string
  hint?: string
  value: string
  error: FieldError | null
  decimal?: boolean
  onChange: (value: string) => void
}

const Field: React.FC<FieldProps> = ({ id, label, hint, value, error, decimal, onChange }) => {
  const t = useTranslations('scrapCalculator.errors')
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ')
  return (
    <div>
      <label htmlFor={id} className={labelClasses}>
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="mt-0.5 mb-1.5 text-sm text-text-60">
          {hint}
        </p>
      ) : (
        <>
          {/* Keeps the input level with a neighbour that has a hint (two columns from sm up). */}
          <p aria-hidden="true" className="invisible mt-0.5 mb-1.5 hidden text-sm sm:block">
            &nbsp;
          </p>
          <div className="mb-1.5 sm:hidden" />
        </>
      )}
      <input
        id={id}
        type="text"
        inputMode={decimal ? 'decimal' : 'numeric'}
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={inputClasses}
      />
      {error ? (
        <p id={errorId} className="mt-1.5 text-sm text-danger-strong">
          {t(error)}
        </p>
      ) : null}
    </div>
  )
}

type ResultProps = { label: string; hint?: string; value: string | null; testId: string }

const Result: React.FC<ResultProps> = ({ label, hint, value, testId }) => (
  <div className="flex flex-col rounded-md bg-white px-4 py-3">
    <dt className="text-sm font-medium text-text-heading">{label}</dt>
    {hint ? <dd className="text-xs text-text-60">{hint}</dd> : null}
    <dd
      className="mt-auto pt-1 font-numbers text-2xl leading-8 font-semibold text-text-heading tabular-nums"
      data-testid={testId}
    >
      {value ?? '–'}
    </dd>
  </div>
)

/**
 * Scrap rate calculator (issue #84), a block that editors put into the rich text of a post.
 * It calculates in the browser and sends nothing.
 */
export const ScrapRateCalculator: React.FC = () => {
  const t = useTranslations('scrapCalculator')
  const locale = useLocale() as Locale
  const id = useId()
  const [inputs, setInputs] = useState<ScrapRateInputs>(EMPTY)
  const set = (key: keyof ScrapRateInputs) => (value: string) =>
    setInputs((current) => ({ ...current, [key]: value }))

  const { errors, rate, annualCost } = calculateScrapRate(inputs, locale)
  const hasError = Object.values(errors).some(Boolean)
  const costStarted = Boolean(inputs.costPerScrap.trim() || inputs.annualPieces.trim())

  let status = ''
  if (hasError) status = t('invalid')
  else if (!rate) status = t('empty')

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="not-prose my-10 rounded-lg border border-border-12 bg-surface-3 p-4 sm:p-8"
      data-scrap-calculator=""
    >
      <h3 id={`${id}-title`} className="font-heading text-2xl leading-8 text-text-heading">
        {t('title')}
      </h3>
      <p className="mt-2 text-[15px] leading-6 text-text-60">{t('intro')}</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Field
          id={`${id}-produced`}
          label={t('produced')}
          hint={t('producedHint')}
          value={inputs.produced}
          error={errors.produced}
          onChange={set('produced')}
        />
        <Field
          id={`${id}-scrap`}
          label={t('scrap')}
          hint={t('scrapHint')}
          value={inputs.scrap}
          error={errors.scrap}
          onChange={set('scrap')}
        />
      </div>

      <details className="group mt-5 rounded-md border border-border-12 bg-white">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-md px-4 py-3 text-sm font-medium text-text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus [&::-webkit-details-marker]:hidden">
          {t('costToggle')}
          <svg
            viewBox="0 0 20 20"
            fill="none"
            className="h-5 w-5 shrink-0 text-text-60 transition-transform group-open:rotate-180"
            aria-hidden="true"
          >
            <path d="m5 8 5 5 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </summary>
        <div className="grid gap-4 border-t border-border-12 px-4 pt-4 pb-5 sm:grid-cols-2">
          <Field
            id={`${id}-cost`}
            label={t('costPerScrap')}
            hint={t('costPerScrapHint')}
            value={inputs.costPerScrap}
            error={errors.costPerScrap}
            decimal
            onChange={set('costPerScrap')}
          />
          <Field
            id={`${id}-annual`}
            label={t('annualPieces')}
            value={inputs.annualPieces}
            error={errors.annualPieces}
            onChange={set('annualPieces')}
          />
        </div>
      </details>

      <div aria-live="polite" className="mt-6">
        <h4 className="text-sm font-semibold tracking-wide text-text-60 uppercase">
          {t('results')}
        </h4>
        <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Result
            label={t('scrapRate')}
            value={rate ? formatPercent(rate.scrapShare, locale) : null}
            testId="scrap-rate"
          />
          <Result
            label={t('ppm')}
            hint={t('ppmHint')}
            value={rate ? formatPpm(rate.ppm, locale) : null}
            testId="scrap-ppm"
          />
          <Result
            label={t('yield')}
            hint={t('yieldHint')}
            value={rate ? formatPercent(rate.yieldShare, locale) : null}
            testId="scrap-yield"
          />
        </dl>
        {costStarted || annualCost !== null ? (
          <>
            <dl className="mt-3">
              <Result
                label={t('annualCost')}
                value={annualCost !== null ? formatMoney(annualCost, locale) : null}
                testId="scrap-annual-cost"
              />
            </dl>
            {annualCost === null && !hasError && rate ? (
              <p className="mt-2 text-sm text-text-60" data-testid="scrap-cost-status">
                {t('costEmpty')}
              </p>
            ) : null}
          </>
        ) : null}
        {status ? (
          <p className="mt-3 text-sm text-text-60" data-testid="scrap-status">
            {status}
          </p>
        ) : null}
      </div>
    </section>
  )
}
