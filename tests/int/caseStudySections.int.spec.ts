import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  applyCaseStudySections,
  loadCaseStudySectionsCopy,
  paragraphs,
  parseCaseStudySectionsCopy,
  STUDY_FIELDS,
} from '@/seed/caseStudySections'
import { mdToLexical } from '@/seed/lexical'
import type { SeoGeoClient } from '@/seed/remoteClient'

/**
 * Issue #69 (Filip approved the text 11. 12. 2026 16:16): five sections per case study and the
 * shared sections of all case studies. The seed writes only `process` and `technique`:
 * `problem`, `solution` and `result` keep the approved v2 texts. No database needed.
 */

const LOCALES = ['cs', 'en'] as const
const RAW = fs.readFileSync(
  path.resolve(process.cwd(), 'seed-assets/copy/case-study-sections/copy.md'),
  'utf8',
)
const copy = loadCaseStudySectionsCopy()

describe('case study sections copy', () => {
  it('has four case studies with the two seeded sections in both languages', () => {
    for (const locale of LOCALES) {
      const studies = copy[locale].studies
      expect(Object.keys(studies).sort()).toEqual([
        'ai-tagovani-produktu',
        'crocodille-kvalita-na-lince',
        'mg-servis-kontrola-baleni',
        'wolfberry-pocitani-kapsli',
      ])
      for (const sections of Object.values(studies)) {
        expect(Object.keys(sections)).toEqual(['process', 'technique'])
        for (const field of STUDY_FIELDS) expect(sections[field].length).toBeGreaterThan(50)
      }
    }
  })

  it('has three shared sections and five related task links per language', () => {
    expect(copy.cs.shared.map((s) => s.heading)).toEqual([
      'Jak probíhá spolupráce',
      'Co je na lince',
      'Data a snímky',
    ])
    expect(copy.en.shared.map((s) => s.heading)).toEqual([
      'How cooperation works',
      'What is on the line',
      'Data and images',
    ])
    expect(copy.cs.relatedHeading).toBe('Podobné úlohy')
    expect(copy.en.relatedHeading).toBe('Related inspection tasks')
    for (const locale of LOCALES) {
      expect(copy[locale].relatedPaths).toHaveLength(5)
      for (const link of copy[locale].relatedPaths)
        expect(link.startsWith(`/${locale}/`)).toBe(true)
    }
  })

  // Filip did not supply the missing facts: the marks are removed, not filled in.
  // No AI or cloud provider by name (10. 12.). Crocodille: never "three lines" (20. 11.).
  it('follows the content rules', () => {
    expect(RAW).not.toMatch(/CHYBÍ|MISSING|\[ověřit\]/)
    expect(RAW).not.toMatch(/google|gemini/i)
    expect(RAW).not.toMatch(/tři linky|třech link|three (sandwich )?lines/i)
    expect(RAW).not.toMatch(/Zdůvodnění|Rationale/)
  })

  it('compares rich text by its paragraphs, so a second run changes nothing', () => {
    const text = copy.cs.studies['crocodille-kvalita-na-lince'].technique
    const stored = JSON.parse(JSON.stringify(mdToLexical(text)))
    stored.root.children[0].direction = 'ltr'
    expect(paragraphs(stored)).toEqual(paragraphs(mdToLexical(text)))
    expect(paragraphs(stored)).toEqual([text])
    expect(paragraphs(null)).toEqual([])
  })

  it('stops on a missing section', () => {
    expect(() => parseCaseStudySectionsCopy(RAW.replace('##### Průběh\n', ''), 'cs')).toThrow(
      'has no "Průběh"',
    )
  })

  // The v2 texts must never come back from the draft: a copy with such a section stops the run.
  it('stops on a section the seed does not write', () => {
    expect(() =>
      parseCaseStudySectionsCopy(
        RAW.replace('##### Průběh', '##### Výsledek\n\nText.\n\n##### Průběh'),
        'cs',
      ),
    ).toThrow('sections the seed does not write: Výsledek')
    expect(RAW).not.toMatch(/^##### (Výchozí stav|Řešení|Výsledek|Baseline|Solution|Result)$/m)
  })
})

/** An in-memory client: four published case studies, five task pages, the global. */
const fakeClient = () => {
  const SLUGS: [cs: string, en: string][] = [
    ['crocodille-kvalita-na-lince', 'crocodille-line-quality'],
    ['wolfberry-pocitani-kapsli', 'wolfberry-capsule-counting'],
    ['mg-servis-kontrola-baleni', 'mg-servis-packaging-checks'],
    ['ai-tagovani-produktu', 'ai-product-tagging'],
  ]
  const v2 = (locale: string, id: number, field: string) =>
    mdToLexical(`V2 ${field} ${id} ${locale}, the approved longer text.`)
  const studies = new Map(
    SLUGS.map(([slug], i) => {
      const id = i + 1
      const byLocale = Object.fromEntries(
        LOCALES.map((l) => [
          l,
          {
            problem: v2(l, id, 'problem'),
            solution: v2(l, id, 'solution'),
            result: v2(l, id, 'result'),
            technique: v2(l, id, 'technique'),
            process: null as unknown,
          } as Record<string, unknown>,
        ]),
      )
      return [id, { id, slug, _status: 'published', byLocale }]
    }),
  )
  const pages = copy.cs.relatedPaths.map((p, i) => ({
    id: 100 + i,
    cs: p.split('/')[2],
    en: copy.en.relatedPaths[i].split('/')[2],
  }))
  const global: Record<string, Record<string, unknown>> = { cs: {}, en: {} }
  const updates: { id: number; locale: string; data: Record<string, unknown> }[] = []
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))

  const client = {
    find: async ({
      collection,
      where,
    }: {
      collection: string
      where: { slug: { equals: string } }
    }) => {
      const slug = where.slug.equals
      if (collection === 'case-studies') {
        const doc = [...studies.values()].find((s) => s.slug === slug)
        return { docs: doc ? [{ id: doc.id, slug }] : [] }
      }
      const page = pages.find((p) => p.cs === slug)
      return { docs: page ? [{ id: page.id }] : [] }
    },
    findByID: async ({
      collection,
      id,
      locale,
    }: {
      collection: string
      id: number
      locale: string
    }) => {
      if (collection === 'pages') return { id, slug: pages.find((p) => p.id === id)!.en }
      const s = studies.get(id)!
      return { id, _status: s._status, ...clone(s.byLocale[locale]) }
    },
    update: async ({
      id,
      locale,
      data,
    }: {
      id: number
      locale: string
      data: Record<string, unknown>
    }) => {
      updates.push({ id, locale, data: clone(data) })
      const { _status, ...fields } = data
      Object.assign(studies.get(id)!.byLocale[locale], clone(fields))
      return {}
    },
    findGlobal: async ({ locale }: { locale: string }) => clone(global[locale]),
    updateGlobal: async ({ locale, data }: { locale: string; data: Record<string, unknown> }) => {
      global[locale] = clone(data)
      return {}
    },
  } as unknown as SeoGeoClient
  return { client, studies, updates, v2 }
}

describe('applyCaseStudySections', () => {
  it('writes only process and technique, keeps the v2 texts, and a second run changes nothing', async () => {
    const { client, studies, updates, v2 } = fakeClient()

    const dry = await applyCaseStudySections(client, { dryRun: true })
    expect(updates).toHaveLength(0)
    expect(dry.updated).toHaveLength(8 + 2)

    const first = await applyCaseStudySections(client)
    expect(first.updated).toEqual(dry.updated)
    expect(updates).toHaveLength(8)
    for (const { data } of updates) {
      expect(Object.keys(data).sort()).toEqual(['_status', 'process', 'technique'])
    }
    for (const [id, study] of studies) {
      for (const locale of LOCALES) {
        const doc = study.byLocale[locale]
        for (const field of ['problem', 'solution', 'result'])
          expect(doc[field]).toEqual(v2(locale, id, field))
        expect(paragraphs(doc.process)).toEqual(
          paragraphs(mdToLexical(copy[locale].studies[study.slug].process)),
        )
      }
    }

    const second = await applyCaseStudySections(client)
    expect(second.updated).toEqual([])
    expect(second.unchanged).toHaveLength(8 + 2)
    expect(updates).toHaveLength(8)
  })
})
