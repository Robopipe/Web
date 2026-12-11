import { locales, type Locale } from '@/i18n/routing'

import { COMPANY_FACTS } from './companyFacts'
import type { IndexableDoc } from './indexable'
import { markdownPath } from './markdown/negotiate'
import { absoluteUrl, cataloguePath, PRICING_SLUGS, pathFor, sectionPaths } from './paths'
import type { VariantComparison } from './variantComparison'

export type LlmsTxtSettings = {
  siteName?: string | null
  /** site-settings.defaultSeo.description per locale. */
  descriptions: Partial<Record<Locale, string | null | undefined>>
  contactEmail?: string | null
  phone?: string | null
  /** site-settings.company */
  legalName?: string | null
  companyId?: string | null
  /** site-settings.contact.address: the office, in lines or comma-separated parts. */
  address?: string | null
  /** site-settings.socials URLs; the GitHub one is the open-source code. */
  socials?: string[]
  /** Variant comparison of the pricing page per locale (issue #69). */
  variants?: Partial<Record<Locale, VariantComparison | null>>
  /** Locales with a catalogue PDF: they get the stable catalogue link. */
  catalogueLocales?: Locale[]
}

const SECTIONS: {
  collection: IndexableDoc['collection']
  heading: string
  /** Listing page of the section, with its title per locale. */
  index?: { path: '/blog' | '/case-studies'; titles: Record<Locale, string> }
}[] = [
  { collection: 'pages', heading: 'Stránky / Pages' },
  {
    collection: 'case-studies',
    heading: 'Případové studie / Case studies',
    index: { path: '/case-studies', titles: { cs: 'Případové studie', en: 'Case studies' } },
  },
  {
    collection: 'posts',
    heading: 'Blog',
    index: { path: '/blog', titles: { cs: 'Blog', en: 'Blog' } },
  },
]

/** A page link and the link to its markdown version (issue #73). */
const pageLink = (title: string, path: string): string => {
  const url = absoluteUrl(path)
  return `[${title}](${url}) ([markdown](${markdownPath(url)}))`
}

const isHome = (doc: IndexableDoc) => doc.collection === 'pages' && doc.locales.cs?.path === '/cs'

/** Home first, then by Czech title (English title when there is no Czech version). */
const sortPages = (docs: IndexableDoc[]): IndexableDoc[] =>
  [...docs].sort((a, b) => {
    if (isHome(a) !== isHome(b)) return isHome(a) ? -1 : 1
    const title = (d: IndexableDoc) => d.locales.cs?.title ?? d.locales.en?.title ?? ''
    return title(a).localeCompare(title(b), 'cs')
  })

const linesFor = (doc: IndexableDoc): string[] =>
  locales.flatMap((loc) => {
    const entry = doc.locales[loc]
    if (!entry) return []
    const link = `- ${pageLink(entry.title, entry.path)}`
    return [entry.description ? `${link}: ${entry.description}` : link]
  })

/** Office address on one line, without the company name line. */
const addressLine = (address: string | null | undefined, legalName?: string | null) =>
  (address ?? '')
    .split(/\n|,/)
    .map((part) => part.trim())
    .filter((part) => part && part !== legalName)
    .join(', ')

/** Key company facts, so a model that reads only this file knows who Robopipe is (issue #40). */
const aboutLines = (settings: LlmsTxtSettings): string[] => {
  const github = settings.socials?.find((url) => /^https:\/\/github\.com\//.test(url))
  const office = addressLine(settings.address, settings.legalName)
  return [
    '## O firmě / About',
    `- Založeno / Founded: ${COMPANY_FACTS.foundingDate}`,
    ...(office ? [`- Kancelář / Office: ${office}`] : []),
    `- Mateřská firma / Parent company: ${COMPANY_FACTS.parent.name}`,
    `- Tým / Team: ${COMPANY_FACTS.numberOfEmployees}`,
    ...(github ? [`- Otevřený zdrojový kód / Open source: ${github}`] : []),
    `- Dokumentace / Documentation: ${COMPANY_FACTS.docs}`,
    '',
  ]
}

const cell = (value: string) => value.replaceAll('|', '/').replaceAll('\n', ' ')

/** Both inspection variants per locale, from the pricing page (issue #69). */
const variantLines = (settings: LlmsTxtSettings): string[] => {
  const lines: string[] = []
  for (const loc of locales) {
    const variants = settings.variants?.[loc]
    if (!variants?.rows.length) continue
    lines.push(
      `### ${variants.heading || loc}`,
      '',
      `| | ${variants.columns.map(cell).join(' | ')} |`,
      `|---|${variants.columns.map(() => '---').join('|')}|`,
      ...variants.rows.map((row) => `| ${cell(row.label)} | ${row.values.map(cell).join(' | ')} |`),
      '',
      ...variants.rule.map((line) => `- ${line}`),
      `- ${absoluteUrl(pathFor('pages', PRICING_SLUGS[loc], loc))}`,
      ...(settings.catalogueLocales?.includes(loc)
        ? [`- PDF: ${absoluteUrl(cataloguePath(loc))}`]
        : []),
      '',
    )
  }
  return lines.length ? ['## Dvě varianty kontroly / Two inspection variants', ...lines] : []
}

/**
 * /llms.txt in the llmstxt.org format: a company summary and links to every
 * indexable page, use case and post. Built from the same list as the sitemap.
 */
export const buildLlmsTxt = (docs: IndexableDoc[], settings: LlmsTxtSettings): string => {
  const out: string[] = [`# ${settings.siteName || 'Robopipe'}`, '']

  const summary = locales.map((loc) => settings.descriptions[loc]).filter(Boolean)
  if (summary.length) out.push(...summary.map((line) => `> ${line}`), '')

  out.push(
    'Každá stránka má verzi v markdownu: přidejte k adrese .md, nebo pošlete hlavičku Accept: text/markdown.',
    'Every page has a markdown version: add .md to the URL, or send the header Accept: text/markdown.',
    '',
  )

  out.push(...aboutLines(settings))
  out.push(...variantLines(settings))

  for (const { collection, heading, index } of SECTIONS) {
    const inSection = docs.filter((doc) => doc.collection === collection)
    if (!inSection.length) continue
    const ordered = collection === 'pages' ? sortPages(inSection) : inSection
    const indexLines = index
      ? locales.map((loc) => `- ${pageLink(index.titles[loc], sectionPaths(index.path)[loc])}`)
      : []
    out.push(`## ${heading}`, ...indexLines, ...ordered.flatMap(linesFor), '')
  }

  const contact = [settings.contactEmail, settings.phone].filter(Boolean)
  const company = [settings.legalName, settings.companyId && `IČO ${settings.companyId}`].filter(
    Boolean,
  )
  if (contact.length || company.length) {
    out.push('## Kontakt / Contact')
    if (company.length) out.push(`- ${company.join(', ')}`)
    if (contact.length) out.push(`- ${contact.join(', ')}`)
    out.push('')
  }

  return out.join('\n')
}
