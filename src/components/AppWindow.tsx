import React from 'react'

/** A screenshot in a light app window: a title bar with three dots, a border and a shadow. */
export const AppWindow: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <div
    className={`overflow-hidden rounded-lg border border-border-12 bg-white shadow-lift ${className}`}
    data-frame="window"
  >
    <div className="flex h-6 items-center gap-1.5 border-b border-border-12 bg-surface-3 px-3 sm:h-7">
      {[0, 1, 2].map((dot) => (
        <span key={dot} className="h-2 w-2 rounded-full bg-surface-12 sm:h-2.5 sm:w-2.5" />
      ))}
    </div>
    {children}
  </div>
)
