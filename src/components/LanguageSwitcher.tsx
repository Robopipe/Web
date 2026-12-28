'use client'

import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import React from 'react'

import { locales, type Locale } from '@/i18n/routing'
import { commitLocaleChoice } from '@/lib/localeSuggestion'
import { useLocaleHref } from '@/lib/useLocaleHref'

type Props = {
  /**
   * `footer`: small text on the dark footer. `header`: a quiet "CS | EN" with 44 px targets
   * (#70): no frame, the current language darker, the other one grey (both AA on white).
   */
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
    nav: 'flex h-11 shrink-0 items-center text-[13px] font-medium',
    separator: 'text-text-60/50',
    current: 'flex h-full min-w-11 items-center justify-center px-1.5 text-text-90',
    link: 'flex h-full min-w-11 items-center justify-center rounded-control px-1.5 text-text-60 transition-colors hover:text-text-90',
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
