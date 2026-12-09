/**
 * Content negotiation for the markdown version of a page (issue #73).
 * Markdown wins only when the client names `text/markdown` with a higher
 * quality than `text/html`, or with the same quality and earlier in the list.
 * Wildcards (`*\/*`, `text/*`) never select markdown, so browsers get HTML.
 */
type MediaRange = { type: string; q: number; index: number }

const parseAccept = (header: string): MediaRange[] =>
  header
    .split(',')
    .map((part, index) => {
      const [type, ...params] = part.trim().split(';')
      const qParam = params.map((p) => p.trim()).find((p) => p.startsWith('q='))
      const q = qParam ? Number(qParam.slice(2)) : 1
      return { type: type.trim().toLowerCase(), q: Number.isFinite(q) ? q : 0, index }
    })
    .filter((range) => range.type)

export const prefersMarkdown = (accept: string | null | undefined): boolean => {
  if (!accept) return false
  const ranges = parseAccept(accept)
  const markdown = ranges.find((r) => r.type === 'text/markdown')
  if (!markdown || markdown.q <= 0) return false
  const html = ranges.find((r) => r.type === 'text/html')
  if (!html) return true
  return markdown.q > html.q || (markdown.q === html.q && markdown.index < html.index)
}

/** A site path with a `.md` suffix (`/cs/cenik.md`, `/en.md`) and its HTML path. */
export const MARKDOWN_SUFFIX = /^(\/(?:cs|en)(?:\/[^.]+)?)\.md$/

export const htmlPathOfMarkdown = (pathname: string): string | null =>
  pathname.match(MARKDOWN_SUFFIX)?.[1] ?? null

/** Path of the markdown version of a site path: `/cs` gives `/cs.md`. */
export const markdownPath = (path: string): string => `${path.replace(/\/+$/, '')}.md`
