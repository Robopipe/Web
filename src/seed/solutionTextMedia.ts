import fs from 'node:fs'
import path from 'node:path'

import type { Locale } from '@/i18n/routing'
import type { ContentBlock, Page, TextMediaBlock } from '@/payload-types'

import type { SeoGeoClient } from './remoteClient'
import { parseSeedArgs, type SeedArgs } from './seedArgs'
import { isUploadOf } from './seoGeo'

/**
 * Content for issue #69, round 2 point 13 (Filip 10. 12.): on every solution page the
 * first section of the text ("Co kamera spočítá" and similar) becomes a `textMedia` block,
 * the style of the Robopipe Vision page: heading, text and an app screenshot in a window.
 * The words stay the same: the script moves the first h2 section of the first `content` block
 * into the new block. Pages and screenshots come from seed-assets/copy/solution-text-media.json.
 *
 * Run twice, it changes nothing the second time. Pages are written from their published
 * version and published, as in seed:service-video.
 */

type Localized<T> = Record<Locale, T>
type Block = NonNullable<Page['layout']>[number]
type RichText = ContentBlock['content']
type LexicalNode = RichText['root']['children'][number]

export type SolutionTextMediaCopy = {
  pages: { slug: string; image: string; alt: Localized<string> }[]
}

export type SolutionTextMediaReport = {
  created: string[]
  updated: string[]
  unchanged: string[]
  skipped: string[]
}

const LOCALES: Locale[] = ['cs', 'en']
const ASSETS = path.resolve(process.cwd(), 'seed-assets')

export const readSolutionTextMediaCopy = (): SolutionTextMediaCopy =>
  JSON.parse(fs.readFileSync(path.join(ASSETS, 'copy', 'solution-text-media.json'), 'utf8'))

/** File of an app screenshot in seed-assets/img/app, one per language. */
export const screenshotFile = (image: string, locale: Locale): string =>
  `app-${locale}-${image}.webp`

/** Block id of the new section. Block ids are unique across all pages. */
export const textMediaBlockId = (slug: string): string => `solution-what-${slug}`

const plainText = (node: LexicalNode): string =>
  typeof node.text === 'string'
    ? node.text
    : ((node.children as LexicalNode[] | undefined) ?? []).map(plainText).join('')

const isH2 = (node: LexicalNode) => node.type === 'heading' && node.tag === 'h2'

/**
 * Splits rich text at its second h2: the heading of the first section, the nodes under it,
 * and the rest. Null when the text does not start with an h2.
 */
export const splitFirstSection = (
  content: RichText,
): { heading: string; section: RichText; rest: RichText | null } | null => {
  const nodes = content.root.children
  if (!nodes.length || !isH2(nodes[0])) return null
  const next = nodes.findIndex((node, i) => i > 0 && isH2(node))
  const end = next === -1 ? nodes.length : next
  const withNodes = (children: LexicalNode[]): RichText => ({
    ...content,
    root: { ...content.root, children },
  })
  return {
    heading: plainText(nodes[0]).trim(),
    section: withNodes(nodes.slice(1, end)),
    rest: end < nodes.length ? withNodes(nodes.slice(end)) : null,
  }
}

/**
 * The layout with the first section of the first `content` block as a `textMedia` block in
 * front of it. Null when the page has no such section. Without other sections, the content
 * block goes away.
 */
export const withTextMediaSection = (
  layout: Block[],
  id: string,
  media: number,
): Block[] | null => {
  const at = layout.findIndex((block) => block.blockType === 'content')
  if (at === -1) return null
  const content = layout[at] as ContentBlock
  const split = splitFirstSection(content.content)
  if (!split) return null
  const section: TextMediaBlock = {
    id,
    blockType: 'textMedia',
    heading: split.heading,
    content: split.section,
    media,
    mediaPosition: 'right',
    mediaStyle: 'window',
    background: 'tinted',
  }
  const rest: Block[] = split.rest ? [{ ...content, content: split.rest }] : []
  return [...layout.slice(0, at), section, ...rest, ...layout.slice(at + 1)]
}

export const SOLUTION_TEXT_MEDIA_USAGE =
  'Usage: pnpm seed:solution-text-media [--dry-run] [--production] [--remote=<URL>]'

export const parseSolutionTextMediaArgs = (args: string[]): SeedArgs =>
  parseSeedArgs(args, SOLUTION_TEXT_MEDIA_USAGE)

export const applySolutionTextMedia = async (
  client: SeoGeoClient,
  { dryRun = false }: { dryRun?: boolean } = {},
): Promise<SolutionTextMediaReport> => {
  const report: SolutionTextMediaReport = { created: [], updated: [], unchanged: [], skipped: [] }
  const write = !dryRun
  const copy = readSolutionTextMediaCopy()

  /** The screenshot of one language, found again by its file name. */
  const screenshot = async (image: string, locale: Locale, alt: string) => {
    const file = screenshotFile(image, locale)
    const found = await client.find({
      collection: 'media',
      where: { filename: { like: path.parse(file).name } },
      limit: 100,
      depth: 0,
    })
    const existing = found.docs.find((doc) => isUploadOf(file, doc.filename))
    if (existing) {
      report.unchanged.push(`media ${file}`)
      return existing.id
    }
    report.created.push(`media ${file}`)
    if (!write) return 0
    // The screenshot of one language is shown on that language's page only: one alt text.
    const doc = await client.create({
      collection: 'media',
      locale: 'cs',
      data: { alt },
      filePath: path.join(ASSETS, 'img', 'app', file),
    })
    await client.update({ collection: 'media', id: doc.id, locale: 'en', data: { alt } })
    return doc.id
  }

  for (const entry of copy.pages) {
    const label = `page ${entry.slug}`
    const id = textMediaBlockId(entry.slug)
    const { docs } = await client.find({
      collection: 'pages',
      where: { slug: { equals: entry.slug } },
      locale: 'cs',
      draft: false,
      limit: 1,
      depth: 0,
    })
    const page = docs[0]
    if (!page || page._status !== 'published') {
      report.skipped.push(`${label} (no published version)`)
      continue
    }
    // Publishing from the published version would drop newer draft changes.
    const latest = await client.findByID({
      collection: 'pages',
      id: page.id,
      locale: 'cs',
      draft: true,
      depth: 0,
    })
    if (latest._status === 'draft') {
      report.skipped.push(`${label} (unpublished draft: publish or discard it, then run again)`)
      continue
    }
    if ((page.layout ?? []).some((block) => block.id === id)) {
      report.unchanged.push(label)
      continue
    }

    // The layout is shared by both languages, the texts and the screenshot are per language.
    const next = {} as Localized<Block[]>
    for (const locale of LOCALES) {
      const doc =
        locale === 'cs'
          ? page
          : await client.findByID({
              collection: 'pages',
              id: page.id,
              locale,
              draft: false,
              depth: 0,
              fallbackLocale: false,
            })
      const media = await screenshot(entry.image, locale, entry.alt[locale])
      const layout = withTextMediaSection(doc.layout ?? [], id, media)
      if (!layout) break
      next[locale] = layout
    }
    if (!next.cs || !next.en) {
      report.skipped.push(`${label} (no content block that starts with an h2 in both languages)`)
      continue
    }
    report.updated.push(`${label} (first section as textMedia)`)
    if (!write) continue
    // Czech first: it adds the new block. English then fills its values by block id.
    for (const locale of LOCALES) {
      await client.update({
        collection: 'pages',
        id: page.id,
        locale,
        data: { layout: next[locale], _status: 'published' },
      })
    }
  }

  return report
}
