import { locales, type Locale } from '@/i18n/routing'
import { absoluteUrl } from '@/lib/paths'
import { getCatalogueSettings } from '@/lib/queries'

export const dynamic = 'force-dynamic'

const noStore = { 'Cache-Control': 'no-store' }

const isLocale = (value: string): value is Locale => (locales as readonly string[]).includes(value)

/**
 * Stable catalogue link (issue #69). Emails link here, so an old email always opens the current
 * PDF of `site-settings.catalogue.file` for the language. 404 for an unknown language or no file.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: string }> },
): Promise<Response> {
  const { locale } = await params
  if (!isLocale(locale)) return new Response('Not found', { status: 404, headers: noStore })

  const { catalogue } = await getCatalogueSettings(locale)
  const file = catalogue?.file
  const url = file && typeof file === 'object' ? file.url : null
  if (!url) return new Response('Not found', { status: 404, headers: noStore })

  // Local storage gives a path, cloud storage a full URL.
  const location = url.startsWith('/') ? absoluteUrl(url) : url
  return new Response(null, { status: 302, headers: { ...noStore, Location: location } })
}
