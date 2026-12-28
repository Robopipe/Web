import React from 'react'

/**
 * Design-system primitives shared across blocks and chrome.
 * Styling follows tokens/semantic.css of the Robopipe design system.
 */

type ButtonOptions = {
  variant?: 'filled' | 'outlined' | 'outlined-dark'
  /** `nav`: 44 px tall, for the header (issue #70). */
  size?: 'md' | 'lg' | 'nav'
  className?: string
}

export const buttonClasses = ({
  variant = 'filled',
  size = 'md',
  className,
}: ButtonOptions = {}): string => {
  const base =
    'inline-flex items-center justify-center rounded-control font-semibold transition-colors whitespace-nowrap'
  const sizes = {
    md: 'h-10 px-5 text-[15px]',
    lg: 'h-12 px-6 text-base',
    nav: 'h-11 px-4 text-[15px] xl:px-5',
  }
  const variants = {
    filled: 'bg-brand text-brand-ink hover:bg-brand-hover',
    outlined: 'border border-border-12 text-text-90 hover:bg-surface-3',
    'outlined-dark': 'border border-border-invert-12 text-text-invert hover:bg-white/10',
  }
  return [base, sizes[size], variants[variant], className].filter(Boolean).join(' ')
}

type ChipProps = {
  children: React.ReactNode
  className?: string
}

/** Lime-tint pill used for eyebrows and category tags. */
export const Chip: React.FC<ChipProps> = ({ children, className }) => (
  <span
    className={[
      'inline-flex items-center rounded-full bg-brand-tint px-3 py-1 text-[13px] font-medium text-brand-fg',
      className,
    ]
      .filter(Boolean)
      .join(' ')}
  >
    {children}
  </span>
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
