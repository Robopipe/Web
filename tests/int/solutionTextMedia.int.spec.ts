import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { withHeroImage } from '@/seed/pageImages'
import {
  readSolutionTextMediaCopy,
  screenshotFile,
  splitFirstSection,
  withTextMediaSection,
} from '@/seed/solutionTextMedia'
import type { ContentBlock, Page } from '@/payload-types'

type Block = NonNullable<Page['layout']>[number]
type Node = ContentBlock['content']['root']['children'][number]

const text = (value: string): Node => ({ type: 'text', version: 1, text: value })
const h2 = (value: string): Node => ({
  type: 'heading',
  tag: 'h2',
  version: 1,
  children: [text(value)],
})
const p = (value: string): Node => ({ type: 'paragraph', version: 1, children: [text(value)] })
const rich = (...children: Node[]): ContentBlock['content'] => ({
  root: { type: 'root', children, direction: 'ltr', format: '', indent: 0, version: 1 },
})
const paragraphs = (value: ContentBlock['content'] | null | undefined) =>
  value?.root.children.map((node) => (node.children as Node[])[0].text)

/** Issue #69, round 2 point 13: the first section of a solution page as a textMedia block. */
describe('solution text media', () => {
  it('splits the first h2 section from the rest', () => {
    const split = splitFirstSection(
      rich(h2('Co kamera spočítá'), p('A'), p('B'), h2('Next'), p('C')),
    )
    expect(split?.heading).toBe('Co kamera spočítá')
    expect(paragraphs(split?.section)).toEqual(['A', 'B'])
    expect(paragraphs(split?.rest)).toEqual(['Next', 'C'])
  })

  it('needs an h2 at the start', () => {
    expect(splitFirstSection(rich(p('A'), h2('Late')))).toBeNull()
  })

  it('puts the section in front of the content block and keeps the rest of the text', () => {
    const hero = { id: 'h', blockType: 'hero', heading: 'Hero' } as Block
    const content = {
      id: 'c',
      blockType: 'content',
      width: 'narrow',
      content: rich(h2('What'), p('A'), h2('More'), p('B')),
    } as Block
    const layout = withTextMediaSection([hero, content], 'solution-what-x', 7)!
    expect(layout.map((block) => block.blockType)).toEqual(['hero', 'textMedia', 'content'])
    expect(layout[1]).toMatchObject({
      id: 'solution-what-x',
      heading: 'What',
      media: 7,
      mediaPosition: 'right',
      mediaStyle: 'window',
    })
    expect(layout[2]).toMatchObject({ id: 'c', width: 'narrow' })
    expect(paragraphs((layout[2] as ContentBlock).content)).toEqual(['More', 'B'])
  })

  it('removes a content block that had one section only', () => {
    const content = { id: 'c', blockType: 'content', content: rich(h2('Only'), p('A')) } as Block
    expect(withTextMediaSection([content], 'id', 1)!.map((block) => block.blockType)).toEqual([
      'textMedia',
    ])
  })

  it('has a screenshot file for every page and language', () => {
    for (const page of readSolutionTextMediaCopy().pages) {
      for (const locale of ['cs', 'en'] as const) {
        const file = path.resolve('seed-assets/img/app', screenshotFile(page.image, locale))
        expect(fs.existsSync(file), file).toBe(true)
        expect(page.alt[locale]).not.toMatch(/google|gemini/i)
      }
    }
  })
})

/** Issue #69, round 2 point 15: the hero shows the card image. */
describe('withHeroImage', () => {
  it('sets the image of the first hero block only', () => {
    const hero = { id: 'h', blockType: 'hero', heading: 'Hero', image: 1 } as Block
    const faq = { id: 'f', blockType: 'faqAccordion' } as Block
    expect(withHeroImage([hero, faq], 25)).toEqual([{ ...hero, image: 25 }, faq])
    expect(withHeroImage([faq], 25)).toBeNull()
  })
})
