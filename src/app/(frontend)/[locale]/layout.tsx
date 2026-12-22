import type { Metadata } from 'next'
import { NextIntlClientProvider, hasLocale } from 'next-intl'
import { setRequestLocale } from 'next-intl/server'
import { Barlow, Inter, Space_Grotesk } from 'next/font/google'
import { notFound } from 'next/navigation'
import React from 'react'

import { CatalogueCta } from '@/components/CatalogueCta'
import { ConsentProvider } from '@/components/consent/ConsentProvider'
import { Footer } from '@/components/Footer'
import { Header } from '@/components/Header'
import { headerNav } from '@/lib/nav'
import { JsonLd } from '@/components/JsonLd'
import { LocaleSuggestion } from '@/components/LocaleSuggestion'
import { routing, type Locale } from '@/i18n/routing'
import { organizationLd, websiteLd } from '@/lib/jsonLd'
import { verificationMeta } from '@/lib/meta'
import { SERVER_URL } from '@/lib/paths'
import {
  getCatalogueSettings,
  getFooterSolutionPages,
  getGlobals,
  getLocaleSwitchPaths,
} from '@/lib/queries'
import { LocaleSwitchProvider } from '@/lib/useLocaleHref'

import '../styles.css'

/*
 * Fonts (issue #30). next/font preloads every file of a font by default, and the preloads
 * compete with the CSS before the first paint on a slow phone. Only the text and heading
 * fonts are preloaded. Where each one is used: docs/specs/30-mobile-speed/implementation.md.
 */

/** Body text (`font-sans`). */
const spaceGrotesk = Space_Grotesk({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-space-grotesk',
})

/**
 * Headings (`font-heading`): 700 for h1 to h4, 600 for h5, h6 and small titles. Both are above
 * the fold (h1, and the h2 of the consent banner on the first visit), so they are preloaded.
 */
const barlow = Barlow({
  subsets: ['latin', 'latin-ext'],
  weight: ['600', '700'],
  variable: '--font-barlow',
})

/**
 * Quotes (`font-quote`): Barlow 500, only in TestimonialBar and the case-study list, always
 * below the fold. Not preloaded (perf audit 2026-12-21, issue 4): 2 files and 25 kB less
 * before the first paint.
 */
const barlowQuote = Barlow({
  subsets: ['latin', 'latin-ext'],
  weight: '500',
  variable: '--font-barlow-quote',
  preload: false,
})

/**
 * Figures only (`font-numbers`: stats, prices, steps), below the fold. Not preloaded, so it
 * does not compete with the CSS. Every `font-numbers` element is `font-semibold`, and one
 * static weight is a quarter of the size of the variable font.
 */
const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  weight: '600',
  variable: '--font-inter',
  preload: false,
})

export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  const { locale } = await params
  const metadata: Metadata = { metadataBase: new URL(SERVER_URL), title: 'Robopipe' }
  // Unknown locales get a 404 from the layout. Do not ask Payload with them.
  if (!hasLocale(routing.locales, locale)) return metadata
  const { settings } = await getGlobals(locale)
  return { ...metadata, verification: verificationMeta(settings) }
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

type Props = {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)

  const [{ header, footer, settings }, solutions, switchPaths, { catalogue }] = await Promise.all([
    getGlobals(locale as Locale),
    getFooterSolutionPages(locale as Locale),
    getLocaleSwitchPaths(locale as Locale),
    getCatalogueSettings(locale as Locale),
  ])
  const { googleAnalyticsId, googleAdsId } = settings.measurement ?? {}

  return (
    <html lang={locale} className={`${spaceGrotesk.variable} ${barlow.variable} ${barlowQuote.variable} ${inter.variable}`}>
      <body className="flex min-h-screen flex-col">
        <JsonLd data={[organizationLd(settings), websiteLd(settings, locale as Locale)]} />
        <NextIntlClientProvider>
          <ConsentProvider analyticsId={googleAnalyticsId} adsId={googleAdsId}>
            <LocaleSwitchProvider paths={switchPaths}>
              <Header nav={headerNav(header, locale as Locale)} />
              {/* tabIndex: the consent banner moves focus here when it closes. */}
              <main id="main" tabIndex={-1} className="flex-1 outline-none">
                {children}
              </main>
              <Footer footer={footer} settings={settings} solutions={solutions} />
              <CatalogueCta enabled={Boolean(catalogue?.file)} />
              <LocaleSuggestion />
            </LocaleSwitchProvider>
          </ConsentProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
