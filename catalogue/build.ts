import fs from 'node:fs'
import path from 'node:path'

import { chromium } from '@playwright/test'

import { PRICING_SLUGS } from '../src/lib/paths'
import type { Media, Page, SiteSetting } from '../src/payload-types'

import { themeColors } from './prices'
import { catalogueSourceHash, distFiles } from './sourceHash'
import {
  contactHeroFrom,
  coverFrom,
  customersFrom,
  industriesFrom,
  pricingFrom,
  taskItemsFrom,
  tasksHeadingFrom,
} from './sources'
import { PAGE_COUNT, renderCatalogue, type CatalogueContent, type ContactLabels } from './template'

/**
 * Builds the catalogue PDF (issues #69 and #77): three A4 pages per language. All texts and
 * numbers come from the running site: the home page (cover, tasks, industries, customers), the
 * pricing page (tiers, comparison, Robopipe Vision questions), the contact page and the site
 * settings. catalogue/content/{cs,en}.json holds only the title, the cover photo, the contact
 * person and the links. Google Chrome renders it. The images are embedded in the PDF.
 *
 *   pnpm catalogue:build --base=https://robopipe.io --locale=all
 *   pnpm catalogue:build --base=http://localhost:3000 --locale=cs --preview
 *
 * Output: catalogue/dist/robopipe-catalogue-{locale}.pdf. The build stops when a page
 * overflows or when the catalogue is not exactly three pages.
 */

type Locale = 'cs' | 'en'
// Run from the repository root, like the seed scripts.
const ROOT = process.cwd()
/** Slug of the contact page per locale (its hero is the contact text of page 3). */
const CONTACT_SLUGS: Record<Locale, string> = { cs: 'kontakt', en: 'contact' }
const USAGE = 'Usage: pnpm catalogue:build --base=<URL> [--locale=cs|en|all] [--preview]'

const parseArgs = (args: string[]): { base: string; locales: Locale[]; preview: boolean } => {
  let base = ''
  let locale = 'all'
  let preview = false
  for (const arg of args) {
    const [name, ...rest] = arg.split('=')
    const value = rest.join('=')
    if (arg === '--preview') preview = true
    else if (name === '--base' && value) base = new URL(value).origin
    else if (name === '--locale' && ['cs', 'en', 'all'].includes(value)) locale = value
    else throw new Error(`Unknown argument "${arg}".\n${USAGE}`)
  }
  if (!base) throw new Error(`--base is required.\n${USAGE}`)
  return { base, locales: locale === 'all' ? ['cs', 'en'] : [locale as Locale], preview }
}

const get = async (url: string): Promise<Response> => {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok) throw new Error(`GET ${url}: ${response.status}`)
  return response
}

const getJson = async <T>(base: string, apiPath: string): Promise<T> =>
  (await (await get(`${base}${apiPath}`)).json()) as T

/** A published page by slug, with relations (media, FAQs) one level deep. */
const pageBySlug = async (base: string, slug: string, locale: Locale): Promise<Page> => {
  const { docs } = await getJson<{ docs: Page[] }>(
    base,
    `/api/pages?where[slug][equals]=${encodeURIComponent(slug)}&locale=${locale}&depth=1&limit=1`,
  )
  if (!docs[0]) throw new Error(`No page "${slug}" (${locale}) on ${base}`)
  return docs[0]
}

/** An image as a data URI, so the PDF never depends on a remote file. */
const dataUri = async (url: string, base: string): Promise<string> => {
  const response = await get(new URL(url, base).toString())
  const type = response.headers.get('content-type')?.split(';')[0] ?? 'image/jpeg'
  return `data:${type};base64,${Buffer.from(await response.arrayBuffer()).toString('base64')}`
}

/** The cover photo: the original Payload media file, sharp in print (3024 px ≈ 365 dpi on A4). */
const coverPhoto = async (base: string, filename: string): Promise<string> => {
  const { docs } = await getJson<{ docs: Media[] }>(
    base,
    `/api/media?where[filename][equals]=${encodeURIComponent(filename)}&depth=0&limit=1`,
  )
  const media = docs[0]
  const url = media?.url
  if (!url) throw new Error(`No media "${filename}" on ${base}`)
  return dataUri(url, base)
}

const readContent = (locale: Locale): CatalogueContent =>
  JSON.parse(fs.readFileSync(path.join(ROOT, 'catalogue/content', `${locale}.json`), 'utf8'))

const contactLabels = (locale: Locale): ContactLabels =>
  JSON.parse(fs.readFileSync(path.join(ROOT, 'src/i18n/messages', `${locale}.json`), 'utf8'))
    .contact

