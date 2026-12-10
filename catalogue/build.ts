import fs from 'node:fs'
import path from 'node:path'

import { chromium } from '@playwright/test'

import { PRICING_SLUGS } from '../src/lib/paths'
import {
  comparisonFromCopy,
  pricingTiersFrom,
  visionPricesFrom,
  type ComparisonCopy,
} from '../src/lib/variantComparison'
import type { CaseStudy, Page, SiteSetting } from '../src/payload-types'

import { priceDifferences, themeColors } from './prices'
import { catalogueSourceHash, distFiles } from './sourceHash'
import {
  MAX_PAGES,
  renderCatalogue,
  type CatalogueContent,
  type CatalogueReference,
} from './template'

/**
 * Builds the catalogue PDF (issue #69) from catalogue/content/{cs,en}.json, the variant facts
 * of seed-assets/copy/two-variants/{cs,en}.json and the admin data of a running site: the tiers
 * and the "Robopipe Vision" row of the pricing page, case studies and contact details. Google
 * Chrome renders it, nothing is downloaded.
 *
 *   pnpm catalogue:build --base=https://robopipe.io --locale=all
 *   pnpm catalogue:build --base=http://localhost:3000 --locale=cs
 *
 * Output: catalogue/dist/robopipe-catalogue-{locale}.pdf. The build stops when a page
 * overflows, when there are more than 6 pages or when the admin prices differ from the prices
 * the examples were written with.
 */

type Locale = 'cs' | 'en'
// Run from the repository root, like the seed scripts.
const ROOT = process.cwd()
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

const getJson = async <T>(base: string, apiPath: string): Promise<T> => {
  const response = await fetch(`${base}${apiPath}`, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok) throw new Error(`GET ${apiPath}: ${response.status}`)
  return (await response.json()) as T
}

const pricingLayout = async (base: string, locale: Locale): Promise<Page['layout']> => {
  const slug = encodeURIComponent(PRICING_SLUGS[locale])
  const { docs } = await getJson<{ docs: Page[] }>(
    base,
    `/api/pages?where[slug][equals]=${slug}&locale=${locale}&depth=0&limit=1`,
  )
  if (!docs[0]) throw new Error(`No pricing page "${PRICING_SLUGS[locale]}" on ${base}`)
  return docs[0].layout
}

const readContent = (locale: Locale): CatalogueContent =>
  JSON.parse(fs.readFileSync(path.join(ROOT, 'catalogue/content', `${locale}.json`), 'utf8'))

/** Variant facts. The pricing page has no variant comparison since pricing round 1 (10. 12.). */
const readFacts = (locale: Locale) => {
  const file = path.join(ROOT, 'seed-assets/copy/two-variants', `${locale}.json`)
  const { comparison } = JSON.parse(fs.readFileSync(file, 'utf8')) as {
    comparison: ComparisonCopy
  }
  return comparisonFromCopy(comparison)
}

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
      const layout = await pricingLayout(base, locale)
      const facts = readFacts(locale)
      const tiers = pricingTiersFrom(layout)
      const visionPrices = visionPricesFrom(layout)
      if (!Object.keys(visionPrices).length) {
        throw new Error(`${locale}: the tier comparison has no "Robopipe Vision" row.`)
      }

      // The examples carry numbers. They must match the admin prices they were written with.
      const priceLayout =
        content.pricesAtWriting.locale === locale
          ? layout
          : await pricingLayout(base, content.pricesAtWriting.locale)
      const differences = priceDifferences(
        content.pricesAtWriting.tiers,
        pricingTiersFrom(priceLayout),
        visionPricesFrom(priceLayout),
      )
      if (differences.length) {
        throw new Error(
          `${locale}: the admin prices changed. Rewrite "examples" and "pricesAtWriting" in ` +
            `catalogue/content/${locale}.json:\n  ${differences.join('\n  ')}`,
        )
      }

      const studies = await getJson<{ docs: CaseStudy[] }>(
        base,
        `/api/case-studies?locale=${locale}&depth=0&limit=3&sort=-featured`,
      )
      const references: CatalogueReference[] = studies.docs.map((study) => ({
        customer: study.customer ?? '',
        title: study.title,
        excerpt: study.excerpt,
      }))
      const settings = await getJson<SiteSetting>(
        base,
        `/api/globals/site-settings?locale=${locale}&depth=0`,
      )

      const html = renderCatalogue({
        locale,
        content,
        facts,
        tiers,
        visionPrices,
        references,
        contact: { email: settings.contactEmail, phone: settings.contact?.phone },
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
      if (sections.length > MAX_PAGES) {
        throw new Error(`${locale}: ${sections.length} pages, the limit is ${MAX_PAGES}.`)
      }
      const overflowing = sections.filter((section) => section.overflow > 1)
      if (overflowing.length) {
        throw new Error(
          `${locale}: content overflows page ${overflowing
            .map((section) => `${section.page} by ${section.overflow}px`)
            .join(', ')}. Shorten the texts in catalogue/content/${locale}.json.`,
        )
      }
      const { pdf: file, source } = distFiles(locale, ROOT)
      await page.pdf({ path: file, format: 'A4', printBackground: true, preferCSSPageSize: true })
      // Source fingerprint for the e2e test `catalogueFresh` (S1).
      fs.writeFileSync(source, `${catalogueSourceHash(locale, ROOT)}\n`)
      if (preview) {
        // PNG per page, for a review without a PDF viewer (machines without poppler).
        const nodes = await page.$$('section.page')
        for (const [i, node] of nodes.entries()) {
          await node.screenshot({
            path: path.join(outDir, `robopipe-catalogue-${locale}-${i + 1}.png`),
          })
        }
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
