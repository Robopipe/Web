import React from 'react'

import { AppWindow } from '@/components/AppWindow'
import { CMSLink } from '@/components/CMSLink'
import { Media } from '@/components/Media'
import { RichText } from '@/components/RichText'
import { buttonClasses, ChevronRight, SectionHeading } from '@/components/ui'
import { DEFAULT_SIZES, gridSizes, HALF_SIZES } from '@/lib/imageSizes'
import type { Media as MediaType, TextMediaBlock } from '@/payload-types'

const linkStyles = [
  buttonClasses({ variant: 'filled', size: 'lg' }),
  buttonClasses({ variant: 'outlined', size: 'lg' }),
]

/** Two or four cards fill two columns. Other counts use three columns from `lg`. */
const columnsFor = (count: number): 2 | 3 => (count === 2 || count === 4 ? 2 : 3)

const gridClasses = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-2 lg:grid-cols-3' } as const

type MediaValue = number | MediaType | null | undefined

const Picture: React.FC<{
  media: MediaValue
  frame: TextMediaBlock['mediaStyle']
  sizes: string
}> = ({ media, frame, sizes }) => {
  const image = <Media media={media} size="hero" sizes={sizes} className="block h-auto w-full" />
  if (frame === 'window') return <AppWindow>{image}</AppWindow>
  // The stored value keeps its name. Since issue #106 the site has no shadows: a 1 px border.
  if (frame === 'shadow') {
    return <div className="overflow-hidden rounded-lg">{image}</div>
  }
  return image
}

const hasMedia = (media: MediaValue): media is MediaType =>
  Boolean(media) && typeof media !== 'number'

/** Content of one paragraph: an intro sentence, not body text. */
const isSingleParagraph = (content: TextMediaBlock['content']): boolean => {
  const children = content?.root?.children ?? []
  return children.length === 1 && children[0]?.type === 'paragraph'
}

/**
 * Content section at the standard container width (issue #69). See the block config for
 * the layouts. The text uses the full container width, like every other section (Filip 11. 12.).
 * The section heading stands centred above the content, except beside a picture.
 */
export const TextMediaComponent: React.FC<TextMediaBlock & { flat?: boolean }> = ({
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
  flat = false,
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

  // Section heading (Filip 11. 12.): centred in a narrower column, as on the home page. Only a
  // heading beside a picture stays in its column. One paragraph above cards or a wide picture is
  // the intro sentence of the heading. Other text keeps the full container width.
  const intro =
    !beside &&
    Boolean(content) &&
    isSingleParagraph(content) &&
    (cards.length > 0 || position === 'wide')
  // Buttons follow the text: centred under a centred heading, else at the start of the column.
  const centredLinks = !beside && (!content || intro)
  const linkRow = !!links?.length && (
    <div className={`mt-8 flex flex-wrap gap-3 ${centredLinks ? 'justify-center' : ''}`}>
      {links.map((row, i) => (
        <CMSLink key={row.id ?? i} link={row.link} className={linkStyles[i] ?? linkStyles[1]} />
      ))}
    </div>
  )

  let top: React.ReactNode
  if (beside) {
    // Large panel after ui.com/integrations (f6, issue #109 round 2): a light grey gradient,
    // the heading with a thin rule under it, grey text, the first link as the lime button and
    // further links as brand-coloured text links with a chevron. A photo fills the outer half
    // and fades into the grey. A screenshot or a drawing keeps its whole frame.
    const photo = mediaStyle === 'shadow'
    const textOrder = position === 'right' ? 'lg:order-1' : 'lg:order-2'
    const mediaOrder = position === 'right' ? 'lg:order-2' : 'lg:order-1'
    const text = (
      <>
        {heading && (
          <>
            <h2 className="text-[28px] leading-9 tracking-[-0.02em] lg:text-[30px] lg:leading-10">
              {heading}
            </h2>
            <hr className="panel-rule my-6" />
          </>
        )}
        {content && (
          // The first paragraph or list starts at the top of its column.
          <div className="text-text-60 [&>div>:first-child]:mt-0">
            <RichText data={content} />
          </div>
        )}
        {!!links?.length && (
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            {links.map((row, i) =>
              i === 0 ? (
                <CMSLink key={row.id ?? i} link={row.link} className={linkStyles[0]} />
              ) : (
                <CMSLink
                  key={row.id ?? i}
                  link={row.link}
                  className="inline-flex items-center gap-1 text-[15px] font-medium text-brand-fg hover:text-brand-fg-hover"
                >
                  {row.link.label}
                  <ChevronRight className="h-4 w-4" />
                </CMSLink>
              ),
            )}
          </div>
        )}
      </>
    )
    top = flat ? (
      // Flat variant (panel rule, issue #109 round 3): the same grid on the white page, no
      // frame, no shadow, no gradient. The picture has the panel radius of 16 px.
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16" data-flat="">
        <div className={textOrder}>{text}</div>
        <div className={mediaOrder}>
          {mediaStyle === 'window' ? (
            <Picture media={media} frame={mediaStyle} sizes={HALF_SIZES} />
          ) : (
            <div className="overflow-hidden rounded-xl">
              <Picture media={media} frame="plain" sizes={HALF_SIZES} />
            </div>
          )}
        </div>
      </div>
    ) : (
      <div className="surface-panel overflow-hidden" data-panel="">
        <div className="grid lg:grid-cols-2">
          <div className={`relative z-10 p-8 sm:p-12 ${textOrder}`}>{text}</div>
          {photo ? (
            <div className={`relative min-h-72 ${mediaOrder}`}>
              <Media media={media} size="hero" fill sizes={HALF_SIZES} className="object-cover" />
              <div
                aria-hidden="true"
                className={`absolute inset-0 hidden lg:block ${
                  position === 'right' ? 'panel-fade-left' : 'panel-fade-right'
                }`}
              />
            </div>
          ) : (
            <div
              className={`flex items-center px-8 pb-8 sm:px-12 sm:pb-12 lg:py-12 ${
                position === 'right' ? 'lg:pl-0' : 'lg:pr-0'
              } ${mediaOrder}`}
            >
              <div className="w-full">
                <Picture media={media} frame={mediaStyle} sizes={HALF_SIZES} />
              </div>
            </div>
          )}
        </div>
      </div>
    )
  } else {
    const body = content && !intro && (
      <div className="[&>div>:first-child]:mt-0">
        <RichText data={content} />
      </div>
    )
    top = (
      <>
        <SectionHeading heading={heading} className={body ? 'mb-10' : 'mb-0'}>
          {intro && (
            <RichText
              data={content}
              className="[&_a]:text-brand-fg [&_a]:underline [&_a]:underline-offset-2 [&_p]:m-0"
            />
          )}
        </SectionHeading>
        {body}
        {linkRow}
      </>
    )
  }

  return (
    <section
      // Panel rule (issue #109 round 3): a section beside a picture is a panel or flat. Both
      // stay on the white page, never on the grey strip.
      className={background === 'tinted' && !beside ? 'bg-surface-3' : 'bg-surface-page'}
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
              <li key={item.id ?? i} className="surface-card flex flex-col overflow-hidden">
                {hasMedia(item.image) && (
                  <div>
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
