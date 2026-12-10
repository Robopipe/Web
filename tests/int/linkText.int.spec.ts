import { describe, expect, it } from 'vitest'

import { splitLinkText } from '@/lib/linkText'

describe('splitLinkText', () => {
  it('links the first place of the label', () => {
    expect(splitLinkText('Robopipe Vision (0,15 Kč / kontrolu)', 'Robopipe Vision')).toEqual({
      before: '',
      linked: 'Robopipe Vision',
      after: ' (0,15 Kč / kontrolu)',
    })
    expect(
      splitLinkText('Se službou Robopipe Vision a Robopipe Vision', 'Robopipe Vision'),
    ).toEqual({
      before: 'Se službou ',
      linked: 'Robopipe Vision',
      after: ' a Robopipe Vision',
    })
  })

  it('links the whole text without a label or when the label is not in the text', () => {
    const whole = { before: '', linked: 'Podpora e-mailem', after: '' }
    expect(splitLinkText('Podpora e-mailem', null)).toEqual(whole)
    expect(splitLinkText('Podpora e-mailem', '')).toEqual(whole)
    expect(splitLinkText('Podpora e-mailem', 'Robopipe Vision')).toEqual(whole)
  })
})
