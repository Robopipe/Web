import { getKnownPaths } from '@/lib/queries'

export const dynamic = 'force-dynamic'

/**
 * Index of known public document paths for the proxy (audit 2026-12-21, see
 * `src/lib/knownPaths.ts`). The data is public: published slugs and redirect sources. The
 * proxy asks at most once every few seconds. A short in-process cache keeps direct calls cheap.
 */
const MAX_AGE_MS = 5_000
let cached: { at: number; body: string } | null = null
let pending: Promise<string> | null = null

const load = async (): Promise<string> => {
  if (cached && Date.now() - cached.at < MAX_AGE_MS) return cached.body
  pending ??= getKnownPaths()
    .then((paths) => {
      const body = JSON.stringify(paths)
      cached = { at: Date.now(), body }
      return body
    })
    .finally(() => {
      pending = null
    })
  return pending
}

export async function GET(): Promise<Response> {
  return new Response(await load(), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}
