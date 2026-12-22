import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { GET } from '@/app/api/known-paths/route'
import { markdownToLexical } from '@/jobs/markdown'
import { notFoundRewrite, toIndex, type KnownPaths } from '@/lib/knownPaths'
import { getKnownPaths } from '@/lib/queries'
import config from '@/payload.config'

/**
 * Audit 2026-12-21 (performance issue 1): the index of known paths has every published slug
 * in both locales and every redirect source, and no draft.
 */

let payload: Payload
const stamp = Date.now()
const slug = (name: string) => `int-known-${name}-${stamp}`
const context = { skipRevalidate: true }
const created: { collection: 'pages' | 'redirects'; id: number }[] = []

const createPage = async (cs: string, en: string, status: 'published' | 'draft') => {
  const content = await markdownToLexical(payload.config, 'Body text for the fixture.')
  const layout = [{ blockType: 'content' as const, content }]
  const draft = status === 'draft'
  const doc = await payload.create({
    collection: 'pages',
    locale: 'cs',
    draft,
    context,
    data: { title: `Test ${cs}`, slug: cs, layout, _status: status },
  })
  await payload.update({
    collection: 'pages',
    id: doc.id,
    locale: 'en',
    draft,
    context,
    data: { title: `Test ${en}`, slug: en, layout, _status: status },
  })
  created.push({ collection: 'pages', id: doc.id })
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  await createPage(slug('stranka'), slug('page'), 'published')
  await createPage(slug('koncept'), slug('draft'), 'draft')
  const redirect = await payload.create({
    collection: 'redirects',
    context,
    data: { from: `/cs/${slug('stara')}`, to: '/cs', permanent: true },
  })
  created.push({ collection: 'redirects', id: redirect.id })
})

afterAll(async () => {
  for (const { collection, id } of created) {
    await payload.delete({ collection, id, context })
  }
})

describe('getKnownPaths', () => {
  it('has published slugs in both locales and redirect sources, no drafts', async () => {
    const paths = await getKnownPaths()
    expect(paths.pages).toEqual(expect.arrayContaining([slug('stranka'), slug('page')]))
    expect(paths.pages).not.toContain(slug('koncept'))
    expect(paths.pages).not.toContain(slug('draft'))
    expect(paths.redirects).toContain(`/cs/${slug('stara')}`)

    const index = toIndex(paths)
    expect(notFoundRewrite(`/cs/${slug('stranka')}`, index)).toBeNull()
    expect(notFoundRewrite(`/cs/${slug('page')}`, index)).toBeNull() // 308 of issue #53
    expect(notFoundRewrite(`/cs/${slug('stara')}`, index)).toBeNull()
    expect(notFoundRewrite(`/cs/${slug('koncept')}`, index)).not.toBeNull()
  })

  it('the route serves the same index as JSON without caching', async () => {
    const res = await GET()
    expect(res.headers.get('cache-control')).toBe('no-store')
    const body = (await res.json()) as KnownPaths
    expect(body.pages).toContain(slug('stranka'))
    expect(Object.keys(body).sort()).toEqual(['caseStudies', 'pages', 'posts', 'redirects'])
  })
})
