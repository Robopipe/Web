import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { FeatureGridComponent } from '@/blocks/FeatureGrid/Component'
import { iconData } from '@/components/icons'
import { CaseStudyCard } from '@/components/CaseStudyCard'
import { CaseStudyMetrics } from '@/components/CaseStudyMetrics'
import cs from '@/i18n/messages/cs.json'
import en from '@/i18n/messages/en.json'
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

describe('case study card', () => {
  const caseStudy = {
    id: 1,
    slug: 'wolfberry',
    title: 'Capsules counted',
    excerpt: 'A camera counts every capsule.',
    metrics: [{ value: '100%', label: 'of fills checked' }],
  } as CaseStudy
  const card = (locale: 'cs' | 'en', featured: boolean, study = caseStudy) => {
    const el = document.createElement('div')
    el.innerHTML = renderToStaticMarkup(
      <NextIntlClientProvider locale={locale} messages={{ cs, en }[locale]} timeZone="UTC">
        <CaseStudyCard caseStudy={study} featured={featured} />
      </NextIntlClientProvider>,
    )
    return el
  }

  it.each([
    ['cs', false, 'Číst dál'],
    ['cs', true, 'Číst dál'],
    ['en', false, 'Read more'],
    ['en', true, 'Read more'],
  ] as const)('%s, featured %s: one link with the title and "%s"', (locale, featured, label) => {
    const links = card(locale, featured).querySelectorAll('a')
    expect(links).toHaveLength(1)
    expect(links[0]!.textContent).toContain(caseStudy.title)
    expect(links[0]!.textContent!.endsWith(label)).toBe(true)
    expect(links[0]!.getAttribute('aria-label')).toBe(`${caseStudy.title}: ${label}`)
  })

  it.each([false, true])('featured %s: title, results, excerpt, "read more"', (featured) => {
    const text = card('en', featured).textContent!
    const order = [caseStudy.title, '100%', 'of fills checked', caseStudy.excerpt!, 'Read more']
    const positions = order.map((part) => text.indexOf(part))
    expect(positions).not.toContain(-1)
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
  })

  it('a card without a page has no "read more" line', () => {
    const el = card('cs', false, { ...caseStudy, slug: '' })
    expect(el.querySelector('a')).toBeNull()
    expect(el.textContent).not.toContain('Číst dál')
  })
})
