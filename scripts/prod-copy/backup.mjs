#!/usr/bin/env node
/**
 * Read-only backup of the production content through the Payload REST API (issue #81).
 * The pre-merge check (scripts/release/check.sh) restores it into a local database, so that
 * migrations and `next build` run against the same content as production.
 *
 *   SEED_REMOTE_EMAIL=… SEED_REMOTE_PASSWORD=… node scripts/prod-copy/backup.mjs <out-dir> [base-url]
 *
 * No personal data: leads, newsletter subscribers, users, jobs and preferences are left out.
 * The google-ads-export global (credential hash) is left out too. Only GET requests after login.
 */
import fs from 'node:fs'
import path from 'node:path'

const [outDir, base = 'https://robopipe.io'] = process.argv.slice(2)
if (!outDir) {
  console.error('Usage: node scripts/prod-copy/backup.mjs <out-dir> [base-url]')
  process.exit(1)
}
const email = process.env.SEED_REMOTE_EMAIL
const password = process.env.SEED_REMOTE_PASSWORD
if (!email || !password) {
  console.error('Set SEED_REMOTE_EMAIL and SEED_REMOTE_PASSWORD (a Payload account).')
  process.exit(1)
}

export const COLLECTIONS = [
  'media',
  'categories',
  'authors',
  'blog-topics',
  'testimonials',
  'videos',
  'faqs',
  'case-studies',
  'pages',
  'posts',
  'redirects',
  // Applied content migrations (issue #81). A 404 on a production before #81 is expected.
  'content-migrations',
]
export const VERSIONED = ['pages', 'posts', 'case-studies']
export const GLOBALS = ['header', 'footer', 'site-settings', 'case-study-common', 'blog-ai']

const login = await fetch(`${base}/api/users/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password }),
})
if (!login.ok) {
  console.error(`Login failed: HTTP ${login.status}`)
  process.exit(1)
}
const { token } = await login.json()
const get = async (url) => {
  const res = await fetch(url, { headers: { Authorization: `JWT ${token}` } })
  return { status: res.status, body: res.ok ? await res.json() : null }
}

const dumpCollection = async (pathName, extra = {}) => {
  const docs = []
  for (let page = 1; ; page++) {
    const q = new URLSearchParams({ limit: '100', page: String(page), depth: '0', locale: 'all', ...extra })
    const { status, body } = await get(`${base}/api/${pathName}?${q}`)
    if (status !== 200) return { status }
    docs.push(...body.docs)
    if (!body.hasNextPage) return { status, totalDocs: body.totalDocs, docs }
  }
}

fs.mkdirSync(outDir, { recursive: true })
const summary = { base, takenAt: new Date().toISOString() }
const write = (name, data) => fs.writeFileSync(path.join(outDir, name), JSON.stringify(data))

for (const c of COLLECTIONS) {
  const r = await dumpCollection(c, VERSIONED.includes(c) ? { draft: 'true' } : {})
  if (r.status === 200) write(`collection-${c}.json`, r)
  summary[c] = r.status === 200 ? r.docs.length : `HTTP ${r.status}`
}
for (const c of VERSIONED) {
  const r = await dumpCollection(`${c}/versions`)
  if (r.status === 200) write(`versions-${c}.json`, r)
  summary[`${c}/versions`] = r.status === 200 ? r.docs.length : `HTTP ${r.status}`
}
for (const g of GLOBALS) {
  const { status, body } = await get(`${base}/api/globals/${g}?depth=0&locale=all&draft=true`)
  if (status === 200) write(`global-${g}.json`, body)
  summary[`global:${g}`] = status
}
write('summary.json', summary)
console.log(JSON.stringify(summary, null, 1))
const failed = Object.entries(summary).filter(([k, v]) => typeof v === 'string' && v.startsWith('HTTP'))
// case-study-common does not exist before #69: a 404 there is expected on an old production.
if (failed.length) console.log(`Not saved: ${failed.map(([k, v]) => `${k} ${v}`).join(', ')}`)
