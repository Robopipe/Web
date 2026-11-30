import React from 'react'

import { CMSLink } from '@/components/CMSLink'
import { Icon, iconData, type IconName } from '@/components/icons'
import { Media } from '@/components/Media'
import { gridSizes } from '@/lib/imageSizes'
import type { FeatureGridBlock } from '@/payload-types'

const columnClasses: Record<string, string> = {
  '2': 'sm:grid-cols-2',
  '3': 'sm:grid-cols-2 lg:grid-cols-3',
  '4': 'sm:grid-cols-2 lg:grid-cols-4',
}

/** Card image widths for the same grids (`gap-6` is 24 px). */
const columnSizes: Record<string, string> = {
  '2': gridSizes(2, 24),
  '3': gridSizes(3, 24),
  '4': gridSizes(4, 24),
}

export const FeatureGridComponent: React.FC<FeatureGridBlock> = ({
  heading,
  text,
  background,
  columns,
  features,
}) => {
  const dark = background === 'dark'
  // Feature titles sit one level below the section heading, or below the page h1 without one.
  const FeatureHeading = heading ? 'h3' : 'h2'

  return (
    <section className={dark ? 'bg-surface-dark' : 'bg-surface-page'}>
      <div className="container-site py-16 lg:py-24">
        {(heading || text) && (
          <div className="mx-auto mb-12 max-w-2xl text-center">
            {heading && <h2 className={dark ? 'text-text-invert' : undefined}>{heading}</h2>}
            {text && (
              <p className={`mt-4 text-lg ${dark ? 'text-text-invert-60' : 'text-text-60'}`}>
                {text}
              </p>
            )}
          </div>
        )}
        <div className={`grid gap-6 ${columnClasses[columns ?? '3']}`}>
          {(features ?? []).map((feature, i) => {
            const icon =
              feature.icon && feature.icon in iconData ? (feature.icon as IconName) : null
            const framed = feature.imageStyle === 'framed'
            const hasImage = feature.image && typeof feature.image !== 'number'
            const points = feature.points ?? []
            const hasPoints = points.length > 0
            const linkClasses = `underline underline-offset-2 wrap-anywhere ${
              dark ? 'text-brand hover:text-text-invert' : 'text-brand-fg hover:text-brand-fg-hover'
            }`

            return (
              <div
                key={i}
                className={
                  dark
                    ? 'rounded-lg p-2'
                    : 'overflow-hidden rounded-lg border border-border-12 bg-white'
                }
              >
                {hasImage && (
                  <div
                    className={
                      framed
                        ? 'flex aspect-16/10 items-center justify-center bg-linear-160 from-gray-800 to-gray-950 p-6'
                        : 'aspect-16/10 overflow-hidden'
                    }
                  >
                    <Media
                      media={feature.image}
                      size="card"
                      sizes={columnSizes[columns ?? '3']}
                      className={
                        framed
                          ? 'max-h-full w-auto max-w-[85%] rounded-[6px] shadow-lift'
                          : 'h-full w-full object-cover'
                      }
                    />
                  </div>
                )}
                <div className={hasImage ? 'p-6' : dark ? '' : 'p-6'}>
                  {icon && (
                    <div
                      className={`mb-4 flex h-10 w-10 items-center justify-center rounded-sm bg-brand-tint ${
                        dark ? 'text-brand' : 'text-brand-fg'
                      }`}
                    >
                      <Icon name={icon} size={22} />
                    </div>
                  )}
                  <FeatureHeading
                    className={`text-xl leading-7 font-semibold tracking-normal ${dark ? 'text-text-invert' : ''}`}
                  >
                    {feature.title}
                  </FeatureHeading>
                  {(feature.text || (feature.link?.label && !hasPoints)) && (
                    <p
                      className={`mt-2 text-sm leading-relaxed ${
                        dark ? 'text-text-invert-60' : 'text-text-60'
                      }`}
                    >
                      {feature.text}
                      {feature.link?.label && !hasPoints && (
                        <>
                          {feature.text ? ' ' : null}
                          <CMSLink link={feature.link} className={linkClasses} />
                        </>
                      )}
                    </p>
                  )}
                  {/* Card with facts (issue #69): the facts, then the link on its own line. */}
                  {hasPoints && (
                    <ul
                      className={`mt-4 space-y-2 text-sm ${dark ? 'text-text-invert' : 'text-text-90'}`}
                    >
                      {points.map((point, pi) => (
                        <li key={point.id ?? pi} className="flex items-start gap-2">
                          <svg
                            viewBox="0 0 16 16"
                            fill="none"
                            aria-hidden="true"
                            className={`mt-0.5 h-4 w-4 shrink-0 ${dark ? 'text-brand' : 'text-brand-fg'}`}
                          >
                            <path
                              d="M3 8.5l3.5 3.5L13 4.5"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                            />
                          </svg>
                          <span>{point.text}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {hasPoints && feature.link?.label && (
                    <p className="mt-4 text-sm font-medium">
                      <CMSLink link={feature.link} className={linkClasses} />
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
