'use client'

import React, { useId, useState } from 'react'

/**
 * Segmented switch after ui.com/wifi (f4, issue #109 round 2): on a phone the comparison shows
 * the label column and one tier. The switch picks the tier. From `md` the switch is hidden and
 * the table shows every tier. Cells carry `data-col`, the style below hides the other columns.
 */
export const TierPicker: React.FC<{
  columns: string[]
  label: string
  initial?: number
  children: React.ReactNode
}> = ({ columns, label, initial = 0, children }) => {
  const [selected, setSelected] = useState(initial)
  const scope = `tier-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

  return (
    <div id={scope}>
      <style>{`@media (max-width: 767.98px) { #${scope} [data-col]:not([data-col="${selected}"]) { display: none; } }`}</style>
      <div className="mb-6 flex justify-center md:hidden">
        <div className="seg max-w-full flex-wrap justify-center" role="group" aria-label={label}>
          {columns.map((name, i) => (
            <button
              key={i}
              type="button"
              className="seg-item"
              aria-pressed={selected === i}
              aria-current={selected === i ? 'true' : undefined}
              onClick={() => setSelected(i)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      {children}
    </div>
  )
}
