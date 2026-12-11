import { describe, expect, it } from 'vitest'

import { focalStyle } from '@/components/Media'
import { PAGE_ENDING_ID, withPageEnding } from '@/lib/pageEnding'
import type { Page } from '@/payload-types'

type Block = NonNullable<Page['layout']>[number]

const fallback = { heading: 'Try it', text: 'Book a demo.', microcopy: 'First step.' }
const hero = { id: 'h', blockType: 'hero', heading: 'Hero' } as Block
const faq = { id: 'f', blockType: 'faqAccordion' } as Block
const banner = {
  id: 'c',
  blockType: 'ctaBanner',
  heading: 'Count parts on your packs',
  text: 'Book a 30-minute demo.',
} as Block
const form = (extra: Partial<Extract<Block, { blockType: 'contactForm' }>> = {}) =>
  ({ id: 'cf', blockType: 'contactForm', heading: 'Send us a message', ...extra }) as Block

const last = (layout: Block[]) => layout.at(-1) as Extract<Block, { blockType: 'contactForm' }>
const types = (layout: Block[]) => layout.map((block) => block.blockType)

/** Issue #69, points 12 and 18: every page except home and contact ends with the inquiry form. */
describe('withPageEnding', () => {
  it('moves the dark call to action beside the form of a solution page', () => {
    const layout = withPageEnding([hero, faq, form({ showSidebar: false }), banner], fallback)
    expect(types(layout)).toEqual(['hero', 'faqAccordion', 'contactForm'])
    expect(last(layout)).toMatchObject({
      id: 'cf',
      heading: 'Count parts on your packs',
      text: 'Book a 30-minute demo.',
      showSidebar: false,
    })
  })

  it('adds the form to a page without one (pricing, industries)', () => {
    const layout = withPageEnding([hero, faq, banner], fallback)
    expect(types(layout)).toEqual(['hero', 'faqAccordion', 'contactForm'])
    expect(last(layout)).toMatchObject({
      id: PAGE_ENDING_ID,
      heading: 'Count parts on your packs',
      text: 'Book a 30-minute demo.',
      microcopy: 'First step.',
      showSidebar: false,
    })
  })

  it('uses the fallback copy without a call to action', () => {
    expect(last(withPageEnding([hero], fallback))).toMatchObject({
      heading: 'Try it',
      text: 'Book a demo.',
    })
  })

  it('keeps a form with its own text (Robopipe Vision) and moves it to the end', () => {
    const own = form({ showSidebar: false, text: 'Own words' })
    const layout = withPageEnding([hero, own, faq, banner], fallback)
    expect(types(layout)).toEqual(['hero', 'faqAccordion', 'contactForm'])
    expect(last(layout)).toBe(own)
  })

  it('keeps the contact page form with its contact details', () => {
    const contact = form()
    expect(withPageEnding([hero, contact], fallback)).toEqual([hero, contact])
    expect(withPageEnding([hero, contact, banner], fallback)).toEqual([hero, contact])
  })

  it('keeps only one inquiry form on a page (point 18)', () => {
    const first = form({ id: 'cf1', showSidebar: false })
    const second = form({ id: 'cf2', showSidebar: false, text: 'Own words' })
    const layout = withPageEnding([hero, first, faq, second, banner], fallback)
    expect(types(layout)).toEqual(['hero', 'faqAccordion', 'contactForm'])
    expect(last(layout)).toBe(second)

    const contact = form()
    expect(withPageEnding([hero, contact, first], fallback)).toEqual([hero, contact])
  })

  it('never shows a dark call to action at the end', () => {
    const layout = withPageEnding([hero, banner, banner], fallback)
    expect(types(layout)).not.toContain('ctaBanner')
  })
})

/** Issue #69, point 16: a cropped image keeps its focal point in view. */
describe('focalStyle', () => {
  it('sets object-position from the focal point', () => {
    expect(focalStyle({ focalX: 50, focalY: 22 })).toEqual({ objectPosition: '50% 22%' })
  })

  it('adds nothing for the centre or a missing point, so classes like object-top apply', () => {
    expect(focalStyle({ focalX: 50, focalY: 50 })).toBeUndefined()
    expect(focalStyle({ focalX: null, focalY: null })).toBeUndefined()
  })
})
