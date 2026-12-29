import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { FeatureGridComponent } from '@/blocks/FeatureGrid/Component'
import { iconData } from '@/components/icons'
import { CaseStudyMetrics } from '@/components/CaseStudyMetrics'
import type { CaseStudy, FeatureGridBlock, Media } from '@/payload-types'

/** Filip's web annotations of 29. 12. 2026 (issue #111). */

const icon = Object.keys(iconData)[0] as NonNullable<FeatureGridBlock['features'][number]['icon']>
const image = {
  id: 1,
  alt: 'Camera',
  url: '/api/media/file/camera.png',
  filename: 'camera.png',
  mimeType: 'image/png',
  width: 800,
  height: 500,
  updatedAt: '',
  createdAt: '',
} as Media
const grid = (feature: Partial<FeatureGridBlock['features'][number]>) =>
  renderToStaticMarkup(
    <FeatureGridComponent
      blockType="featureGrid"
      features={[{ title: 'Card', icon, ...feature }]}
    />,
  )

describe('feature cards', () => {
  it('a card with an image shows the image and no icon', () => {
    const html = grid({ image })
    expect(html).toContain('<img')
    expect(html).not.toContain('<svg')
  })

  it('a card without an image keeps its icon', () => {
    const html = grid({})
    expect(html).not.toContain('<img')
    expect(html).toContain('<svg')
  })
})

describe('case study results', () => {
  const metrics = [
    { value: '99.95%', label: 'counting precision' },
    { value: '100%', label: 'of fills checked' },
  ] as CaseStudy['metrics']
  const listClass = (listing: boolean) =>
    /<dl class="([^"]*)"/
      .exec(renderToStaticMarkup(<CaseStudyMetrics metrics={metrics} listing={listing} />))![1]!
      .split(' ')

  it('a listing card centres them in equal columns', () => {
    expect(listClass(true)).toEqual(
      expect.arrayContaining(['grid', 'auto-cols-fr', 'grid-flow-col', 'text-center']),
    )
  })

  it('the detail page keeps the left alignment', () => {
    expect(listClass(false)).not.toContain('text-center')
  })
})
