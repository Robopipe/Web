import React from 'react'

import { LinkedText } from '@/components/LinkedText'
import { SectionHeading } from '@/components/ui'
import type { PlanComparisonBlock } from '@/payload-types'

import { TierPicker } from './TierPicker'

type Group = NonNullable<PlanComparisonBlock['groups']>[number]
type Row = NonNullable<Group['rows']>[number]

/**
 * Width of the label column when an add-on block sits under the table, so the columns align
 * from `md`. Narrower on a phone, where the label column stays in place during the scroll.
 */
const LABEL_COL = 'w-[26%] md:w-[32%]'

const Cell: React.FC<{ value: string | null | undefined }> = ({ value }) => {
  const v = value?.trim()
  // Dash and tick as icons, as in the spec table of ui.com (f1, issue #109 round 2).
  if (!v || v === '—' || v === '–' || v === '-') {
    return (
      <svg
        className="inline h-4 w-4 text-text-60"
        viewBox="0 0 16 16"
        fill="none"
        aria-label="–"
        role="img"
      >
        <path d="M3.5 8h9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    )
  }
  if (v === '✓' || v.toLowerCase() === 'yes') {
    return (
      <svg
        className="inline h-5 w-5 text-text-90"
        viewBox="0 0 16 16"
        fill="none"
        aria-label="✓"
        role="img"
      >
        <path
          d="M3 8.5l3.5 3.5L13 4.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  }
  return <span className="text-text-60">{v}</span>
}

const RowLabel: React.FC<{ row: Row; strong?: boolean }> = ({ row, strong }) => (
  <>
    <span className={strong ? 'font-bold text-text-60' : undefined}>
      <LinkedText
        text={row.label}
        link={row.link}
        className="underline underline-offset-2 hover:text-text-90"
      />
    </span>
    {row.note && <span className="mt-1 block text-[13px] text-text-55">{row.note}</span>}
  </>
)

const ColGroup: React.FC<{ columns: number }> = ({ columns }) => (
  <colgroup>
    <col className={LABEL_COL} />
    {Array.from({ length: columns }, (_, i) => (
      <col key={i} data-col={i} />
    ))}
  </colgroup>
)

/**
 * Add-on groups (issue #86): a grey block under the table, as in the catalogue PDF. From `md`
 * the block is a table with the columns of the comparison. On a phone it is a list of
 * tier and value, so it reads without a sideways scroll.
 */
const AddonBlock: React.FC<{ group: Group; columns: string[] }> = ({ group, columns }) => (
  <div className="mt-10" data-testid="plan-addon">
    <h3 className="pb-3 text-xs font-medium tracking-[0.08em] text-text-55 uppercase">
      {group.label}
    </h3>
    <table className="spec-table hidden w-full table-fixed border-t border-line text-sm md:table">
      <ColGroup columns={columns.length} />
      <tbody>
        {(group.rows ?? []).map((row, ri) => (
          <tr key={ri}>
            <th scope="row" className="pr-4 text-left align-middle font-normal">
              <RowLabel row={row} strong />
            </th>
            {columns.map((_, ci) => (
              <td key={ci} data-col={ci} className="px-4 text-center align-middle">
                <Cell value={row.values?.[ci]?.value} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    <div className="space-y-6 text-sm md:hidden">
      {(group.rows ?? []).map((row, ri) => (
        <div key={ri}>
          <p>
            <RowLabel row={row} strong />
          </p>
          <dl className="mt-3 divide-y divide-line border-y border-line">
            {columns.map((column, ci) => (
              <div key={ci} data-col={ci} className="flex justify-between gap-4 py-3">
                <dt className="font-medium text-text-heading">{column}</dt>
                <dd className="text-right">
                  <Cell value={row.values?.[ci]?.value} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  </div>
)

export const PlanComparisonComponent: React.FC<PlanComparisonBlock> = ({
  heading,
  text,
  columns,
  groups,
  isVariantComparison,
}) => {
  const cols = columns ?? []
  const main = (groups ?? []).filter((group) => !group.addon)
  const addons = (groups ?? []).filter((group) => group.addon)
  // The label column stays in place while the tier columns scroll sideways on a phone.
  const sticky = cols.length > 2 ? 'sticky left-0 z-10 bg-white' : ''
  // More than two tiers: on a phone a segmented switch picks one tier (TierPicker).
  const picker = cols.length > 2

  const comparison = (
    <>
      <div className="overflow-x-auto">
        {/* Two columns fit a phone screen. More columns scroll sideways. */}
        <table
          className={`spec-table w-full text-sm ${picker ? 'md:min-w-[640px]' : ''} ${
            addons.length ? (picker ? 'md:table-fixed' : 'table-fixed') : ''
          }`}
        >
          {addons.length > 0 && <ColGroup columns={cols.length} />}
          <thead>
            <tr>
              <th
                className={`pr-4 text-left font-medium text-text-60 ${sticky} ${picker ? 'max-md:w-1/2' : ''}`}
                scope="col"
              />
              {cols.map((col, i) => (
                <th
                  key={i}
                  data-col={i}
                  scope="col"
                  className="px-4 text-center font-heading text-base font-bold text-text-heading"
                >
                  {col.name}
                </th>
              ))}
            </tr>
          </thead>
          {main.map((group, gi) => (
            <tbody key={gi}>
              <tr>
                <th
                  colSpan={cols.length + 1}
                  scope="rowgroup"
                  className="pt-8 text-left text-xs font-medium tracking-[0.08em] text-text-55 uppercase"
                >
                  <span className="sticky left-0">{group.label}</span>
                </th>
              </tr>
              {(group.rows ?? []).map((row, ri) => (
                <tr key={ri}>
                  <th scope="row" className={`pr-4 text-left font-normal ${sticky}`}>
                    <RowLabel row={row} strong />
                  </th>
                  {cols.map((_, ci) => (
                    <td key={ci} data-col={ci} className="px-4 text-center">
                      <Cell value={row.values?.[ci]?.value} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      {addons.map((group, gi) => (
        <AddonBlock key={gi} group={group} columns={cols.map((col) => col.name)} />
      ))}
    </>
  )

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
      {picker ? (
        <TierPicker columns={cols.map((col) => col.name)} label={heading || 'Tarif'}>
          {comparison}
        </TierPicker>
      ) : (
        comparison
      )}
    </section>
  )
}
