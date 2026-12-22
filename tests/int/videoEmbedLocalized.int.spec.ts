import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import config from '@/payload.config'
import { videoObjectLd, videosFromLayout } from '@/lib/jsonLd'
import { blockMarkdown, type MarkdownData } from '@/lib/markdown/render'
import type { Page, Video } from '@/payload-types'

/**
 * The `video` field of the `videoEmbed` block is localized: the Czech page can show another
 * YouTube video than the English page. A locale without its own video falls back to Czech.
 * Needs a seeded local database (pnpm seed) with at least one media document.
 */

type Block = NonNullable<Page['layout']>[number]
const SLUG = 'test-video-embed-localized'
const CS_ID = 'aaaaaaaaaaa'
const EN_ID = 'bbbbbbbbbbb'

const markdownData = (locale: 'cs' | 'en') => ({ locale }) as unknown as MarkdownData

describe('videoEmbed block with a localized video', () => {
  let payload: Payload
  const created: { pages: number[]; videos: number[] } = { pages: [], videos: [] }

  const makeVideo = async (youTubeId: string, language: 'cs' | 'en', title: string) => {
    const media = await payload.find({ collection: 'media', limit: 1, depth: 0 })
    const doc = await payload.create({
      collection: 'videos',
      locale: 'cs',
      data: {
        title,
        description: `${title}.`,
        playLabel: `Play ${title}`,
        url: `https://www.youtube.com/watch?v=${youTubeId}`,
        thumbnail: media.docs[0]!.id,
        language,
        uploadDate: '2026-12-22T00:00:00.000Z',
        duration: 72,
      },
    })
    created.videos.push(doc.id)
    return doc
  }

  const pageIn = async (id: number, locale: 'cs' | 'en') =>
    payload.findByID({ collection: 'pages', id, locale, depth: 2, draft: false })

  const videoOf = (page: Page): Video | null => {
    const block = page.layout?.find((b) => b.blockType === 'videoEmbed')
    return block?.blockType === 'videoEmbed' && typeof block.video === 'object'
      ? block.video
      : null
  }

  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    const old = await payload.find({
      collection: 'pages',
      where: { slug: { equals: SLUG } },
      depth: 0,
    })
    for (const doc of old.docs) await payload.delete({ collection: 'pages', id: doc.id })
  }, 120_000)

  afterAll(async () => {
    for (const id of created.pages) await payload.delete({ collection: 'pages', id })
    for (const id of created.videos) await payload.delete({ collection: 'videos', id })
  })

  it('shows another video on the English page than on the Czech page', async () => {
    const cs = await makeVideo(CS_ID, 'cs', 'Ukázka')
    const en = await makeVideo(EN_ID, 'en', 'Demo')
    const block = { id: 'test-video-localized', blockType: 'videoEmbed', video: cs.id } as Block
    const page = await payload.create({
      collection: 'pages',
      locale: 'cs',
      data: { title: 'Test videa', slug: SLUG, layout: [block], _status: 'published' },
    })
    created.pages.push(page.id)
    await payload.update({
      collection: 'pages',
      id: page.id,
      locale: 'en',
      data: {
        title: 'Video test',
        slug: `${SLUG}-en`,
        layout: [{ ...block, video: en.id } as Block],
        _status: 'published',
      },
    })

    const csPage = await pageIn(page.id, 'cs')
    const enPage = await pageIn(page.id, 'en')
    expect(videoOf(csPage)?.url).toContain(CS_ID)
    expect(videoOf(enPage)?.url).toContain(EN_ID)

    // The block keeps one id and one position in both locales.
    expect(enPage.layout?.map((b) => b.id)).toEqual(csPage.layout?.map((b) => b.id))

    // Structured data (VideoObject) and the .md version follow the locale.
    expect(videosFromLayout(csPage.layout).map(videoObjectLd)[0]?.embedUrl).toContain(CS_ID)
    expect(videosFromLayout(enPage.layout).map(videoObjectLd)[0]?.embedUrl).toContain(EN_ID)
    expect(await blockMarkdown(csPage.layout![0]!, markdownData('cs'))).toContain(CS_ID)
    expect(await blockMarkdown(enPage.layout![0]!, markdownData('en'))).toContain(EN_ID)

    // A later Czech save does not change the English video.
    await payload.update({
      collection: 'pages',
      id: page.id,
      locale: 'cs',
      data: { title: 'Test videa 2' },
    })
    expect(videoOf(await pageIn(page.id, 'en'))?.url).toContain(EN_ID)
  })

  it('shows the Czech video on the English page when English has no own video', async () => {
    const cs = await makeVideo(CS_ID, 'cs', 'Jen česky')
    const page = await payload.create({
      collection: 'pages',
      locale: 'cs',
      data: {
        title: 'Test videa cs',
        slug: `${SLUG}-cs-only`,
        layout: [{ id: 'test-video-cs-only', blockType: 'videoEmbed', video: cs.id } as Block],
        _status: 'published',
      },
    })
    created.pages.push(page.id)
    expect(videoOf(await pageIn(page.id, 'en'))?.id).toBe(cs.id)

    // An English save with an empty video passes and still shows the Czech video.
    await payload.update({
      collection: 'pages',
      id: page.id,
      locale: 'en',
      data: {
        title: 'Video test cs',
        slug: `${SLUG}-cs-only-en`,
        layout: [{ id: 'test-video-cs-only', blockType: 'videoEmbed', video: null } as Block],
      },
    })
    expect(videoOf(await pageIn(page.id, 'en'))?.id).toBe(cs.id)
  })

  it('requires the video in Czech', async () => {
    await expect(
      payload.create({
        collection: 'pages',
        locale: 'cs',
        data: {
          title: 'Test bez videa',
          slug: `${SLUG}-none`,
          layout: [{ id: 'test-video-none', blockType: 'videoEmbed' } as Block],
          _status: 'published',
        },
      }),
    ).rejects.toThrow(/Video/)
  })
})
