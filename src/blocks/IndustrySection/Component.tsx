import React from 'react'

import { CMSLink } from '@/components/CMSLink'
import { Media } from '@/components/Media'
import { ChevronRight, Chip } from '@/components/ui'
import { HALF_SIZES } from '@/lib/imageSizes'
import type { IndustrySectionBlock } from '@/payload-types'

export const IndustrySectionComponent: React.FC<IndustrySectionBlock & { flat?: boolean }> = ({
  anchor,
  chip,
  heading,
  text,
  image,
  imageSide,
  background,
  bullets,
  stats,
  link,
  flat = false,
}) => {
  const imageRight = imageSide === 'right'

  return (
    <section
      id={anchor || undefined}
      // Panel rule (issue #109 round 3): a panel or its flat variant is always on the white
      // page. The "tinted" background of the CMS no longer draws a grey strip here.
      data-background={background ?? undefined}
      className="bg-surface-page"
    >
      {/*
        Large panel after ui.com/integrations (f6, issue #109 round 2): grey gradient, label,
        heading with a thin rule, grey text, the numbers in a box with thin lines, a brand link
        with a chevron. The photo fills the outer half and fades into the grey.
        Flat variant (after a panel): the same grid without frame, shadow and gradient, the
        photo with a radius of 16 px.
      */}
      <div className="container-site py-12 lg:py-16">
        <div
          className={
            flat
              ? 'grid items-center gap-10 lg:grid-cols-2 lg:gap-16'
              : 'surface-panel grid overflow-hidden lg:grid-cols-2'
          }
          data-panel={flat ? undefined : ''}
          data-flat={flat ? '' : undefined}
        >
          {image && typeof image !== 'number' && (
            <div
              className={`relative min-h-[280px] lg:min-h-[440px] ${imageRight ? 'lg:order-2' : ''} ${
                flat ? 'overflow-hidden rounded-xl' : ''
              }`}
            >
              <Media media={image} size="card" fill sizes={HALF_SIZES} className="object-cover" />
              {!flat && (
                <div
                  aria-hidden="true"
                  className={`absolute inset-0 hidden lg:block ${
                    imageRight ? 'panel-fade-left' : 'panel-fade-right'
                  }`}
                />
              )}
            </div>
          )}
          <div
            className={`relative z-10 ${flat ? '' : 'p-8 sm:p-12'} ${imageRight ? 'lg:order-1' : ''}`}
          >
            {chip && <Chip className="mb-5">{chip}</Chip>}
            <h2 className="text-[28px] leading-9 lg:text-[32px] lg:leading-10">{heading}</h2>
            <hr className="panel-rule my-6" />
            {text && <p className="text-base leading-relaxed text-text-60">{text}</p>}
            {!!bullets?.length && (
              <ul className="mt-6 space-y-3">
                {bullets.map((bullet, i) => (
                  <li key={i} className="flex items-start gap-3 text-[15px] text-text-90">
                    <svg
                      className="mt-1 h-4 w-4 shrink-0 text-brand-fg"
                      viewBox="0 0 16 16"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M3 8.5l3.5 3.5L13 4.5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                    {bullet.text}
                  </li>
                ))}
              </ul>
            )}
            {!!stats?.length && (
              // Parameter box (ui.com): #f4f5f6, 1 px line, radius 4 px, thin lines between.
              <dl className="mt-8 flex divide-x divide-border-12 rounded-sm border border-border-card bg-surface-chip py-3">
                {stats.map((stat, i) => (
                  <div key={i} className="min-w-0 flex-1 px-4">
                    <dd className="font-numbers text-[26px] leading-9 font-semibold text-text-heading">
                      {stat.value}
                    </dd>
                    <dt className="mt-0.5 text-[13px] text-text-60">{stat.label}</dt>
                  </div>
                ))}
              </dl>
            )}
            {link?.label && (
              <CMSLink
                link={link}
                className="mt-8 inline-flex items-center gap-1 text-[15px] font-medium text-brand-fg hover:text-brand-fg-hover"
              >
                {link.label}
                <ChevronRight className="h-4 w-4" />
              </CMSLink>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
