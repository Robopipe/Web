import React from 'react'

import { CMSLink } from '@/components/CMSLink'
import { Media } from '@/components/Media'
import { RichText } from '@/components/RichText'
import { buttonClasses } from '@/components/ui'
import { DEFAULT_SIZES, gridSizes, HALF_SIZES } from '@/lib/imageSizes'
import type { Media as MediaType, TextMediaBlock } from '@/payload-types'

const linkStyles = [
  buttonClasses({ variant: 'filled', size: 'lg' }),
  buttonClasses({ variant: 'outlined', size: 'lg' }),
]

/** Two or four cards fill two columns. Other counts use three columns from `lg`. */
const columnsFor = (count: number): 2 | 3 => (count === 2 || count === 4 ? 2 : 3)

const gridClasses = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-2 lg:grid-cols-3' } as const

/** A screenshot in a light app window: a title bar with three dots, a border and a shadow. */
const AppWindow: React.FC<{ children: React.ReactNode; className?: string }> = ({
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

type MediaValue = number | MediaType | null | undefined

const Picture: React.FC<{
  media: MediaValue
  frame: TextMediaBlock['mediaStyle']
  sizes: string
}> = ({ media, frame, sizes }) => {
  const image = <Media media={media} size="hero" sizes={sizes} className="block h-auto w-full" />
  if (frame === 'window') return <AppWindow>{image}</AppWindow>
  if (frame === 'shadow') {
    return <div className="overflow-hidden rounded-lg shadow-lift">{image}</div>
  }
  return image
}

const hasMedia = (media: MediaValue): media is MediaType =>
  Boolean(media) && typeof media !== 'number'

/**
 * Content section at the standard container width (issue #69). See the block config for
 * the layouts. The text column stays at most `max-w-3xl`, so lines keep a readable length.
 */
export const TextMediaComponent: React.FC<TextMediaBlock> = ({
  heading,
  content,
  links,
  media,
  mediaMobile,
  mediaPosition,
  mediaStyle,
  items,
  itemsStyle,
  background,
}) => {
  const picture = hasMedia(media)
  const position = picture ? (mediaPosition ?? 'right') : null
  const beside = position === 'left' || position === 'right'
  const cards = items ?? []
  const steps = itemsStyle === 'steps'
  const columns = columnsFor(cards.length)
  const List = steps ? 'ol' : 'ul'
  // Card titles sit one level below the section heading.
  const ItemHeading = heading ? 'h3' : 'h2'

  // Text only: the heading stands left of the text, so the section uses the container width.
  const aside = !picture && Boolean(content)

  const title = heading && (
    <h2 className="text-[28px] leading-9 tracking-[-0.01em] lg:text-[32px] lg:leading-10">
      {heading}
    </h2>
  )
  const body = (
    <>
      {content && (
        // The first paragraph or list starts at the top of its column.
        <div className={`[&>div>:first-child]:mt-0 ${heading && !aside ? 'mt-6' : ''}`}>
          <RichText data={content} />
        </div>
      )}
      {!!links?.length && (
        <div className="mt-8 flex flex-wrap gap-3">
          {links.map((row, i) => (
            <CMSLink key={row.id ?? i} link={row.link} className={linkStyles[i] ?? linkStyles[1]} />
          ))}
        </div>
      )}
    </>
  )

  let top: React.ReactNode
  if (beside) {
    top = (
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className={position === 'right' ? 'lg:order-1' : 'lg:order-2'}>
          {title}
          {body}
        </div>
        <div className={position === 'right' ? 'lg:order-2' : 'lg:order-1'}>
          <Picture media={media} frame={mediaStyle} sizes={HALF_SIZES} />
        </div>
      </div>
    )
  } else if (aside) {
    top = (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
        <div>{title}</div>
        <div className="max-w-3xl">{body}</div>
      </div>
    )
  } else {
    top = (
      <div className="max-w-3xl">
        {title}
        {body}
      </div>
    )
  }

  return (
    <section
      className={background === 'tinted' ? 'bg-surface-3' : 'bg-surface-page'}
      data-block="text-media"
    >
      <div className="container-site py-16 lg:py-20">
        {top}

        {position === 'wide' &&
          (hasMedia(mediaMobile) ? (
            // A phone shows the column version of the diagram, wider screens the row version.
            <figure className="mt-10" data-media="wide">
              <div className="sm:hidden" data-media-version="mobile">
                <Picture media={mediaMobile} frame={mediaStyle} sizes="100vw" />
              </div>
              <div className="hidden sm:block">
                <Picture media={media} frame={mediaStyle} sizes={DEFAULT_SIZES} />
              </div>
            </figure>
          ) : (
            // Without a phone version a diagram keeps a legible size: it scrolls sideways.
            <figure className="mt-10 overflow-x-auto" data-media="wide">
              <div className="min-w-[40rem]">
                <Picture media={media} frame={mediaStyle} sizes={DEFAULT_SIZES} />
              </div>
            </figure>
          ))}

        {cards.length > 0 && (
          <List className={`mt-12 grid gap-6 ${gridClasses[columns]}`} data-items={itemsStyle}>
            {cards.map((item, i) => (
              <li
                key={item.id ?? i}
                className="flex flex-col overflow-hidden rounded-lg border border-border-12 bg-white"
              >
                {hasMedia(item.image) && (
                  <div className="border-b border-border-12 bg-surface-3">
                    <Media
                      media={item.image}
                      size="card"
                      sizes={gridSizes(columns, 24)}
                      className="block aspect-16/10 h-auto w-full object-cover object-top"
                    />
                  </div>
                )}
                <div className="p-6">
                  <div className="flex items-start gap-3">
                    {steps && (
                      <span
                        aria-hidden="true"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-brand-tint text-sm font-semibold text-brand-fg"
                      >
                        {i + 1}
                      </span>
                    )}
                    <ItemHeading className="pt-0.5 text-lg leading-7 font-semibold tracking-normal">
                      {item.title}
                    </ItemHeading>
                  </div>
                  {item.text && (
                    <p className="mt-3 text-[15px] leading-relaxed text-text-60">{item.text}</p>
                  )}
                </div>
              </li>
            ))}
          </List>
        )}
      </div>
    </section>
  )
}
