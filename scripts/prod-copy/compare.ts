/**
 * Compares the reader text of a local copy with a live site (issue #81): all strings of the
 * pages, globals and case studies, both languages. IDs and dates are left out, because media
 * and blocks get other IDs in a copy. Read only on both sides.
 *
 *   npx tsx scripts/prod-copy/compare.ts [base-url]      (DATABASE_URL = the local copy)
 */
import 'dotenv/config'

import config from '@payload-config'
import { getPayload } from 'payload'

process.env.PAYLOAD_MIGRATING = 'true'
const base = process.argv[2] || 'https://robopipe.io'
const SKIP = /^(id|createdAt|updatedAt|_status|blockType|blockName|filename|url|thumbnailURL|mimeType|publishedAt|version)$/

/** All strings of a document with their key, sorted, so the order of blocks does not matter. */
const strings = (value: unknown, key = '', out: string[] = []): string[] => {
  if (typeof value === 'string') {
    if (!SKIP.test(key) && value.trim()) out.push(`${key}: ${value.trim()}`)
  } else if (Array.isArray(value)) value.forEach((v) => strings(v, key, out))
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) if (!SKIP.test(k)) strings(v, k, out)
  }
  return out
}

const diff = (name: string, live: unknown, copy: unknown): number => {
  const a = strings(live).sort()
  const b = strings(copy).sort()
  const onlyLive = a.filter((s) => !b.includes(s))
  const onlyCopy = b.filter((s) => !a.includes(s))
  const status = onlyLive.length + onlyCopy.length ? 'DIFF' : 'same'
  console.log(`${status} ${name} (${a.length} texts)`)
  for (const s of onlyLive.slice(0, 5)) console.log(`   live only: ${s.slice(0, 150)}`)
  for (const s of onlyCopy.slice(0, 5)) console.log(`   copy only: ${s.slice(0, 150)}`)
  return onlyLive.length + onlyCopy.length
}

const run = async () => {
  const payload = await getPayload({ config })
  const get = async (path: string) => (await fetch(`${base}${path}`)).json()
  let total = 0
  for (const locale of ['cs', 'en'] as const) {
    const live = await get(`/api/pages?limit=100&depth=0&locale=${locale}`)
    const copy = await payload.find({ collection: 'pages', limit: 100, depth: 0, locale })
    const bySlug = new Map(copy.docs.map((d) => [d.slug, d]))
    for (const page of live.docs) total += diff(`${locale} page ${page.slug}`, page, bySlug.get(page.slug) ?? {})
    for (const g of ['header', 'footer', 'case-study-common'] as const) {
      total += diff(`${locale} global ${g}`, await get(`/api/globals/${g}?depth=0&locale=${locale}`),
        await payload.findGlobal({ slug: g, depth: 0, locale }))
    }
    const liveCs = await get(`/api/case-studies?limit=100&depth=0&locale=${locale}`)
    const copyCs = await payload.find({ collection: 'case-studies', limit: 100, depth: 0, locale })
    const csBySlug = new Map(copyCs.docs.map((d) => [d.slug, d]))
    for (const c of liveCs.docs) total += diff(`${locale} case study ${c.slug}`, c, csBySlug.get(c.slug) ?? {})
  }
  console.log(`differences: ${total}`)
  process.exit(0)
}
run().catch((e) => {
  console.error(e)
  process.exit(1)
})
