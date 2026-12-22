import { hasLocale } from 'next-intl'
import createMiddleware from 'next-intl/middleware'
import { NextResponse, type NextRequest } from 'next/server'

import { LOCALE_COOKIE, routing } from './i18n/routing'
import { localeFromAcceptLanguage } from './lib/acceptLanguage'
import { blogPageRedirect } from './lib/blogPageRedirect'
import { KNOWN_PATHS_ROUTE, type KnownPaths } from './lib/knownPaths'
import { htmlPathOfMarkdown, prefersMarkdown } from './lib/markdown/negotiate'
import { createNotFoundGate } from './lib/notFoundGate'

// Locale detection order: an explicit path prefix always wins. On the root `/`,
// a stored choice (NEXT_LOCALE, written only when the visitor picks a language
// in the footer or the locale suggestion) comes next. Otherwise the browser's
// Accept-Language picks the first served language in order of preference
// (sk counts as cs). next-intl alone would prefer an exact `en` fallback over
// `sk-SK`, so the root does this itself. A header with neither gives en.
// next-intl itself neither reads nor writes the cookie (routing.localeCookie). `routing.defaultLocale` (Czech) stays
// the site's canonical default for slugs, sitemaps, etc., but when a visitor's
// browser names neither cs nor en we land them on English rather than Czech.
const intlMiddleware = createMiddleware({ ...routing, defaultLocale: 'en' })

const GEO_COOKIE = 'geo-country'
// Set by Vercel on every request (uppercase ISO 3166-1 alpha-2). Absent in local
// dev, so the geo locale-suggestion feature stays dormant there.
const GEO_HEADER = 'x-vercel-ip-country'
const VALID_COUNTRY = /^[A-Z]{2}$/

const rootRedirect = (request: NextRequest): NextResponse | undefined => {
  if (request.nextUrl.pathname !== '/') return undefined
  const stored = request.cookies.get(LOCALE_COOKIE)?.value
  const locale = hasLocale(routing.locales, stored)
    ? stored
    : localeFromAcceptLanguage(request.headers.get('accept-language'))
  if (!locale) return undefined
  const url = request.nextUrl.clone()
  url.pathname = `/${locale}`
  return NextResponse.redirect(url, 307)
}

/** A locale path: `/cs`, `/en/pricing`. Only these have a markdown version. */
const LOCALE_PATH = /^\/(?:cs|en)(?:\/[^.]*)?$/

/**
 * Markdown version of a page (issue #73): `/cs/cenik.md`, or `/cs/cenik` with
 * `Accept: text/markdown`, goes to the markdown route. It answers 404 for a
 * page that is not in the sitemap.
 */
const markdownRewrite = (request: NextRequest): NextResponse | undefined => {
  const { pathname } = request.nextUrl
  const htmlPath =
    htmlPathOfMarkdown(pathname) ??
    (LOCALE_PATH.test(pathname) && prefersMarkdown(request.headers.get('accept'))
      ? pathname.replace(/\/+$/, '')
      : null)
  if (!htmlPath) return undefined
  const url = request.nextUrl.clone()
  url.pathname = `/markdown${htmlPath}`
  return NextResponse.rewrite(url)
}

const notFoundGate = createNotFoundGate()
// Next.js sets this cookie in draft mode. Drafts are not in the index of known paths.
const DRAFT_COOKIE = '__prerender_bypass'
const KNOWN_PATHS_TIMEOUT_MS = 2_000
/** Last segment has a dot: `/en/.env.bak`, `/cs/wp-login.php`, `/cs/blog/rss.xml`. */
const DOTTED_PATH = /\.[^/]*$/

/**
 * Unknown document path (audit 2026-12-21): rewrite to the one shared 404 path, so the page
 * runs no per-slug queries and the cache gets no new entry. See `src/lib/knownPaths.ts`.
 */
const notFoundRewriteOf = async (request: NextRequest): Promise<NextResponse | undefined> => {
  const { pathname } = request.nextUrl
  if (!/^\/(?:cs|en)\/./.test(pathname) || pathname.endsWith('.md')) return undefined
  if (request.cookies.has(DRAFT_COOKIE)) return undefined
  // The app itself serves the index. In the Docker image PORT is set and the server listens
  // on all interfaces, so the request does not leave the container.
  const origin = process.env.PORT ? `http://127.0.0.1:${process.env.PORT}` : request.nextUrl.origin
  const load = async (): Promise<KnownPaths> => {
    const res = await fetch(`${origin}${KNOWN_PATHS_ROUTE}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(KNOWN_PATHS_TIMEOUT_MS),
    })
    if (!res.ok) throw new Error(`known paths: HTTP ${res.status}`)
    return (await res.json()) as KnownPaths
  }
  const target = await notFoundGate(pathname, load)
  if (!target) return undefined
  const url = request.nextUrl.clone()
  url.pathname = target
  return NextResponse.rewrite(url)
}

export default async function proxy(request: NextRequest) {
  const markdown = markdownRewrite(request)
  if (markdown) return markdown

  const notFound = await notFoundRewriteOf(request)
  if (notFound) return notFound
  // A path with a dot reaches the proxy only for the check above (third matcher entry).
  // Otherwise it runs as before, without the locale middleware.
  if (DOTTED_PATH.test(request.nextUrl.pathname)) return NextResponse.next()

  const response = rootRedirect(request) ?? blogPageRedirect(request) ?? intlMiddleware(request)

  const country = request.headers.get(GEO_HEADER)
  const isNewCountry = country && request.cookies.get(GEO_COOKIE)?.value !== country
  if (isNewCountry && VALID_COUNTRY.test(country)) {
    // No maxAge: a session cookie, re-evaluated on the visitor's next browser session.
    response.cookies.set(GEO_COOKIE, country, { sameSite: 'lax' })
  }

  return response
}

export const config = {
  // Exclude Payload admin/API, Next internals, draft-preview routes (/next/*),
  // media files and static assets. The `.md` paths are the markdown versions of pages.
  // The third entry lets the 404 check see document paths with a dot (bot scans such as
  // /en/.env.bak), which would otherwise each render the page and add a cache entry.
  matcher: [
    '/((?!api|admin|next|_next|media|.*\\..*).*)',
    '/((?:cs|en)(?:/[^.]*)?\\.md)',
    '/((?:cs|en)/(?:(?:blog|case-studies)/)?[^/]*\\.[^/]*)',
  ],
}
