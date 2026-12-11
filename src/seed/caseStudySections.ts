import fs from 'node:fs'
import path from 'node:path'

import type { Locale } from '@/i18n/routing'
import type { CaseStudy } from '@/payload-types'

import { mdToLexical } from './lexical'
import type { SeoGeoClient } from './remoteClient'
import { parseSeedArgs, type SeedArgs } from './seedArgs'

/**
 * Expanded case studies (Filip approved the text 11. 12. 2026 16:16, issue #69):
 * - every case study shows five sections: Výchozí stav (`problem`), Řešení (`solution`), Průběh
 *   (`process`, new field), Výsledek (`result`), Technika (`technique`);
 * - this seed writes only `process` and `technique`. `problem`, `solution` and `result` keep the
 *   approved v2 texts (live since 9. 12.): the seed never writes them;
 * - the global `case-study-common` holds the sections that are the same for every case study:
 *   three short sections and the related task pages.
 *
 * Copy: seed-assets/copy/case-study-sections/copy.md (README there). FAQ and results stay.
 * Run twice, it changes nothing the second time. A case study with an unpublished draft is
 * skipped.
 */

const LOCALES: Locale[] = ['cs', 'en']
const COPY_FILE = path.resolve(
  process.cwd(),
  'seed-assets',
  'copy',
  'case-study-sections',
  'copy.md',
)

/** The fields this seed writes. `problem`, `solution` and `result` keep the v2 texts. */
export const STUDY_FIELDS = ['process', 'technique'] as const
export type StudyField = (typeof STUDY_FIELDS)[number]

/** Section headings of the copy, in the order of STUDY_FIELDS. No other section is allowed. */
const FIELD_HEADINGS: Record<Locale, string[]> = {
  cs: ['Průběh', 'Technika'],
  en: ['Process', 'Technology'],
}

/** The study heading of the copy starts with the customer. Value: the cs slug of the study. */
const STUDY_SLUGS: [prefix: string, slug: string][] = [
  ['Crocodille', 'crocodille-kvalita-na-lince'],
  ['Wolfberry', 'wolfberry-pocitani-kapsli'],
  ['MG Servis', 'mg-servis-kontrola-baleni'],
  ['E-commerce', 'ai-tagovani-produktu'],
]

export type CaseStudySectionsCopy = {
  /** The short shared sections: heading and one paragraph. */
  shared: { heading: string; text: string }[]
  relatedHeading: string
  /** Paths of the related task pages, e.g. /cs/kontrola-etiket. */
  relatedPaths: string[]
  /** cs slug of the case study → its sections `process` and `technique` as markdown. */
  studies: Record<string, Record<StudyField, string>>
}

/** Splits markdown at headings of one level: [heading, body] pairs. Text before the first is dropped. */
const splitAt = (markdown: string, level: number): [string, string][] => {
  const marker = `${'#'.repeat(level)} `
  const parts: [string, string][] = []
  for (const line of markdown.split('\n')) {
    if (line.startsWith(marker)) parts.push([line.slice(marker.length).trim(), ''])
    else if (parts.length) parts[parts.length - 1][1] += `${line}\n`
  }
  return parts.map(([heading, body]) => [heading, body.trim()])
}

/** Reads the copy of one language. Throws with the place of the first missing part. */
export const parseCaseStudySectionsCopy = (
  markdown: string,
  locale: Locale,
): CaseStudySectionsCopy => {
  const part = splitAt(markdown, 2)[locale === 'cs' ? 0 : 1]
  if (!part) throw new Error(`copy: part ${locale} is missing.`)
  const [sharedPart, studiesPart] = splitAt(part[1], 3)
  if (!sharedPart || !studiesPart) throw new Error(`copy ${locale}: shared or study part missing.`)

  const sharedSections = splitAt(sharedPart[1], 4)
  if (sharedSections.length !== 4) {
    throw new Error(`copy ${locale}: 4 shared sections expected, found ${sharedSections.length}.`)
  }
  const [relatedHeading, relatedBody] = sharedSections[3]
  const relatedPaths = [...relatedBody.matchAll(/^- \[[^\]]+\]\((\/[^)]+)\)$/gm)].map((m) => m[1])
  if (relatedPaths.length === 0) throw new Error(`copy ${locale}: no related task links.`)

  const studies: CaseStudySectionsCopy['studies'] = {}
  for (const [title, body] of splitAt(studiesPart[1], 4)) {
    const slug = STUDY_SLUGS.find(([prefix]) => title.startsWith(prefix))?.[1]
    if (!slug) throw new Error(`copy ${locale}: unknown case study "${title}".`)
    const sections = new Map(splitAt(body, 5))
    const extra = [...sections.keys()].filter((h) => !FIELD_HEADINGS[locale].includes(h))
    if (extra.length) {
      throw new Error(`copy ${locale}: "${title}" has sections the seed does not write: ${extra}.`)
    }
    studies[slug] = Object.fromEntries(
      STUDY_FIELDS.map((field, i) => {
        const text = sections.get(FIELD_HEADINGS[locale][i])
        if (!text)
          throw new Error(`copy ${locale}: "${title}" has no "${FIELD_HEADINGS[locale][i]}".`)
        return [field, text]
      }),
    ) as Record<StudyField, string>
  }
  if (Object.keys(studies).length !== STUDY_SLUGS.length) {
    throw new Error(`copy ${locale}: ${STUDY_SLUGS.length} case studies expected.`)
  }

  return {
    shared: sharedSections.slice(0, 3).map(([heading, text]) => ({ heading, text })),
    relatedHeading,
    relatedPaths,
    studies,
  }
}

