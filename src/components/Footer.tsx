import { useLocale, useTranslations } from 'next-intl'
import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

import { Icon, iconData, type IconName } from '@/components/icons'
import { Media } from '@/components/Media'
import type { Locale } from '@/i18n/routing'
import type { SolutionPage } from '@/lib/queries'
import type { Footer as FooterType, SiteSetting } from '@/payload-types'

import { CatalogueForm } from './CatalogueForm'
import { CMSLink } from './CMSLink'
import { CookieSettingsButton } from './consent/CookieSettingsButton'
import { LanguageSwitcher } from './LanguageSwitcher'

/** legalName may already end with a full stop ("s.r.o."). */
const withFinalStop = (name: string) => (name.endsWith('.') ? name : `${name}.`)

const SOCIAL_ICONS: Record<string, IconName> = {
  github: 'IcoSocialsSocialGithub',
  linkedin: 'IcoSocialsSocialLinkedin',
  x: 'IcoSocialsSocialXTwitter',
  youtube: 'IcoSocialsSocialYoutube',
}

type Props = {
  footer: FooterType
  settings: SiteSetting
  /** site-settings.solutions, resolved by the layout. Empty = no "Solutions" column. */
  solutions: SolutionPage[]
  /** Catalogue form (issue #69). Null while the language has no catalogue PDF. */
  catalogue?: { consentText?: string | null } | null
}

export const Footer: React.FC<Props> = ({ footer, settings, solutions, catalogue }) => {
  const locale = useLocale() as Locale
  const t = useTranslations('footer')
  const tCatalogue = useTranslations('catalogue')
  const columns = footer.columns ?? []
  const legalLinks = footer.legalLinks ?? []
  const memberships = settings.memberships ?? []
  const year = new Date().getFullYear()

  return (
    <footer className="bg-surface-dark text-text-invert-60">
      {catalogue && (
        <div className="border-b border-border-invert-12">
          <div className="container-site grid gap-6 py-10 lg:grid-cols-[1fr_1.2fr] lg:items-start lg:gap-12">
            <div>
              <h2 className="text-lg font-semibold text-text-invert">{tCatalogue('heading')}</h2>
              <p className="mt-2 text-sm text-text-invert-60">{tCatalogue('text')}</p>
            </div>
            <CatalogueForm consentText={catalogue.consentText} variant="compact" />
          </div>
        </div>
      )}
      {/* One track for the brand column plus one per link column, the Solutions column included. */}
      <div
        className="container-site grid gap-10 py-16 md:grid-cols-2 lg:grid-cols-[1.4fr_repeat(var(--footer-columns),minmax(0,1fr))]"
        style={
          {
            '--footer-columns': Math.max(columns.length + (solutions.length ? 1 : 0), 1),
          } as React.CSSProperties
        }
      >
        <div className="space-y-5">
          <Link href={`/${locale}`} aria-label="Robopipe" className="inline-block">
            <Image
              src="/logo-white.svg"
              alt="Robopipe"
              width={214}
              height={38}
              className="h-6 w-auto"
            />
          </Link>
          {footer.note && (
            <p className="max-w-xs text-sm leading-relaxed text-text-invert-60">{footer.note}</p>
          )}
          {(settings.socials ?? []).length > 0 && (
            <div className="flex items-center gap-4">
              {(settings.socials ?? []).map((social, i) => {
                const iconName = SOCIAL_ICONS[social.platform]
                return (
                  <a
                    key={i}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.platform}
                    className="text-text-invert-60 transition-colors hover:text-text-invert"
                  >
                    {iconName && iconData[iconName] ? (
                      <Icon name={iconName} size={20} />
                    ) : (
                      <span className="text-sm capitalize">{social.platform}</span>
                    )}
                  </a>
                )
              })}
            </div>
          )}
          {memberships.length > 0 && (
            <div className="pt-8">
              <p className="mb-3 text-sm font-semibold text-text-invert">{t('memberOf')}</p>
              <div className="flex flex-wrap items-center gap-4">
                {memberships.map((membership, i) => (
                  <a
                    key={i}
                    href={membership.url}
                    target="_blank"
                    rel="noopener"
                    aria-label={membership.name}
                    className="opacity-80 transition-opacity hover:opacity-100"
                  >
                    {/* The logo is a three-line wordmark: at icon height (20px) it is unreadable. */}
                    <Media
                      media={membership.logoOnDark || membership.logo}
                      className="h-10 w-auto"
                    />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        {columns.map((column, i) => (
          <div key={i}>
            <h2 className="mb-4 text-sm font-semibold text-text-invert">{column.title}</h2>
            <ul className="space-y-2.5">
              {(column.links ?? []).map((item, j) => (
                <li key={j}>
                  <CMSLink
                    link={item.link}
                    className="text-sm text-text-invert-60 transition-colors hover:text-text-invert"
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}

        {solutions.length > 0 && (
          <div>
            <h2 className="mb-4 text-sm font-semibold text-text-invert">{t('solutions')}</h2>
            <ul className="space-y-2.5">
              {solutions.map((page) => (
                <li key={page.path}>
                  <Link
                    href={page.path}
                    className="text-sm text-text-invert-60 transition-colors hover:text-text-invert"
                  >
                    {page.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="border-t border-border-invert-12">
        <div className="container-site flex flex-col items-start justify-between gap-2 py-5 text-xs text-text-invert-60 sm:flex-row sm:items-center">
          <p>
            © {year} {withFinalStop(settings.company?.legalName || settings.siteName || 'Robopipe')}{' '}
            {t('rights')}
          </p>
          <div className="flex items-center gap-5">
            {legalLinks.length > 0 && (
              <div className="flex gap-5">
                {legalLinks.map((item, i) => (
                  <CMSLink
                    key={i}
                    link={item.link}
                    className="transition-colors hover:text-text-invert"
                  />
                ))}
              </div>
            )}
            <CookieSettingsButton />
            <LanguageSwitcher />
          </div>
        </div>
      </div>
    </footer>
  )
}
