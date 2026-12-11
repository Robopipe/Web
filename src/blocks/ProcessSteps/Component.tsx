import React from 'react'

import { CMSLink } from '@/components/CMSLink'
import { Media } from '@/components/Media'
import { buttonClasses, SectionHeading } from '@/components/ui'
import { HALF_SIZES } from '@/lib/imageSizes'
import type { ProcessStepsBlock } from '@/payload-types'

export const ProcessStepsComponent: React.FC<ProcessStepsBlock> = ({
  heading,
  text,
  image,
  steps,
  cta,
  stats,
}) => (
  <section className="bg-surface-dark">
    <div className="container-site py-16 lg:py-24">
      <SectionHeading heading={heading} text={text} dark className="mb-14" />

      <div className="grid items-center gap-10 lg:grid-cols-2">
        {image && typeof image !== 'number' && (
          <div className="min-h-[320px] overflow-hidden rounded-lg">
            <Media
              media={image}
              size="card"
              sizes={HALF_SIZES}
              className="h-full w-full object-cover"
              fill={false}
            />
          </div>
        )}
        <div className="flex flex-col gap-8">
          {(steps ?? []).map((step, i) => (
            <div key={i} className="flex gap-5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand font-numbers text-base font-semibold text-brand-ink">
                {i + 1}
              </div>
              <div>
                <h3 className="text-xl leading-7 font-semibold tracking-normal text-text-invert">
                  {step.title}
                </h3>
                {step.text && (
                  <p className="mt-1.5 text-sm leading-relaxed text-text-invert-60">{step.text}</p>
                )}
              </div>
            </div>
          ))}
          {cta?.link?.label && (
            <div>
              <CMSLink link={cta.link} className={buttonClasses()} />
            </div>
          )}
        </div>
      </div>

      {!!stats?.length && (
        <dl className="mt-14 grid grid-cols-2 gap-8 border-t border-border-invert-12 pt-10 text-center sm:grid-cols-3 lg:grid-cols-5">
          {stats.map((item, i) => (
            <div key={i}>
              <dd className="font-numbers text-[40px] leading-12 font-semibold text-text-invert">
                {item.value}
              </dd>
              <dt className="mt-1 text-[13px] text-text-invert-60">{item.label}</dt>
            </div>
          ))}
        </dl>
      )}
    </div>
  </section>
)
