import { describe, expect, it } from 'vitest'

import { blogPostingLd, faqPageLd, faqsFromPostContent } from '@/lib/jsonLd'
import type { Media, Post } from '@/payload-types'

/** Issue #93: FAQPage from the questions of a blog post, BlogPosting uses the SEO fields. */

const text = (t: string) => ({ type: 'text', text: t, format: 0, version: 1 })
const heading = (tag: string, t: string) => ({ type: 'heading', tag, children: [text(t)] })
const paragraph = (t: string) => ({ type: 'paragraph', children: [text(t)] })
const list = (...items: string[]) => ({
  type: 'list',
  listType: 'bullet',
  children: items.map((item) => ({ type: 'listitem', children: [text(item)] })),
})
const calculator = { type: 'block', fields: { blockType: 'scrapRateCalculator' } }
const content = (...children: unknown[]) =>
  ({ root: { type: 'root', children } }) as unknown as Post['content']

describe('faqsFromPostContent', () => {
  it('takes the h3 questions of the FAQ section and the text below each', () => {
    const faqs = faqsFromPostContent(
      content(
        heading('h2', 'Vzorec'),
        heading('h3', 'Není to otázka z FAQ?'),
        paragraph('Text mimo oddíl.'),
        calculator,
        heading('h2', 'Časté otázky'),
        heading('h3', 'Počítají se opravené kusy?'),
        paragraph('Ne.'),
        paragraph('Opravený kus odejde jako dobrý.'),
        heading('h3', 'Otázka bez odpovědi?'),
        heading('h3', 'Procenta, nebo PPM?'),
        list('Procenta pro směnu.', 'PPM pro odběratele.'),
        calculator,
        heading('h2', 'Další oddíl'),
        heading('h3', 'Už mimo FAQ?'),
        paragraph('Nepatří sem.'),
      ),
    )
    expect(faqs.map((faq) => faq.question)).toEqual([
      'Počítají se opravené kusy?',
      'Procenta, nebo PPM?',
    ])

    const ld = faqPageLd(faqs)
    expect(ld?.['@type']).toBe('FAQPage')
    const questions = ld?.mainEntity as { name: string; acceptedAnswer: { text: string } }[]
    expect(questions[0].acceptedAnswer.text).toContain('Ne.')
    expect(questions[0].acceptedAnswer.text).toContain('Opravený kus odejde jako dobrý.')
    expect(questions[1].acceptedAnswer.text).toContain('Procenta pro směnu.')
    expect(questions[1].acceptedAnswer.text).toContain('PPM pro odběratele.')
  })

  it('knows the English title, a final colon and other cases', () => {
    for (const title of ['Frequently asked questions', 'Časté otázky:', 'FAQ']) {
      const faqs = faqsFromPostContent(
        content(heading('h2', title), heading('h3', 'Q?'), paragraph('A.')),
      )
      expect(faqs).toHaveLength(1)
    }
  })

  it('gives no FAQPage for a post without a FAQ section', () => {
    const faqs = faqsFromPostContent(
      content(heading('h2', 'Úvod'), heading('h3', 'Q?'), paragraph('A.')),
    )
    expect(faqs).toEqual([])
    expect(faqPageLd(faqs)).toBeNull()
    expect(faqsFromPostContent(null)).toEqual([])
  })
})

describe('blogPostingLd', () => {
  const media = (url: string) => ({ id: 1, url, alt: '' }) as unknown as Media
  const post = {
    id: 21,
    title: 'Zmetkovitost',
    excerpt: 'Perex.',
    content: content(),
    heroImage: media('/api/media/file/hero.webp'),
    publishedAt: '2026-12-22T09:00:00.000Z',
    updatedAt: '2026-12-22T09:00:00.000Z',
    createdAt: '2026-12-22T09:00:00.000Z',
  } as unknown as Post

  it('uses seo.description and seo.image first', () => {
    const ld = blogPostingLd(
      { ...post, seo: { description: 'SEO popis.', image: media('/api/media/file/og.webp') } },
      'cs',
      '/cs/blog/zmetkovitost',
    )
    expect(ld.description).toBe('SEO popis.')
    expect(String(ld.image)).toContain('og.webp')
  })

  it('falls back to the excerpt and the hero image', () => {
    const ld = blogPostingLd({ ...post, seo: { description: '', image: null } }, 'cs', '/cs/blog/x')
    expect(ld.description).toBe('Perex.')
    expect(String(ld.image)).toContain('hero.webp')
  })
})
