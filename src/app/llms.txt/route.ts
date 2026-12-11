import { getIndexableDocs } from '@/lib/indexable'
import { locales, type Locale } from '@/i18n/routing'
import { buildLlmsTxt } from '@/lib/llmsTxt'
import { PRICING_SLUGS } from '@/lib/paths'
import { getPayloadClient } from '@/lib/queries'
import { variantComparisonFrom, type VariantComparison } from '@/lib/variantComparison'

export const revalidate = 600

/** /llms.txt (llmstxt.org): summary and key links for language models. */
export async function GET(): Promise<Response> {
  const payload = await getPayloadClient()
  const [docs, settings, pricing] = await Promise.all([
    getIndexableDocs(),
    payload.findGlobal({ slug: 'site-settings', locale: 'all', depth: 0 }),
    Promise.all(
      locales.map((locale) =>
        payload.find({
          collection: 'pages',
          where: { slug: { equals: PRICING_SLUGS[locale] } },
          locale,
          depth: 0,
          limit: 1,
          // Public read access: a draft pricing page stays out.
          overrideAccess: false,
        }),
      ),
    ),
  ])
  // With locale 'all', localized fields come back as { cs, en }.
  const description = (settings.defaultSeo?.description ?? {}) as unknown as Record<string, string>
  const catalogueFiles = (settings.catalogue?.file ?? {}) as unknown as Record<string, unknown>
  const variants: Partial<Record<Locale, VariantComparison | null>> = {}
  locales.forEach((locale, i) => {
    variants[locale] = variantComparisonFrom(pricing[i].docs[0]?.layout)
  })

  const body = buildLlmsTxt(docs, {
    siteName: settings.siteName,
    descriptions: { cs: description.cs, en: description.en },
    contactEmail: settings.contactEmail,
    phone: settings.contact?.phone,
    legalName: settings.company?.legalName,
    companyId: settings.company?.companyId,
    address: settings.contact?.address,
    socials: (settings.socials ?? []).map((social) => social.url),
    variants,
    catalogueLocales: locales.filter((locale) => Boolean(catalogueFiles[locale])),
  })
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
