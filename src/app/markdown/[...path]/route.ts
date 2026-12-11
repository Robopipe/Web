import { markdownForPath } from '@/lib/markdown'
import { absoluteUrl } from '@/lib/paths'

export const revalidate = 600

// Rendered on the first request, then cached like the HTML pages.
export async function generateStaticParams() {
  return []
}

type Context = { params: Promise<{ path: string[] }> }

/**
 * Markdown version of a public page (issue #73). The proxy rewrites `/cs/cenik.md`
 * and `/cs/cenik` with `Accept: text/markdown` to `/markdown/cs/cenik`. A direct
 * request to /markdown/... never gets here: the proxy sends it to the locale routes.
 */
export async function GET(_request: Request, { params }: Context): Promise<Response> {
  const { path } = await params
  const sitePath = `/${path.map(decodeURIComponent).join('/')}`
  const body = await markdownForPath(sitePath)
  const headers: Record<string, string> = {
    'Content-Type': 'text/markdown; charset=utf-8',
    Vary: 'Accept',
  }
  if (body === null) return new Response('Not found\n', { status: 404, headers })
  return new Response(body, {
    headers: { ...headers, Link: `<${absoluteUrl(sitePath)}>; rel="canonical"` },
  })
}
