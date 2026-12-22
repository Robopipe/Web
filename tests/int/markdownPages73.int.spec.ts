import { NextRequest } from 'next/server'
import { getPayload, Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { GET } from '@/app/markdown/[...path]/route'
import { markdownToLexical } from '@/jobs/markdown'
import { markdownForPath } from '@/lib/markdown'
import { lexicalToMarkdown } from '@/lib/markdown/lexical'
import { htmlPathOfMarkdown, markdownPath, prefersMarkdown } from '@/lib/markdown/negotiate'
import {
  caseStudyMarkdown,
  pageMarkdown,
  postMarkdown,
  type MarkdownData,
} from '@/lib/markdown/render'
import { buildMeta } from '@/lib/meta'
import { SERVER_URL } from '@/lib/paths'
import config from '@/payload.config'
import type { CaseStudy, Page, Post } from '@/payload-types'
import proxy from '@/proxy'

/** Issue #73: markdown version of every public page for AI agents. */

describe('prefersMarkdown', () => {
  it.each([
    ['text/markdown', true],
    ['text/markdown, text/html;q=0.9', true],
    ['text/markdown, text/html', true],
    ['text/html, text/markdown', false],
    ['text/html;q=0.5, text/markdown;q=0.8', true],
    ['text/markdown;q=0.5, text/html', false],
    ['text/markdown;q=0', false],
    ['text/markdown, */*', true],
    ['text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', false],
    ['*/*', false],
    ['', false],
  ])('%s gives %s', (accept, expected) => {
    expect(prefersMarkdown(accept)).toBe(expected)
  })
})

describe('markdown paths', () => {
  it('maps a .md path to its HTML path, for cs and en only', () => {
    expect(htmlPathOfMarkdown('/cs/cenik.md')).toBe('/cs/cenik')
    expect(htmlPathOfMarkdown('/en.md')).toBe('/en')
    expect(htmlPathOfMarkdown('/en/blog/post-a.md')).toBe('/en/blog/post-a')
    expect(htmlPathOfMarkdown('/de/x.md')).toBeNull()
    expect(htmlPathOfMarkdown('/cs/cenik')).toBeNull()
    expect(htmlPathOfMarkdown('/README.md')).toBeNull()
  })

  it('gives the .md URL of a page', () => {
    expect(markdownPath('https://robopipe.io/cs')).toBe('https://robopipe.io/cs.md')
    expect(markdownPath('/cs/cenik/')).toBe('/cs/cenik.md')
  })
})

describe('proxy', () => {
  const run = (path: string, accept?: string) =>
    proxy(
      new NextRequest(`http://localhost${path}`, {
        headers: accept ? { accept } : {},
      }),
    )

  it('rewrites /cs/cenik.md to the markdown route', async () => {
    const res = await run('/cs/cenik.md')
    expect(res.headers.get('x-middleware-rewrite')).toBe('http://localhost/markdown/cs/cenik')
  })

  it('rewrites a page with Accept: text/markdown and keeps HTML for browsers', async () => {
    expect((await run('/en/pricing', 'text/markdown')).headers.get('x-middleware-rewrite')).toBe(
      'http://localhost/markdown/en/pricing',
    )
    const html = await run('/en/pricing', 'text/html,*/*;q=0.8')
    expect(html.headers.get('x-middleware-rewrite')).toBeNull()
  })

  it('does not send a markdown request for / to markdown, the root redirect stays', async () => {
    const res = await run('/', 'text/markdown')
    expect(res.headers.get('x-middleware-rewrite')).toBeNull()
  })
})

describe('lexicalToMarkdown', () => {
  it('converts headings, formats, links, lists, quotes and tables', () => {
    const text = (t: string, format = 0) => ({ type: 'text', text: t, format, version: 1 })
    const state = {
      root: {
        type: 'root',
        children: [
          { type: 'heading', tag: 'h2', children: [text('Nadpis')] },
          {
            type: 'paragraph',
            children: [
              text('Tučně', 1),
              text(' a '),
              {
                type: 'link',
                fields: { linkType: 'custom', url: '/cs/kontakt' },
                children: [text('kontakt')],
              },
              text(' a '),
              {
                type: 'link',
                fields: {
                  linkType: 'internal',
                  doc: { relationTo: 'posts', value: { slug: 'clanek' } },
                },
                children: [text('článek')],
              },
            ],
          },
          {
            type: 'list',
            listType: 'number',
            children: [
              { type: 'listitem', children: [text('jedna')] },
              {
                type: 'listitem',
                children: [
                  {
                    type: 'list',
                    listType: 'bullet',
                    children: [{ type: 'listitem', children: [text('vnořená')] }],
                  },
                ],
              },
            ],
          },
          { type: 'quote', children: [text('Citát')] },
          {
            type: 'table',
            children: [
              {
                type: 'tablerow',
                children: [
                  {
                    type: 'tablecell',
                    headerState: 1,
                    children: [{ type: 'paragraph', children: [text('A')] }],
                  },
                  {
                    type: 'tablecell',
                    headerState: 1,
                    children: [{ type: 'paragraph', children: [text('B')] }],
                  },
                ],
              },
              {
                type: 'tablerow',
                children: [
                  {
                    type: 'tablecell',
                    children: [{ type: 'paragraph', children: [text('1 | 2')] }],
                  },
                  { type: 'tablecell', children: [{ type: 'paragraph', children: [text('3')] }] },
                ],
              },
            ],
          },
        ],
      },
    }
    expect(lexicalToMarkdown(state, 'cs')).toBe(
      [
        '## Nadpis',
        `**Tučně** a [kontakt](${SERVER_URL}/cs/kontakt) a [článek](${SERVER_URL}/cs/blog/clanek)`,
        '1. jedna\n  - vnořená',
        '> Citát',
        '| A | B |\n| --- | --- |\n| 1 \\| 2 | 3 |',
      ].join('\n\n'),
    )
  })
})

const data = (overrides: Partial<MarkdownData> = {}): MarkdownData => ({
  locale: 'cs',
  posts: async () => [{ title: 'Článek', path: '/cs/blog/clanek', text: 'Perex' }],
  caseStudies: async () => [],
  solutionPages: async () => [],
  pricingTiers: async () => null,
  memberships: async () => [],
  settings: async () => ({
    contactEmail: 'info@example.com',
    contact: { phone: '+420 1', address: 'robopipe s.r.o.\nUlice 1\n100 00 Praha' },
    company: { legalName: 'robopipe s.r.o.', companyId: '24111791' },
  }),
  ...overrides,
})

describe('pageMarkdown', () => {
  const page = {
    id: 1,
    title: 'Ceník',
    layout: [
      {
        blockType: 'hero',
        heading: 'Ceník kamer',
        text: 'Jedna cena za kameru.',
        links: [{ link: { label: 'Domluvit demo', type: 'external', url: '/cs/kontakt' } }],
      },
      {
        blockType: 'pricingTable',
        heading: 'Tarify',
        tiers: [
          {
            name: 'Open source',
            price: 'Zdarma',
            features: [{ text: 'Vlastní server' }],
            cta: { label: 'GitHub', type: 'external', url: 'https://github.com/robopipe' },
          },
          {
            name: 'Standard',
            price: '9 900 Kč',
            period: '/ kamera / měsíc',
            subNote: 'bez DPH',
            cta: { label: 'Kontakt', type: 'external', url: '/cs/kontakt' },
          },
        ],
      },
      { blockType: 'contactForm', heading: 'Napište nám', microcopy: 'Ozveme se do dne.' },
      { blockType: 'blogTeaser', heading: 'Z blogu' },
    ],
  } as unknown as Page

  it('gives the hero as h1, a pricing table with absolute links, no form fields', async () => {
    const md = await pageMarkdown(page, data())
    expect(md.startsWith('# Ceník kamer\n\nJedna cena za kameru.\n\n')).toBe(true)
    expect(md).toContain(`[Domluvit demo](${SERVER_URL}/cs/kontakt)`)
    expect(md).toContain(
      '| Tarif | Cena | Poznámka |\n| --- | --- | --- |\n| Open source | Zdarma |  |\n| Standard | 9 900 Kč / kamera / měsíc | bez DPH |',
    )
    expect(md).toContain('### Standard')
    expect(md).toContain('- Vlastní server')
    expect(md).toContain(
      '## Napište nám\n\nOzveme se do dne.\n\n- **Obchod:** [info@example.com](mailto:info@example.com)',
    )
    expect(md).toContain('- **Kancelář:** robopipe s.r.o., Ulice 1, 100 00 Praha')
    expect(md).toContain(
      '- **Fakturační údaje:** robopipe s.r.o., Nádražní 170, Hrádek na Vlárské dráze, 763 21 Slavičín, IČO 24111791',
    )
    expect(md).toContain(`## Z blogu\n\n- [Článek](${SERVER_URL}/cs/blog/clanek): Perex`)
    expect(md).not.toMatch(/<\w+|<script|\]\(\//)
    expect(md.endsWith('\n')).toBe(true)
  })

  it('uses the page title as h1 when the page has no hero first', async () => {
    const md = await pageMarkdown({ id: 2, title: 'Zásady', layout: [] } as unknown as Page, data())
    expect(md).toBe('# Zásady\n')
  })

  it('gives the text, image, steps and cards of textMedia blocks and the catalogue heading', async () => {
    const body = {
      root: { children: [{ type: 'paragraph', children: [{ type: 'text', text: 'Úvod.' }] }] },
    }
    const md = await pageMarkdown(
      {
        id: 3,
        title: 'Vision',
        layout: [
          {
            blockType: 'textMedia',
            heading: 'Jak to funguje',
            content: body,
            media: { url: '/api/media/file/a.webp', alt: 'Snímek', mimeType: 'image/webp' },
            itemsStyle: 'steps',
            items: [{ title: 'Fotka', text: 'Nahrajete referenci.' }, { title: 'Kontrola' }],
          },
          {
            blockType: 'textMedia',
            heading: 'Kdy se hodí',
            items: [{ title: 'Rozmanité díly', text: 'Bez trénování.' }],
          },
          { blockType: 'catalogueForm', heading: 'Stáhnout katalog', text: 'PDF e-mailem.' },
        ],
      } as unknown as Page,
      data(),
    )
    expect(md).toBe(
      [
        '# Vision',
        '## Jak to funguje',
        'Úvod.',
        `![Snímek](${SERVER_URL}/api/media/file/a.webp)`,
        '1. **Fotka**: Nahrajete referenci.\n2. **Kontrola**',
        '## Kdy se hodí',
        '- **Rozmanité díly**: Bez trénování.',
        '## Stáhnout katalog',
        'PDF e-mailem.',
      ].join('\n\n') + '\n',
    )
  })
})

describe('post and case study markdown', () => {
  it('gives the post title, byline, excerpt and body', () => {
    const md = postMarkdown(
      {
        title: 'Článek',
        excerpt: 'Perex.',
        publishedAt: '2026-11-20T10:00:00.000Z',
        authors: [{ name: 'Jan Jelínek' }],
        content: {
          root: { children: [{ type: 'paragraph', children: [{ type: 'text', text: 'Tělo.' }] }] },
        },
      } as unknown as Post,
      'cs',
    )
    expect(md).toBe('# Článek\n\n_Jan Jelínek, 2026-11-20_\n\nPerex.\n\nTělo.\n')
  })

  it('gives the case study sections with their translated headings', () => {
    const body = {
      root: { children: [{ type: 'paragraph', children: [{ type: 'text', text: 'Text.' }] }] },
    }
    const md = caseStudyMarkdown(
      {
        title: 'Studie',
        excerpt: 'Perex.',
        metrics: [{ value: '99 %', label: 'přesnost' }],
        problem: body,
        process: body,
        result: body,
      } as unknown as CaseStudy,
      'en',
    )
    expect(md).toBe(
      '# Studie\n\nPerex.\n\n- **99 %** přesnost\n\n## Baseline\n\nText.\n\n## Process\n\nText.\n\n## Result\n\nText.\n',
    )
  })
})

describe('buildMeta markdown alternate', () => {
  const base = { title: 'Ceník', locale: 'cs' as const, paths: { cs: '/cs/cenik' } }

  it('adds <link rel="alternate" type="text/markdown"> for a page in the sitemap', () => {
    expect(buildMeta({ ...base, markdown: true }).alternates?.types).toEqual({
      'text/markdown': `${SERVER_URL}/cs/cenik.md`,
    })
  })

  it('leaves it out without the flag and for noindex pages', () => {
    expect(buildMeta(base).alternates?.types).toBeUndefined()
    expect(
      buildMeta({ ...base, markdown: true, seo: { noIndex: true } }).alternates?.types,
    ).toBeUndefined()
  })
})

describe('markdownForPath and the route with Payload', () => {
  let payload: Payload
  const created: number[] = []
  const SLUGS = {
    published: 'int-md73-published',
    draft: 'int-md73-draft',
    noIndex: 'int-md73-noindex',
  }

  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    const make = async (
      slug: string,
      body: string,
      extra: Record<string, unknown>,
      draft = false,
    ) => {
      const content = await markdownToLexical(payload.config, body)
      const doc = await payload.create({
        collection: 'pages',
        locale: 'cs',
        draft,
        data: { title: slug, slug, layout: [{ blockType: 'content', content }], ...extra },
      })
      created.push(doc.id)
    }
    await make(SLUGS.published, '## Sekce\n\nVeřejný **text** stránky.', { _status: 'published' })
    await make(SLUGS.draft, 'Koncept.', { _status: 'draft' }, true)
    await make(SLUGS.noIndex, 'Skrytá.', { _status: 'published', seo: { noIndex: true } })
  })

  afterAll(async () => {
    for (const id of created) await payload.delete({ collection: 'pages', id })
  })

  it('renders a published page from Payload', async () => {
    expect(await markdownForPath(`/cs/${SLUGS.published}`)).toBe(
      `# ${SLUGS.published}\n\n## Sekce\n\nVeřejný **text** stránky.\n`,
    )
  })

  it('gives null for drafts, noindex pages, unknown paths and other locales', async () => {
    expect(await markdownForPath(`/cs/${SLUGS.draft}`)).toBeNull()
    expect(await markdownForPath(`/cs/${SLUGS.noIndex}`)).toBeNull()
    expect(await markdownForPath('/cs/int-md73-missing')).toBeNull()
    expect(await markdownForPath(`/de/${SLUGS.published}`)).toBeNull()
  })

  it('renders the blog and case study listings in both locales', async () => {
    expect(await markdownForPath('/cs/blog')).toMatch(/^# .+\n/)
    expect(await markdownForPath('/en/case-studies')).toMatch(/^# .+\n/)
  })

  it('answers with markdown headers, and 404 for a hidden page', async () => {
    const ok = await GET(new Request('http://localhost/markdown'), {
      params: Promise.resolve({ path: ['cs', SLUGS.published] }),
    })
    expect(ok.status).toBe(200)
    expect(ok.headers.get('content-type')).toBe('text/markdown; charset=utf-8')
    expect(ok.headers.get('vary')).toBe('Accept')
    expect(ok.headers.get('link')).toBe(`<${SERVER_URL}/cs/${SLUGS.published}>; rel="canonical"`)

    const hidden = await GET(new Request('http://localhost/markdown'), {
      params: Promise.resolve({ path: ['cs', SLUGS.noIndex] }),
    })
    expect(hidden.status).toBe(404)
    expect(hidden.headers.get('vary')).toBe('Accept')
  })
})
