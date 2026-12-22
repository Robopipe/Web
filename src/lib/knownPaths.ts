/**
 * Known public paths (audit 2026-12-21, performance issue 1).
 *
 * A request for an unknown slug used to render the page on demand: about 12 database
 * queries, then a new ISR cache entry for each distinct URL. Bot scans (`/cs/wp-login`, …)
 * so grew the cache without limit. The proxy now checks each document path against this
 * index first and rewrites an unknown one to one shared 404 path (`NOT_FOUND_SLUG`). That
 * path renders the normal 404 page once and then comes from the cache.
 *
 * The index is wide on purpose. A path is known when its slug is a published slug of the
 * collection in any locale (so the redirect from a slug of the other locale, issue #53,
 * still runs in the page), or when a `redirects` entry starts at it. Everything that the
 * page could answer with 200 or a redirect stays known.
 */
import { locales } from '@/i18n/routing'

export type KnownPaths = {
  /** Published page slugs, all locales. */
  pages: string[]
  /** Published post slugs, all locales. */
  posts: string[]
  /** Published case study slugs, all locales. */
  caseStudies: string[]
  /** `from` paths of the `redirects` collection. */
  redirects: string[]
}

/** Slug of the shared 404 path. The page answers 404 for it before any query. */
export const NOT_FOUND_SLUG = '__not-found'

/** Internal route that serves the index to the proxy. */
export const KNOWN_PATHS_ROUTE = '/api/known-paths'

export type KnownPathsIndex = {
  pages: Set<string>
  posts: Set<string>
  caseStudies: Set<string>
  redirects: Set<string>
}

export const toIndex = (paths: KnownPaths): KnownPathsIndex => ({
  pages: new Set(paths.pages),
  posts: new Set(paths.posts),
  caseStudies: new Set(paths.caseStudies),
  redirects: new Set(paths.redirects),
})

const decode = (segment: string): string => {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

/** Static segments under a locale. They have their own routes and are never document slugs. */
const SECTIONS = new Set(['blog', 'case-studies'])

/**
 * The shared 404 path for `pathname`, when `pathname` is a document path that no published
 * document and no redirect answers. Null for every other path: the request then runs as
 * before. Only `/{locale}/{slug}`, `/{locale}/blog/{slug}` and
 * `/{locale}/case-studies/{slug}` are checked.
 */
export const notFoundRewrite = (pathname: string, index: KnownPathsIndex): string | null => {
  const parts = pathname.split('/')
  // ['', locale, a] or ['', locale, section, slug]
  if (parts[0] !== '' || (parts.length !== 3 && parts.length !== 4)) return null
  const locale = parts[1]
  if (!(locales as readonly string[]).includes(locale)) return null
  const shared = `/${locale}/${NOT_FOUND_SLUG}`

  if (parts.length === 3) {
    const slug = decode(parts[2])
    if (!slug || SECTIONS.has(slug) || slug === 'home' || slug === NOT_FOUND_SLUG) return null
    if (index.pages.has(slug)) return null
    if (index.redirects.has(`/${locale}/${slug}`) || index.redirects.has(`/${slug}`)) return null
    return shared
  }

  const [, , section, rawSlug] = parts
  const slug = decode(rawSlug)
  if (!slug) return null
  if (section === 'blog') {
    // /{locale}/blog/rss.xml is a route of its own.
    if (slug === 'rss.xml') return null
    return index.posts.has(slug) ? null : shared
  }
  if (section === 'case-studies') {
    if (index.caseStudies.has(slug)) return null
    if (index.redirects.has(`/${locale}/case-studies/${slug}`)) return null
    return shared
  }
  return null
}
