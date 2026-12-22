import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { draftMode } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import React from 'react'

import { RenderBlocks } from '@/blocks/RenderBlocks'
import { JsonLd } from '@/components/JsonLd'
import { LivePreviewListener } from '@/components/LivePreviewListener'
import { defaultEndingCopy } from '@/components/PageEnding'
import { locales, type Locale } from '@/i18n/routing'
import { checkedParams } from '@/lib/checkedParams'
import {
  breadcrumbLd,
  faqPageLd,
  faqsFromLayout,
  isSolutionPage,
  ownPricingTable,
  productLd,
  serviceLd,
  videoObjectLd,
  videosFromLayout,
} from '@/lib/jsonLd'
import { NOT_FOUND_SLUG } from '@/lib/knownPaths'
import { buildMeta } from '@/lib/meta'
import { withPageEnding } from '@/lib/pageEnding'
import { localizedPaths, pathFor } from '@/lib/paths'
import { getGlobals, getLocalizedSlugs, getPageBySlug, getPayloadClient } from '@/lib/queries'
import { redirectOrNotFound, redirectTranslatedSlug } from '@/lib/redirects'

export const revalidate = 600

type Props = {
  params: Promise<{ locale: Locale; slug: string }>
}

export async function generateStaticParams() {
  const payload = await getPayloadClient()
  const params: { locale: Locale; slug: string }[] = []
  for (const locale of locales) {
    const pages = await payload.find({
      collection: 'pages',
      locale,
      fallbackLocale: false,
      where: { slug: { exists: true } },
      limit: 200,
      depth: 0,
      select: { slug: true },
      // Drafts 404 for visitors, so don't prerender routes for them.
      overrideAccess: false,
    })
    for (const page of pages.docs) {
      if (page.slug && page.slug !== 'home') params.push({ locale, slug: page.slug })
    }
  }
  return params
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await checkedParams(params)
  if (slug === NOT_FOUND_SLUG) return {}
  const page = await getPageBySlug(slug, locale)
  if (!page) return {}
  const [slugs, { settings }] = await Promise.all([
    getLocalizedSlugs('pages', page.id),
    getGlobals(locale),
  ])
  return buildMeta({
    markdown: slugs[locale] === slug,
    title: page.title,
    seo: page.seo,
    locale,
    paths: localizedPaths('pages', slugs),
    fallbackImage: settings.defaultSeo?.image,
  })
}

export default async function CMSPage({ params }: Props) {
  const { locale, slug } = await checkedParams(params)
  setRequestLocale(locale)

  // Home renders at the locale root, never at /home.
  if (slug === 'home') redirect(`/${locale}`)
  // The proxy sends every unknown document path here (src/lib/knownPaths.ts): one cached 404.
  if (slug === NOT_FOUND_SLUG) notFound()

  const { isEnabled: draft } = await draftMode()
  const page = await getPageBySlug(slug, locale, draft)

  if (!page) {
    // A slug of the other locale (/en/cenik) goes to this locale's slug (/en/pricing).
    await redirectTranslatedSlug('pages', slug, locale)
    // Also match unprefixed entries: old-site URLs reach here with whichever
    // locale prefix the middleware guessed (e.g. /old-page → /cs/old-page).
    return redirectOrNotFound([`/${locale}/${slug}`, `/${slug}`])
  }

  const [t, { settings }] = await Promise.all([getTranslations('common'), getGlobals(locale)])
  const path = pathFor('pages', slug, locale)
  const fallbackImage = settings.defaultSeo?.image
  const pricingTable = ownPricingTable(page.layout)
  // Every page ends with the inquiry form, the legal pages too (issue #69, points 12 and 18).
  const layout = withPageEnding(page.layout ?? [], await defaultEndingCopy())

  return (
    <>
      {draft && <LivePreviewListener />}
      <JsonLd
        data={[
          breadcrumbLd([
            { name: t('home'), path: `/${locale}` },
            { name: page.title, path },
          ]),
          pricingTable
            ? productLd({
                name: settings.siteName,
                page,
                path,
                pricing: { path, tiers: pricingTable.tiers },
                fallbackImage,
              })
            : null,
          isSolutionPage(page, settings) ? serviceLd(page, path, fallbackImage) : null,
          faqPageLd(faqsFromLayout(page.layout)),
          ...videosFromLayout(page.layout).map(videoObjectLd),
        ]}
      />
      <RenderBlocks blocks={layout} />
    </>
  )
}
