// @vitest-environment node
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server'
import { NextRequest } from 'next/server'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import nextConfig from '../../next.config'
import { NOT_FOUND_SLUG, notFoundRewrite, toIndex, type KnownPaths } from '@/lib/knownPaths'
import { createNotFoundGate, INDEX_TTL_MS, MISS_REFRESH_MS } from '@/lib/notFoundGate'
import { clientIp, createRateLimiter } from '@/lib/rateLimit'
import { securityHeaders } from '@/lib/securityHeaders'

/** Audit 2026-12-21: security headers, form rate limit IP and memory, 404 without queries. */

const KNOWN: KnownPaths = {
  pages: ['cenik', 'pricing', 'kontakt', 'contact'],
  posts: ['zmetkovitost', 'cut-reject-rates'],
  caseStudies: ['crocodille', 'crocodille-en'],
  redirects: ['/old-page', '/cs/stara-stranka', '/en/case-studies/old-study'],
}

describe('security headers', () => {
  it('next.config sends the headers on every path and no X-Powered-By', async () => {
    expect(nextConfig.poweredByHeader).toBe(false)
    const rules = await nextConfig.headers!()
    const all = rules.find((rule) => rule.source === '/:path*' && !rule.has)
    const keys = Object.fromEntries((all?.headers ?? []).map((h) => [h.key, h.value]))
    expect(keys).toMatchObject({
      'Content-Security-Policy': "frame-ancestors 'self'",
      'X-Frame-Options': 'SAMEORIGIN',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Strict-Transport-Security': 'max-age=31536000',
    })
    // Payload adds its own X-Powered-By header unless the flag is false.
    const powered = rules.flatMap((rule) => rule.headers).filter((h) => /powered/i.test(h.key))
    expect(powered).toEqual([])
  })

  it('keeps the CSP to frame-ancestors only (GTM and Ads load scripts freely)', () => {
    const csp = securityHeaders.find((h) => h.key === 'Content-Security-Policy')?.value
    expect(csp).toBe("frame-ancestors 'self'")
  })
})

describe('clientIp', () => {
  const ip = (headers: Record<string, string>, hops?: number) =>
    clientIp(new Headers(headers), hops)

  it('takes the right-most X-Forwarded-For entry, the one that Traefik appended', () => {
    expect(ip({ 'x-forwarded-for': '198.51.100.7' })).toBe('198.51.100.7')
    // A client that sends its own header gets it in front, Traefik appends the real peer.
    expect(ip({ 'x-forwarded-for': '203.0.113.1, 198.51.100.7' })).toBe('198.51.100.7')
    expect(ip({ 'x-forwarded-for': ' 203.0.113.1 ,, 198.51.100.7 , ' })).toBe('198.51.100.7')
  })

  it('a spoofed first entry does not change the key', () => {
    const keys = new Set(
      [1, 2, 3, 4, 5, 6].map((n) => ip({ 'x-forwarded-for': `203.0.113.${n}, 198.51.100.7` })),
    )
    expect([...keys]).toEqual(['198.51.100.7'])
  })

  it('counts more trusted hops from the right', () => {
    expect(ip({ 'x-forwarded-for': '203.0.113.1, 198.51.100.7, 10.0.0.2' }, 2)).toBe('198.51.100.7')
    expect(ip({ 'x-forwarded-for': '198.51.100.7' }, 3)).toBe('198.51.100.7')
  })

  it('falls back to X-Real-Ip, then to one shared bucket', () => {
    expect(ip({ 'x-real-ip': '198.51.100.9' })).toBe('198.51.100.9')
    expect(ip({ 'x-forwarded-for': ' , ', 'x-real-ip': '198.51.100.9' })).toBe('198.51.100.9')
    expect(ip({})).toBe('unknown')
  })
})

describe('createRateLimiter memory', () => {
  it('drops keys without a hit in the window', () => {
    const limited = createRateLimiter({ windowMs: 1000, max: 2 })
    for (let n = 0; n < 50; n++) limited(`k${n}`, 100)
    expect(limited.size()).toBe(50)
    // The first call after a full window sweeps the old keys.
    expect(limited('new', 1200)).toBe(false)
    expect(limited.size()).toBe(1)
  })

  it('keeps a key that still has hits in the window, and its limit', () => {
    const limited = createRateLimiter({ windowMs: 1000, max: 1 })
    limited('old', 0)
    limited('a', 900)
    expect(limited('a', 1000)).toBe(true) // the hit at 900 is still in the window
    expect(limited.size()).toBe(1) // 'old' swept
  })

  it('never holds more than maxKeys keys and drops the least recently used', () => {
    const limited = createRateLimiter({ windowMs: 60_000, max: 1, maxKeys: 3 })
    limited('a', 1)
    limited('b', 2)
    limited('c', 3)
    expect(limited('a', 4)).toBe(true) // 'a' is limited and now the most recent key
    limited('d', 5) // drops 'b', the least recently used
    expect(limited.size()).toBe(3)
    expect(limited('a', 6)).toBe(true)
    expect(limited('b', 7)).toBe(false)
    for (let n = 0; n < 1000; n++) limited(`x${n}`, 8)
    expect(limited.size()).toBe(3)
  })
})