const ids = (values: (number | { id: number })[] | null | undefined): number[] =>
  (values ?? []).map((value) => (typeof value === 'number' ? value : value.id))

const run = async () => {
  const { base, locales, preview } = parseArgs(process.argv.slice(2))
  const css = fs.readFileSync(path.join(ROOT, 'catalogue/print.css'), 'utf8')
  const tokens = themeColors(
    fs.readFileSync(path.join(ROOT, 'src/app/(frontend)/styles.css'), 'utf8'),
  )
  // The cover is dark: the white logo.
  const logoSvg = fs.readFileSync(path.join(ROOT, 'public/logo-white.svg'), 'utf8')
  const outDir = path.join(ROOT, 'catalogue/dist')
  fs.mkdirSync(outDir, { recursive: true })

  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    for (const locale of locales) {
      const content = readContent(locale)
      const [home, pricingPage, contactPage, settings] = await Promise.all([
        pageBySlug(base, 'home', locale),
        pageBySlug(base, PRICING_SLUGS[locale], locale),
        pageBySlug(base, CONTACT_SLUGS[locale], locale),
        getJson<SiteSetting>(base, `/api/globals/site-settings?locale=${locale}&depth=0`),
      ])
      const solutionIds = ids(settings.solutions)
      const solutions = await getJson<{ docs: Page[] }>(
        base,
        `/api/pages?where[id][in]=${solutionIds.join(',')}&locale=${locale}&depth=0&limit=${solutionIds.length}`,
      )
      const industries = industriesFrom(home.layout)
      for (const item of industries.items) {
        if (item.image) item.image = await dataUri(item.image, base)
      }

      const html = renderCatalogue({
        locale,
        content,
        cover: { ...coverFrom(home.layout), image: await coverPhoto(base, content.coverImage) },
        pricing: pricingFrom(pricingPage.layout),
        tasks: {
          ...tasksHeadingFrom(home.layout),
          items: taskItemsFrom(solutions.docs, solutionIds),
        },
        industries,
        customers: customersFrom(home.layout),
        contact: {
          ...contactHeroFrom(contactPage.layout),
          email: settings.contactEmail,
          phone: settings.contact?.phone,
          phoneHours: settings.contact?.phoneHours,
          bookingUrl: settings.contact?.bookingUrl,
          address: settings.contact?.address,
          legalName: settings.company?.legalName,
          companyId: settings.company?.companyId,
          labels: contactLabels(locale),
        },
        tokens,
        logoSvg,
        css,
      })

      // 96 dpi A4, so the preview images match the PDF pages.
      const page = await browser.newPage({ viewport: { width: 794, height: 1123 } })
      await page.emulateMedia({ media: 'print' })
      await page.setContent(html, { waitUntil: 'networkidle' })
      await page.evaluate(() => document.fonts.ready)
      const sections = await page.$$eval('section.page', (nodes) =>
        nodes.map((node) => ({
          page: node.getAttribute('data-page'),
          overflow: node.scrollHeight - node.clientHeight,
        })),
      )
      if (sections.length !== PAGE_COUNT) {
        throw new Error(`${locale}: ${sections.length} pages, the catalogue has ${PAGE_COUNT}.`)
      }
      const overflowing = sections.filter((section) => section.overflow > 1)
      if (overflowing.length) {
        throw new Error(
          `${locale}: content overflows page ${overflowing
            .map((section) => `${section.page} by ${section.overflow}px`)
            .join(', ')}. Shorten the texts or tighten catalogue/print.css.`,
        )
      }
      const { pdf: file, source } = distFiles(locale, ROOT)
      await page.pdf({ path: file, format: 'A4', printBackground: true, preferCSSPageSize: true })
      // Source fingerprint for the e2e test `catalogueFresh` (S1).
      fs.writeFileSync(source, `${catalogueSourceHash(locale, ROOT)}\n`)
      if (preview) {
        // PNG per page at 2x, for a review without a PDF viewer (machines without poppler).
        const shot = await browser.newPage({
          viewport: { width: 794, height: 1123 },
          deviceScaleFactor: 2,
        })
        await shot.emulateMedia({ media: 'print' })
        await shot.setContent(html, { waitUntil: 'networkidle' })
        await shot.evaluate(() => document.fonts.ready)
        const nodes = await shot.$$('section.page')
        for (const [i, node] of nodes.entries()) {
          await node.screenshot({
            path: path.join(outDir, `robopipe-catalogue-${locale}-${i + 1}.png`),
          })
        }
        await shot.close()
      }
      await page.close()
      console.log(`${locale}: ${sections.length} pages → ${path.relative(ROOT, file)}`)
    }
  } finally {
    await browser.close()
  }
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
