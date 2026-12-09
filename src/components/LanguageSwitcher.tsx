'use client'

import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import React from 'react'

import { locales, type Locale } from '@/i18n/routing'
import { commitLocaleChoice } from '@/lib/localeSuggestion'
import { useLocaleHref } from '@/lib/useLocaleHref'

type Props = {
  /** `footer`: small text on the dark footer. `header`: a "CS | EN" box with 44 px targets (#70). */
  variant?: 'footer' | 'header'
  className?: string
}

const styles = {
  footer: {
    nav: 'flex items-center gap-1 text-sm',
    separator: 'text-text-invert-60/50',
    current: 'px-1 font-semibold text-text-invert',
    link: 'px-1 text-text-invert-60 transition-colors hover:text-brand',
  },
  header: {
    nav: 'flex h-11 shrink-0 items-center rounded-sm text-[15px] ring-1 ring-inset ring-border-12',
    separator: 'text-text-60',
    current:
      'flex h-full min-w-11 items-center justify-center px-2 font-semibold text-text-90 underline underline-offset-4',
    link: 'flex h-full min-w-11 items-center justify-center rounded-sm px-2 text-text-60 transition-colors hover:bg-surface-3 hover:text-text-90',
  },
}

export const LanguageSwitcher: React.FC<Props> = ({ variant = 'footer', className }) => {
  const locale = useLocale() as Locale
  const t = useTranslations('common')
  const hrefFor = useLocaleHref()
  const s = styles[variant]

  return (
    <nav aria-label={t('language')} className={[s.nav, className].filter(Boolean).join(' ')}>
      {locales.map((target, i) => (
        <React.Fragment key={target}>
          {i > 0 && (
            <span aria-hidden="true" className={s.separator}>
              {variant === 'header' ? '|' : '/'}
            </span>
          )}
          {target === locale ? (
            <span aria-current="true" className={s.current}>
              {target.toUpperCase()}
            </span>
          ) : (
            <Link
              href={hrefFor(target)}
              hrefLang={target}
              data-locale-switch={target}
              // An explicit switch is the stored choice for the root `/` and
              // silences the locale suggestion too.
              onClick={() => commitLocaleChoice(target)}
              className={s.link}
            >
              {target.toUpperCase()}
            </Link>
          )}
        </React.Fragment>
      ))}
    </nav>
  )
}