describe('notFoundRewrite', () => {
  const index = toIndex(KNOWN)
  const rewrite = (path: string) => notFoundRewrite(path, index)
  const shared = (locale: string) => `/${locale}/${NOT_FOUND_SLUG}`

  it('lets known pages, both locales and translated slugs through', () => {
    expect(rewrite('/cs/cenik')).toBeNull()
    expect(rewrite('/en/pricing')).toBeNull()
    // Slug of the other locale: the page answers the 308 of issue #53.
    expect(rewrite('/en/cenik')).toBeNull()
    expect(rewrite('/cs/blog/cut-reject-rates')).toBeNull()
    expect(rewrite('/en/case-studies/crocodille')).toBeNull()
  })

  it('lets redirect sources through, prefixed and unprefixed', () => {
    expect(rewrite('/cs/stara-stranka')).toBeNull()
    expect(rewrite('/en/old-page')).toBeNull() // middleware turned /old-page into /en/old-page
    expect(rewrite('/en/case-studies/old-study')).toBeNull()
    expect(rewrite('/cs/case-studies/old-study')).toBe(shared('cs'))
  })

  it('sends unknown document paths to the shared 404 path', () => {
    expect(rewrite('/cs/wp-login')).toBe(shared('cs'))
    expect(rewrite('/en/perf-audit-probe-20261221')).toBe(shared('en'))
    expect(rewrite('/en/blog/wp-admin')).toBe(shared('en'))
    expect(rewrite('/cs/case-studies/nope')).toBe(shared('cs'))
    expect(rewrite('/cs/%C5%BElut%C3%BD')).toBe(shared('cs'))
    expect(rewrite('/cs/%E0%A4%A')).toBe(shared('cs')) // malformed escape
  })

  it('leaves every other path alone', () => {
    for (const path of [
      '/',
      '/cs',
      '/cs/',
      '/cs/blog',
      '/cs/case-studies',
      '/cs/home',
      `/cs/${NOT_FOUND_SLUG}`,
      '/cs/blog/page/2',
      '/cs/blog/rss.xml',
      '/cs/a/b',
      '/cs/a/b/c',
      '/de/foo',
      '/admin',
      '/api/known-paths',
      '/sitemap.xml',
    ]) {
      expect(rewrite(path), path).toBeNull()
    }
  })
})

