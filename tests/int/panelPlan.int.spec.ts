import { describe, expect, it } from 'vitest'

import { panelPlan } from '@/blocks/panelPlan'
import type { Page } from '@/payload-types'

type Block = NonNullable<Page['layout']>[number]

const hero = (variant: 'split' | 'centered'): Block =>
  ({ blockType: 'hero', heading: 'H', variant }) as Block
const textMedia = (mediaPosition: 'left' | 'right' | 'wide' | null, media = 1): Block =>
  ({ blockType: 'textMedia', media: mediaPosition ? media : null, mediaPosition }) as Block
const industry = (): Block => ({ blockType: 'industrySection', heading: 'I' }) as Block
const content = (): Block => ({ blockType: 'content' }) as Block

/** Issue #109 round 3: no two large panels in a row. */
describe('panel plan', () => {
  it('makes the text + picture section after a split hero flat', () => {
    expect(panelPlan([hero('split'), textMedia('right'), content()])).toEqual([
      'panel',
      'flat',
      null,
    ])
  })

  it('keeps a text + picture section a panel after a centred hero', () => {
    expect(panelPlan([hero('centered'), textMedia('left')])).toEqual([null, 'panel'])
  })

  it('keeps every industry section of the overview flat', () => {
    expect(panelPlan([hero('centered'), industry(), industry(), industry(), industry()])).toEqual([
      null,
      'flat',
      'flat',
      'flat',
      'flat',
    ])
  })

  it('makes every section flat between two panels, never two panels in a row', () => {
    const plan = panelPlan([
      hero('split'),
      textMedia('wide'),
      textMedia(null),
      textMedia('right'),
      textMedia('left'),
      content(),
      textMedia('right'),
    ])
    expect(plan).toEqual(['panel', null, null, 'panel', 'flat', null, 'panel'])
    for (let i = 1; i < plan.length; i++) {
      expect(plan[i] === 'panel' && plan[i - 1] === 'panel').toBe(false)
    }
  })
})