export const loadCaseStudySectionsCopy = (): Record<Locale, CaseStudySectionsCopy> => {
  const markdown = fs.readFileSync(COPY_FILE, 'utf8')
  return {
    cs: parseCaseStudySectionsCopy(markdown, 'cs'),
    en: parseCaseStudySectionsCopy(markdown, 'en'),
  }
}

/* --------------------------------- compare -------------------------------- */

type LexicalNode = { text?: string; children?: LexicalNode[] }

/** Paragraph texts of a rich text field: the comparison ignores editor-only properties. */
export const paragraphs = (value: unknown): string[] =>
  ((value as { root?: LexicalNode } | null)?.root?.children ?? []).map((node) => {
    const text = (n: LexicalNode): string => (n.text ?? '') + (n.children ?? []).map(text).join('')
    return text(node)
  })

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

const relationIds = (values: unknown): number[] =>
  ((values as (number | { id: number })[] | null) ?? []).map((v) =>
    typeof v === 'number' ? v : v.id,
  )

/* ---------------------------------- apply --------------------------------- */

export type CaseStudySectionsReport = { updated: string[]; unchanged: string[]; skipped: string[] }

export const applyCaseStudySections = async (
  client: SeoGeoClient,
  { dryRun = false }: { dryRun?: boolean } = {},
): Promise<CaseStudySectionsReport> => {
  const copy = loadCaseStudySectionsCopy()
  const report: CaseStudySectionsReport = { updated: [], unchanged: [], skipped: [] }

  // Case studies: `process` and `technique` per language. Nothing else of the study changes.
  for (const [, slug] of STUDY_SLUGS) {
    const found = await client.find({
      collection: 'case-studies',
      where: { slug: { equals: slug } },
      locale: 'cs',
      depth: 0,
      limit: 1,
    })
    const study = found.docs[0] as CaseStudy | undefined
    if (!study) {
      report.skipped.push(`case study ${slug} (missing)`)
      continue
    }
    const latest = (await client.findByID({
      collection: 'case-studies',
      id: study.id,
      locale: 'cs',
      draft: true,
      depth: 0,
    })) as CaseStudy
    if (latest._status === 'draft') {
      report.skipped.push(
        `case study ${slug} (unpublished draft: publish or discard it, then run again)`,
      )
      continue
    }
    for (const locale of LOCALES) {
      const current = (await client.findByID({
        collection: 'case-studies',
        id: study.id,
        locale,
        depth: 0,
        fallbackLocale: false,
      })) as CaseStudy
      const wanted = copy[locale].studies[slug]
      const changed = STUDY_FIELDS.filter(
        (field) => !same(paragraphs(current[field]), paragraphs(mdToLexical(wanted[field]))),
      )
      const label = `case study ${slug} ${locale}`
      if (!changed.length) {
        report.unchanged.push(label)
        continue
      }
      report.updated.push(`${label}: ${changed.join(', ')}`)
      if (dryRun) continue
      await client.update({
        collection: 'case-studies',
        id: study.id,
        locale,
        depth: 0,
        data: {
          ...Object.fromEntries(changed.map((field) => [field, mdToLexical(wanted[field])])),
          _status: 'published',
        },
      })
    }
  }

  // Related task pages: found by the cs slug, the en link must be the slug of the same page.
  const relatedPages: number[] = []
  for (const [i, csPath] of copy.cs.relatedPaths.entries()) {
    const slugOf = (p: string | undefined) => p?.split('/').filter(Boolean)[1]
    const found = await client.find({
      collection: 'pages',
      where: { slug: { equals: slugOf(csPath) } },
      locale: 'cs',
      depth: 0,
      limit: 1,
    })
    const page = found.docs[0]
    if (!page) throw new Error(`related page ${csPath} not found.`)
    const en = (await client.findByID({
      collection: 'pages',
      id: page.id,
      locale: 'en',
      depth: 0,
      fallbackLocale: false,
    })) as { slug?: string | null }
    if (en.slug !== slugOf(copy.en.relatedPaths[i])) {
      throw new Error(
        `related page ${csPath}: en slug is ${en.slug}, copy says ${copy.en.relatedPaths[i]}.`,
      )
    }
    relatedPages.push(page.id as number)
  }

  // The shared sections, once for all case studies.
  for (const locale of LOCALES) {
    const current = (await client.findGlobal({
      slug: 'case-study-common',
      locale,
      depth: 0,
      fallbackLocale: false,
    })) as {
      sections?: { heading: string; text: string }[] | null
      relatedHeading?: string | null
      relatedPages?: unknown
    }
    const wanted = copy[locale]
    const changed: string[] = []
    const sections = (current.sections ?? []).map(({ heading, text }) => ({ heading, text }))
    if (!same(sections, wanted.shared)) changed.push('sections')
    if (!same(current.relatedHeading, wanted.relatedHeading)) changed.push('relatedHeading')
    if (!same(relationIds(current.relatedPages), relatedPages)) changed.push('relatedPages')
    const label = `case-study-common ${locale}`
    if (!changed.length) {
      report.unchanged.push(label)
      continue
    }
    report.updated.push(`${label}: ${changed.join(', ')}`)
    if (dryRun) continue
    await client.updateGlobal({
      slug: 'case-study-common',
      locale,
      depth: 0,
      data: { sections: wanted.shared, relatedHeading: wanted.relatedHeading, relatedPages },
    })
  }

  return report
}

const USAGE =
  'Usage: pnpm seed:case-study-sections [--dry-run] [--production | --remote=https://robopipe.io]'

export const parseCaseStudySectionsArgs = (args: string[]): SeedArgs => parseSeedArgs(args, USAGE)
