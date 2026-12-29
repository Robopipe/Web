import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import React from 'react'

import { CaseStudyMetrics } from '@/components/CaseStudyMetrics'
import { Media } from '@/components/Media'
import { Chip, TileFooter } from '@/components/ui'
import { pathFor } from '@/lib/paths'
import type { CaseStudy } from '@/payload-types'

/**
 * Listing card (logo, industry chip, title, metrics, excerpt, "read more"). The whole card
 * links to the case study detail page.
 *
 * The small card takes five rows of the grid it stands in: the title, the values, the labels,
 * the excerpt and the "read more" line. The cards of one row share these rows (subgrid), so
 * the results and the excerpts line up however long the titles are (#111).
 */
export const CaseStudyCard: React.FC<{
  caseStudy: CaseStudy
  featured?: boolean
  /** Title level, one below the heading above the cards (h2 on the listing under its h1). */
  headingLevel?: 'h2' | 'h3'
}> = ({ caseStudy, featured, headingLevel: Heading = 'h3' }) => {
  const t = useTranslations('industries')
  const tCommon = useTranslations('common')
  const locale = useLocale()
  const href = caseStudy.slug ? pathFor('case-studies', caseStudy.slug, locale) : undefined
  const industryLabel = caseStudy.industry ? t(caseStudy.industry) : null

  const meta = (
    <div className="flex items-center gap-3">
      {caseStudy.customerLogo && typeof caseStudy.customerLogo !== 'number' && (
        <Media
          media={caseStudy.customerLogo}
          size="thumbnail"
          className={`w-auto object-contain ${featured ? 'h-9' : 'h-7'}`}
        />
      )}
      {industryLabel && <Chip>{industryLabel}</Chip>}
    </div>
  )

  const metrics = (
    <CaseStudyMetrics
      metrics={caseStudy.metrics}
      size={featured ? 'large' : 'default'}
      listing
      className={featured ? 'mb-1' : 'mx-5'}
    />
  )

  const sharedRows = 'row-span-5 grid grid-cols-1 grid-rows-subgrid gap-y-0'
  const linkClasses = `group ${
    featured ? 'block h-full' : sharedRows
  } rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand`
  const wrap = (card: React.ReactElement) =>
    href ? (
      // An article inside a link gives the link no name, so the link names itself.
      <Link
        href={href}
        aria-label={`${caseStudy.title}: ${tCommon('readMore')}`}
        className={linkClasses}
      >
        {card}
      </Link>
    ) : (
      card
    )

  if (featured) {
    return wrap(
      <article className="surface-card surface-card-hover grid h-full overflow-hidden lg:grid-cols-[1.1fr_1fr]">
        {caseStudy.heroImage && typeof caseStudy.heroImage !== 'number' && (
          <div className="min-h-[240px] lg:min-h-[340px]">
            <Media media={caseStudy.heroImage} size="card" className="h-full w-full object-cover" />
          </div>
        )}
        <div className="flex flex-col gap-4 p-8">
          {meta}
          <Heading className="text-[26px] leading-[34px] tracking-[-0.01em] group-hover:text-brand-fg">
            {caseStudy.title}
          </Heading>
          {metrics}
          {caseStudy.excerpt && (
            <p className="text-[15px] leading-relaxed text-text-60">{caseStudy.excerpt}</p>
          )}
          {href && <TileFooter label={tCommon('readMore')} className="mt-auto" />}
        </div>
      </article>,
    )
  }

  return wrap(
    <article className={`surface-card surface-card-hover overflow-hidden ${sharedRows}`}>
      <div>
        {caseStudy.heroImage && typeof caseStudy.heroImage !== 'number' && (
          <div className="aspect-video overflow-hidden">
            <Media media={caseStudy.heroImage} size="card" className="h-full w-full object-cover" />
          </div>
        )}
        <div className="flex flex-col gap-3 p-5 pb-4">
          {meta}
          <Heading className="text-[19px] leading-[25px] tracking-[-0.01em] group-hover:text-brand-fg">
            {caseStudy.title}
          </Heading>
        </div>
      </div>
      {metrics}
      {caseStudy.excerpt && (
        <p className="row-start-4 px-5 pt-5 text-sm leading-[21px] text-text-60">
          {caseStudy.excerpt}
        </p>
      )}
      {href && <TileFooter label={tCommon('readMore')} className="row-start-5 px-5 pt-5 pb-5" />}
    </article>,
  )
}
