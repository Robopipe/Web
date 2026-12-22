import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { GET } from '@/app/api/health/route'

/**
 * Perf audit 2026-12-21, issue 3: the Docker HEALTHCHECK asks /api/health. The route must
 * answer 200 without the database, and the Dockerfile must point at it.
 */
describe('/api/health', () => {
  it('answers 200 with a short body and no cache', async () => {
    const res = GET()
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('ok')
    expect(res.headers.get('cache-control')).toBe('no-store')
  })

  it('imports nothing that reads data', () => {
    const source = readFileSync('src/app/api/health/route.ts', 'utf8')
    expect(source).not.toMatch(/^import /m)
  })

  it('is the target of the Dockerfile HEALTHCHECK', () => {
    const dockerfile = readFileSync('Dockerfile', 'utf8')
    expect(dockerfile).toMatch(/^HEALTHCHECK .*--start-period=60s/m)
    expect(dockerfile).toContain('/api/health')
  })
})
