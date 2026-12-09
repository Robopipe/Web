import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
} from '@playwright/test'

/**
 * Issue #73: markdown version of pages. Only HTTP requests, no browser and no
 * Payload boot. Needs a seeded server at E2E_BASE_URL.
 */

const baseURL = process.env.E2E_BASE_URL || `http://localhost:${process.env.PORT || '3000'}`
const SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL || baseURL

const PAGES = ['/cs', '/en', '/cs/cenik', '/en/pricing', '/cs/blog', '/en/case-studies']
const MARKDOWN_TYPE = 'text/markdown; charset=utf-8'

let api: APIRequestContext
test.beforeAll(async () => {
  api = await playwrightRequest.newContext({ baseURL })
})
test.afterAll(async () => api.dispose())

test.describe('markdown version (issue #73)', () => {
  for (const path of PAGES) {
    test(`${path}.md and ${path} with Accept: text/markdown give the same markdown`, async () => {
      const md = await api.get(`${path}.md`)
      expect(md.status()).toBe(200)
      expect(md.headers()['content-type']).toBe(MARKDOWN_TYPE)
      expect(md.headers()['vary']).toContain('Accept')
      const body = await md.text()
      expect(body).toMatch(/^# \S/)
      expect(body).not.toMatch(/<script|<nav|<footer/i)

      const negotiated = await api.get(path, { headers: { Accept: 'text/markdown' } })
      expect(negotiated.headers()['content-type']).toBe(MARKDOWN_TYPE)
      expect(await negotiated.text()).toBe(body)
    })
  }

  test('a browser Accept header still gets HTML with the markdown alternate link', async () => {
    const res = await api.get('/cs/cenik', {
      headers: { Accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
    })
    expect(res.headers()['content-type']).toContain('text/html')
    expect(await res.text()).toContain(
      `<link rel="alternate" type="text/markdown" href="${SERVER_URL}/cs/cenik.md"/>`,
    )
  })

  test('the pricing markdown has a table and absolute links', async () => {
    const body = await (await api.get('/en/pricing.md')).text()
    expect(body).toContain('| Plan | Price | Note |')
    expect(body).not.toMatch(/\]\(\//)
  })

  test('pages outside the sitemap answer 404', async () => {
    for (const path of ['/cs/neexistuje.md', '/en/cenik.md', '/cs/blog/page/2.md']) {
      const res = await api.get(path)
      expect(res.status(), path).toBe(404)
    }
    const negotiated = await api.get('/cs/neexistuje', { headers: { Accept: 'text/markdown' } })
    expect(negotiated.status()).toBe(404)
  })

  test('llms.txt links the markdown versions in cs and en', async () => {
    const text = await (await api.get('/llms.txt')).text()
    expect(text).toContain(`(${SERVER_URL}/cs/cenik.md)`)
    expect(text).toContain(`(${SERVER_URL}/en/pricing.md)`)
  })
})
