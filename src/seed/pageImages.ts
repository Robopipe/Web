import type { HeroBlock, Media, Page } from '@/payload-types'

import type { SeoGeoClient } from './remoteClient'
import { parseSeedArgs, type SeedArgs } from './seedArgs'
import { isUploadOf } from './seoGeo'

/**
 * Image fixes of issue #69, round 2 (Filip 10. 12.):
 *
 * - Point 15: the hero of a page shows the image of its card on the home page (`seo.image`,
 *   the first choice of getSolutionPages). The hero image is not localized: one write serves
 *   both languages.
 * - Point 16: the focal point of a photo, so a cropped box (`object-cover`) keeps the camera
 *   in view. Every upload of the file name gets it (Payload renames repeated uploads).
 *
 * Run twice, it changes nothing the second time. Pages are written from their published
 * version and published.
 */

type Block = NonNullable<Page['layout']>[number]

/** Czech slugs of the pages whose hero shows the card image. */
export const HERO_FROM_CARD = ['kontrola-etiket']

/** Focal points in percent of the width and height. */
export const FOCAL_POINTS: { file: string; focalX: number; focalY: number; why: string }[] = [
  // Portrait photo: the camera is in the upper quarter, the belt fills the lower half.
  { file: 'camera-line.jpeg', focalX: 50, focalY: 22, why: 'camera above the belt' },
]

export type PageImagesReport = { updated: string[]; unchanged: string[]; skipped: string[] }

export const PAGE_IMAGES_USAGE =
  'Usage: pnpm seed:page-images [--dry-run] [--production] [--remote=<URL>]'

export const parsePageImagesArgs = (args: string[]): SeedArgs =>
  parseSeedArgs(args, PAGE_IMAGES_USAGE)

const idOf = (value: number | Media | null | undefined): number | null =>
  value == null ? null : typeof value === 'number' ? value : value.id

/** The layout with `image` in the first hero block. Null without a hero block. */
export const withHeroImage = (layout: Block[], image: number): Block[] | null => {
  const at = layout.findIndex((block) => block.blockType === 'hero')
  if (at === -1) return null
  const hero = layout[at] as HeroBlock
  return [...layout.slice(0, at), { ...hero, image }, ...layout.slice(at + 1)]
}

export const applyPageImages = async (
  client: SeoGeoClient,
  { dryRun = false }: { dryRun?: boolean } = {},
): Promise<PageImagesReport> => {
  const report: PageImagesReport = { updated: [], unchanged: [], skipped: [] }
  const write = !dryRun

  for (const slug of HERO_FROM_CARD) {
    const label = `page ${slug}`
    const { docs } = await client.find({
      collection: 'pages',
      where: { slug: { equals: slug } },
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
    const card = idOf(page.seo?.image)
    const layout = page.layout ?? []
    const hero = layout.find((block) => block.blockType === 'hero') as HeroBlock | undefined
    if (!card || !hero) {
      report.skipped.push(`${label} (${card ? 'no hero block' : 'no card image (seo.image)'})`)
      continue
    }
    if (idOf(hero.image) === card) {
      report.unchanged.push(`${label} hero image`)
      continue
    }
    report.updated.push(`${label} hero image ${idOf(hero.image)} -> ${card}`)
    if (write) {
      await client.update({
        collection: 'pages',
        id: page.id,
        locale: 'cs',
        data: { layout: withHeroImage(layout, card)!, _status: 'published' },
      })
    }
  }

  for (const point of FOCAL_POINTS) {
    const { name } = /^(?<name>.*)\.[^.]+$/.exec(point.file)!.groups!
    const found = await client.find({
      collection: 'media',
      where: { filename: { like: name } },
      limit: 100,
      depth: 0,
    })
    const uploads = found.docs.filter((doc) => isUploadOf(point.file, doc.filename))
    if (!uploads.length) report.skipped.push(`media ${point.file} (not uploaded)`)
    for (const doc of uploads) {
      const label = `media ${doc.id} ${doc.filename} focal ${point.focalX}/${point.focalY}`
      if (doc.focalX === point.focalX && doc.focalY === point.focalY) {
        report.unchanged.push(label)
        continue
      }
      report.updated.push(`${label} (was ${doc.focalX}/${doc.focalY}, ${point.why})`)
      if (write) {
        await client.update({
          collection: 'media',
          id: doc.id,
          data: { focalX: point.focalX, focalY: point.focalY },
        })
      }
    }
  }

  return report
}
