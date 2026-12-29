import React from 'react'

import { RichText } from '@/components/RichText'
import { SectionHeading } from '@/components/ui'
import type { FAQAccordionBlock } from '@/payload-types'

/** Native <details> accordion — accessible, zero JS, and crawlable for FAQPage schema. */
export const FAQAccordionComponent: React.FC<FAQAccordionBlock> = ({ heading, faqs }) => {
  const items = (faqs ?? []).filter((f): f is Exclude<typeof f, number> => typeof f !== 'number')
  if (!items.length) return null

  return (
    <section className="container-site py-16 lg:py-24">
      <SectionHeading heading={heading} className="mb-10" />
      <FAQList items={items} />
    </section>
  )
}

type FAQListProps = {
  items: Exclude<NonNullable<FAQAccordionBlock['faqs']>[number], number>[]
}

/**
 * The bare list, reused by SplitSection's FAQ column. After ui.com (f5, issue #109 round 2):
 * rows divided by a thin line, a bold question, a small chevron right, no frames or fills.
 */
export const FAQList: React.FC<FAQListProps> = ({ items }) => (
  <div className="flex flex-col">
    {items.map((faq, i) => (
      <details key={faq.id} open={i === 0} className="group faq-row">
        <summary className="flex min-h-15 cursor-pointer list-none items-center justify-between gap-6 py-[18px] text-left text-lg leading-6 font-bold text-text-heading nav-hover [&::-webkit-details-marker]:hidden">
          {faq.question}
          <svg
            className="h-5 w-5 shrink-0 text-[#808893] transition-transform duration-200 group-open:rotate-180"
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M5 7.5l5 5 5-5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </summary>
        <div className="pb-6">
          <RichText
            data={faq.answer}
            className="prose max-w-none text-text-60 prose-a:text-brand-fg"
          />
        </div>
      </details>
    ))}
  </div>
)
