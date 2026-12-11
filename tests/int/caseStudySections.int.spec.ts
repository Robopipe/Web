import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  loadCaseStudySectionsCopy,
  paragraphs,
  parseCaseStudySectionsCopy,
  STUDY_FIELDS,
} from '@/seed/caseStudySections'
import { mdToLexical } from '@/seed/lexical'

/**
 * Issue #69 (Filip approved the text 11. 12. 2026 16:16): five sections per case study and the
 * shared sections of all case studies. No database needed.
 */

const LOCALES = ['cs', 'en'] as const
const RAW = fs.readFileSync(
  path.resolve(process.cwd(), 'seed-assets/copy/case-study-sections/copy.md'),
  'utf8',
)
const copy = loadCaseStudySectionsCopy()

describe('case study sections copy', () => {
  it('has four case studies with five filled sections in both languages', () => {
    for (const locale of LOCALES) {
      const studies = copy[locale].studies
      expect(Object.keys(studies).sort()).toEqual([
        'ai-tagovani-produktu',
        'crocodille-kvalita-na-lince',
        'mg-servis-kontrola-baleni',
        'wolfberry-pocitani-kapsli',
      ])
      for (const sections of Object.values(studies)) {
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
    const text = copy.cs.studies['crocodille-kvalita-na-lince'].result
    const stored = JSON.parse(JSON.stringify(mdToLexical(text)))
    stored.root.children[0].direction = 'ltr'
    expect(paragraphs(stored)).toEqual(paragraphs(mdToLexical(text)))
    expect(paragraphs(stored)).toEqual([text])
    expect(paragraphs(null)).toEqual([])
  })

  it('stops on a missing section', () => {
    expect(() =>
      parseCaseStudySectionsCopy(RAW.replace('##### Průběh', '##### Postup'), 'cs'),
    ).toThrow('has no "Průběh"')
  })
})