describe('createNotFoundGate', () => {
  const clock = () => {
    let t = 1_000_000
    return { now: () => t, tick: (ms: number) => (t += ms) }
  }

  it('fails open when the index cannot load, and does not retry on each request', async () => {
    const c = clock()
    const gate = createNotFoundGate(c.now)
    const load = vi.fn(async (): Promise<KnownPaths> => {
      throw new Error('down')
    })
    expect(await gate('/cs/wp-login', load)).toBeNull()
    expect(await gate('/cs/wp-login2', load)).toBeNull()
    expect(load).toHaveBeenCalledTimes(1)
    c.tick(MISS_REFRESH_MS)
    expect(await gate('/cs/wp-login3', load)).toBeNull()
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('loads once for many requests and answers from memory', async () => {
    const c = clock()
    const gate = createNotFoundGate(c.now)
    const load = vi.fn(async () => KNOWN)
    const results = await Promise.all(
      ['/cs/cenik', '/cs/x1', '/cs/x2', '/en/pricing'].map((p) => gate(p, load)),
    )
    expect(results).toEqual([null, `/cs/${NOT_FOUND_SLUG}`, `/cs/${NOT_FOUND_SLUG}`, null])
    expect(load).toHaveBeenCalledTimes(1)
    // A scan of 100 random slugs inside MISS_REFRESH_MS: no new load.
    for (let n = 0; n < 100; n++) await gate(`/cs/scan-${n}`, load)
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('finds a page published after the last load: an old index reloads before a 404', async () => {
    const c = clock()
    const gate = createNotFoundGate(c.now)
    let paths = KNOWN
    const load = vi.fn(async () => paths)
    expect(await gate('/cs/nova-stranka', load)).toBe(`/cs/${NOT_FOUND_SLUG}`)
    paths = { ...KNOWN, pages: [...KNOWN.pages, 'nova-stranka'] }
    c.tick(MISS_REFRESH_MS)
    expect(await gate('/cs/nova-stranka', load)).toBeNull()
    expect(load).toHaveBeenCalledTimes(2)
    // A known path never waits for a reload while the index is fresh.
    c.tick(MISS_REFRESH_MS)
    expect(await gate('/cs/cenik', load)).toBeNull()
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('does not use an index older than the TTL when the reload fails', async () => {
    const c = clock()
    const gate = createNotFoundGate(c.now)
    let fail = false
    const load = vi.fn(async () => {
      if (fail) throw new Error('down')
      return KNOWN
    })
    expect(await gate('/cs/x', load)).toBe(`/cs/${NOT_FOUND_SLUG}`)
    fail = true
    c.tick(INDEX_TTL_MS)
    expect(await gate('/cs/x', load)).toBeNull()
  })
})

describe('proxy with the known-path index', () => {
  const fetchMock = vi.fn(
    async () =>
      new Response(JSON.stringify(KNOWN), { headers: { 'content-type': 'application/json' } }),
  )
  let proxy: (request: NextRequest) => Promise<Response>
  let proxyConfig: { matcher: string[] }

  beforeAll(async () => {
    vi.stubGlobal('fetch', fetchMock)
    vi.resetModules()
    const proxyModule = await import('@/proxy')
    proxy = proxyModule.default
    proxyConfig = proxyModule.config
  })
  afterAll(() => {
    vi.unstubAllGlobals()
  })

  const run = (path: string, cookie?: string) =>
    proxy(new NextRequest(`http://localhost${path}`, { headers: cookie ? { cookie } : {} }))

  it('rewrites an unknown slug to the shared 404 path', async () => {
    const res = await run('/cs/wp-login')
    expect(res.headers.get('x-middleware-rewrite')).toBe(`http://localhost/cs/${NOT_FOUND_SLUG}`)
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/known-paths$/),
      expect.anything(),
    )
  })

  it('passes a known page and a redirect source as before', async () => {
    for (const path of ['/cs/cenik', '/en/cenik', '/cs/stara-stranka']) {
      const res = await run(path)
      expect(res.headers.get('x-middleware-rewrite'), path).toBeNull()
    }
  })

  it('does not check paths in draft mode (drafts are not in the index)', async () => {
    const res = await run('/cs/koncept-stranky', '__prerender_bypass=1')
    expect(res.headers.get('x-middleware-rewrite')).toBeNull()
  })

  it('sends unknown paths with a dot to the shared 404 path too', async () => {
    for (const path of ['/en/.env.bak', '/cs/wp-login.php', '/cs/blog/x.php']) {
      const res = await run(path)
      expect(res.headers.get('x-middleware-rewrite'), path).toMatch(
        new RegExp(`/(cs|en)/${NOT_FOUND_SLUG}$`),
      )
    }
  })

  it('lets the RSS route and markdown versions through as before', async () => {
    const rss = await run('/cs/blog/rss.xml')
    expect(rss.headers.get('x-middleware-rewrite')).toBeNull()
    expect(rss.headers.get('x-middleware-next')).toBe('1')
    const md = await run('/cs/cenik.md')
    expect(md.headers.get('x-middleware-rewrite')).toBe('http://localhost/markdown/cs/cenik')
    const unknownMd = await run('/cs/neznama.md')
    expect(unknownMd.headers.get('x-middleware-rewrite')).toBe(
      'http://localhost/markdown/cs/neznama',
    )
  })

  it('the matcher sends document paths with a dot to the proxy, static files not', () => {
    const matches = (url: string) => unstable_doesMiddlewareMatch({ config: proxyConfig, url })
    expect(matches('/en/.env.bak')).toBe(true)
    expect(matches('/cs/wp-login.php')).toBe(true)
    expect(matches('/cs/blog/x.php')).toBe(true)
    expect(matches('/cs/cenik')).toBe(true)
    expect(matches('/logo.svg')).toBe(false)
    expect(matches('/api/known-paths')).toBe(false)
    expect(matches('/admin')).toBe(false)
    expect(matches('/_next/static/chunks/a.js')).toBe(false)
    expect(matches('/cs/a/b.c')).toBe(false)
  })
})
