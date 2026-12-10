import type { ContactFormBlock, Page } from '@/payload-types'

type Block = NonNullable<Page['layout']>[number]

/** Heading and text of a page ending: they stand beside the inquiry form. */
export type EndingCopy = { heading: string; text: string; microcopy?: string | null }

/** Block id of the ending the template adds. Block ids from Payload are ObjectId strings. */
export const PAGE_ENDING_ID = 'page-ending'

/** The page ending (issue #69, point 12): the white section with the inquiry form. */
export const endingBlock = (copy: EndingCopy): ContactFormBlock => ({
  id: PAGE_ENDING_ID,
  blockType: 'contactForm',
  heading: copy.heading,
  text: copy.text,
  microcopy: copy.microcopy ?? null,
  showSidebar: false,
})

/**
 * The layout of a page that ends with the inquiry form (issue #69, points 12 and 18). Every page
 * except the home page and the contact page ends like this, the legal pages too, and the dark
 * footer follows at once.
 *
 * - The dark call to action (`ctaBanner`) at the end of the layout is not shown. Its heading and
 *   text move beside the form, so the page keeps its own words.
 * - A form with contact details (`showSidebar`, the contact page) stays as it is.
 * - A form without the sidebar moves to the end. Without its own text it gets the text of the
 *   removed call to action, or `fallback`.
 * - A page without a form gets one at the end.
 * - A page never shows two inquiry forms: only the last form stays.
 *
 * The function does not change the stored content: an editor still sees the blocks in the admin.
 */
export const withPageEnding = (layout: Block[], fallback: EndingCopy): Block[] => {
  let end = layout.length
  while (end > 0 && layout[end - 1].blockType === 'ctaBanner') end -= 1
  const banner = layout[end] as Extract<Block, { blockType: 'ctaBanner' }> | undefined
  const body = layout.slice(0, end)
  const copy: EndingCopy = {
    heading: banner?.heading || fallback.heading,
    text: banner?.text || fallback.text,
    microcopy: fallback.microcopy,
  }

  const forms = body.filter((block) => block.blockType === 'contactForm')
  const withSidebar = forms.find((form) => form.showSidebar !== false)
  if (withSidebar) {
    return body.filter((block) => block.blockType !== 'contactForm' || block === withSidebar)
  }

  const form = forms.at(-1)
  const rest = body.filter((block) => block.blockType !== 'contactForm')
  if (!form) return [...rest, endingBlock(copy)]

  const ending: ContactFormBlock = form.text
    ? form
    : {
        ...form,
        heading: copy.heading,
        text: copy.text,
        microcopy: form.microcopy || copy.microcopy,
      }
  return [...rest, ending]
}
