import React from 'react'

import { LinkedText } from '@/components/LinkedText'
import { SectionHeading } from '@/components/ui'
import type { PlanComparisonBlock } from '@/payload-types'

const Cell: React.FC<{ value: string | null | undefined }> = ({ value }) => {
  const v = value?.trim()
  if (!v || v === '—' || v === '–' || v === '-') {
    return <span className="text-text-55">–</span>
  }
  if (v === '✓' || v.toLowerCase() === 'yes') {
    return (
      <svg
        className="inline h-4 w-4 text-brand-fg"
        viewBox="0 0 16 16"
        fill="none"
        aria-label="✓"
        role="img"
      >
        <path
          d="M3 8.5l3.5 3.5L13 4.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    )
  }
  return <span className="text-text-90">{v}</span>
}

export const PlanComparisonComponent: React.FC<PlanComparisonBlock> = ({
  heading,
  text,
  columns,
  groups,
  isVariantComparison,
}) => {
  const cols = columns ?? []

  return (
    <section
      className="container-site py-16 lg:py-24"
      id={isVariantComparison ? 'variants' : undefined}
    >
      <SectionHeading
        heading={heading}
        text={text && <span className="whitespace-pre-line">{text}</span>}
        className="mb-10"
      />
      <div className="overflow-x-auto">
        {/* Two columns fit a phone screen. More columns scroll sideways. */}
        <table
          className={`w-full border-collapse text-sm ${cols.length > 2 ? 'min-w-[640px]' : ''}`}
        >
          <thead>
            <tr className="border-b border-border-12">
              <th className="py-4 pr-4 text-left font-medium text-text-60" scope="col" />
              {cols.map((col, i) => (
                <th
                  key={i}
                  scope="col"
                  className="px-4 py-4 text-center font-heading text-base font-bold text-text-heading"
                >
                  {col.name}
                </th>
              ))}
            </tr>
          </thead>
          {(groups ?? []).map((group, gi) => (
            <tbody key={gi}>
              <tr>
                <th
                  colSpan={cols.length + 1}
                  scope="rowgroup"
                  className="pt-8 pb-3 text-left text-xs font-medium tracking-[0.08em] text-text-55 uppercase"
                >
                  {group.label}
                </th>
              </tr>
              {(group.rows ?? []).map((row, ri) => (
                <tr key={ri} className="border-b border-border-5">
                  <th scope="row" className="py-3.5 pr-4 text-left font-normal text-text-60">
                    <LinkedText
                      text={row.label}
                      link={row.link}
                      className="underline underline-offset-2 hover:text-text-90"
                    />
                  </th>
                  {cols.map((_, ci) => (
                    <td key={ci} className="px-4 py-3.5 text-center">
                      <Cell value={row.values?.[ci]?.value} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  )
}
