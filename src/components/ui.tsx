import React from 'react'

/**
 * Design-system primitives shared across blocks and chrome.
 * Styling follows tokens/semantic.css of the Robopipe design system.
 */

type ButtonOptions = {
  variant?: 'filled' | 'outlined' | 'outlined-dark'
  /** `nav`: 40 px tall, for the header (issue #70, #109). */
  size?: 'md' | 'lg' | 'nav'
  className?: string
}

export const buttonClasses = ({
  variant = 'filled',
  size = 'md',
  className,
}: ButtonOptions = {}): string => {
  const base =
    'inline-flex items-center justify-center rounded-sm font-medium transition-colors whitespace-nowrap'
  const sizes = {
    md: 'h-10 px-4 text-sm',
    lg: 'h-11 px-5 text-[15px]',
    nav: 'h-10 px-4 text-sm xl:px-5',
  }
  const variants = {
    filled: 'bg-brand text-brand-ink hover:bg-brand-hover',
    // Thin grey line after ui.com (issue #109, round 2). The line darkens under the pointer.
    outlined:
      'border border-border-12 bg-white text-text-90 hover:border-border-hover hover:bg-surface-3',
    'outlined-dark': 'border border-border-invert-12 text-text-invert hover:bg-white/10',
  }
  return [base, sizes[size], variants[variant], className].filter(Boolean).join(' ')
}

type ChipProps = {
  children: React.ReactNode
  className?: string
}

/** Small grey label with a thin line (ui.com, issue #109 round 2): eyebrows and categories. */
export const Chip: React.FC<ChipProps> = ({ children, className }) => (
  <span className={['label-tag', className].filter(Boolean).join(' ')}>{children}</span>
)

/** Chevron "›" of links and arrow buttons (ui.com "Learn More ›"). */
export const ChevronRight: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className ?? 'h-4 w-4'}>
    <path
      d="M6.5 3.5L11 8l-4.5 4.5"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

/**
 * Round dark arrow button in the corner of a link tile (ui.com/switching, issue #109 round 2).
 * The tile itself is the link, so the button is decoration for assistive technology.
 */
export const TileArrow: React.FC<{ className?: string }> = ({ className }) => (
  <span aria-hidden="true" className={['tile-arrow', className].filter(Boolean).join(' ')}>
    <ChevronRight className="ml-px h-3.5 w-3.5" />
  </span>
)

/**
 * Last row of a link tile: a small note left ("Read more"), the round arrow right. The tile
 * needs the class `group`, so that the arrow darkens under the pointer.
 */
export const TileFooter: React.FC<{ label?: string | null; className?: string }> = ({
  label,
  className,
}) => (
  <div className={['flex items-end justify-between gap-3', className].filter(Boolean).join(' ')}>
    <span className="text-[13px] leading-5 text-text-55">{label}</span>
    <TileArrow className="group-hover:bg-black" />
  </div>
)

/** Small uppercase label above logo strips and similar rows. */
export const Eyebrow: React.FC<ChipProps> = ({ children, className }) => (
  <p
    className={['text-xs font-medium uppercase tracking-[0.08em] text-text-55', className]
      .filter(Boolean)
      .join(' ')}
  >
    {children}
  </p>
)

type SectionHeadingProps = {
  heading?: string | null
  /** Intro sentence under the heading. */
  text?: React.ReactNode
  /** Intro as rich text (block content), in place of `text`. */
  children?: React.ReactNode
  /** Dark section: light text. */
  dark?: boolean
  /** Space under the heading. Default `mb-12`. */
  className?: string
}

/**
 * Section heading and its intro sentence, centred in a narrower column above the content, as
 * on the home page. Every section heading on the site uses it (Filip 11. 12. 2026, issue #69).
 * The content under it keeps the width of `container-site`.
 */
export const SectionHeading: React.FC<SectionHeadingProps> = ({
  heading,
  text,
  dark = false,
  className = 'mb-12',
  children,
}) => {
  if (!heading && !text && !children) return null
  return (
    <div className={`mx-auto max-w-2xl text-center ${className}`} data-section-heading="">
      {heading && <h2 className={dark ? 'text-text-invert' : undefined}>{heading}</h2>}
      {text && (
        <p
          className={`${heading ? 'mt-4 ' : ''}text-lg ${dark ? 'text-text-invert-60' : 'text-text-60'}`}
        >
          {text}
        </p>
      )}
      {children && (
        <div
          className={`${heading ? 'mt-4 ' : ''}text-lg ${dark ? 'text-text-invert-60' : 'text-text-60'}`}
        >
          {children}
        </div>
      )}
    </div>
  )
}
