import { NextIntlClientProvider } from 'next-intl'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { RichText } from '@/components/RichText'
import cs from '@/i18n/messages/cs.json'
import en from '@/i18n/messages/en.json'
import { lexicalToMarkdown } from '@/lib/markdown/lexical'
import {
  calculateScrapRate,
  formatMoney,
  formatPercent,
  formatPpm,
  parseNumber,
  type ScrapRateInputs,
} from '@/lib/scrapRate'

/** Issue #84: scrap rate calculator block in the rich text of a post. */

const NBSP = ' '
const inputs = (values: Partial<ScrapRateInputs>): ScrapRateInputs => ({
  produced: '',
  scrap: '',
  costPerScrap: '',
  annualPieces: '',
  ...values,
})

describe('parseNumber', () => {
  it('reads empty input as no value and no error', () => {
    expect(parseNumber('', 'cs', true)).toEqual({ value: null, error: null })
    expect(parseNumber('   ', 'en', true)).toEqual({ value: null, error: null })
  })

  it('accepts spaces between digit groups in both languages', () => {
    expect(parseNumber('8 000', 'cs', true).value).toBe(8000)
    expect(parseNumber(`1${NBSP}000${NBSP}000`, 'cs', true).value).toBe(1_000_000)
    expect(parseNumber('8 000', 'en', true).value).toBe(8000)
  })

  it('reads a Czech decimal comma and an English decimal point', () => {
    expect(parseNumber('25,5', 'cs', false).value).toBe(25.5)
    expect(parseNumber('25.5', 'cs', false).value).toBe(25.5)
    expect(parseNumber('25.5', 'en', false).value).toBe(25.5)
    expect(parseNumber('1,250.75', 'en', false).value).toBe(1250.75)
    expect(parseNumber('8,000', 'en', true).value).toBe(8000)
  })

  it('reports text, negative numbers and parts of pieces', () => {
    expect(parseNumber('abc', 'cs', true).error).toBe('notNumber')
    expect(parseNumber('12a', 'en', true).error).toBe('notNumber')
    expect(parseNumber('2,5', 'en', false).error).toBe('notNumber')
    expect(parseNumber('-5', 'cs', true).error).toBe('negative')
    expect(parseNumber('−5', 'en', false).error).toBe('negative')
    expect(parseNumber('-', 'cs', true).error).toBe('notNumber')
    expect(parseNumber('1,5', 'cs', true).error).toBe('notWhole')
  })
})

describe('calculateScrapRate', () => {
  it('matches the shift example of the post: 120 of 8 000 pieces', () => {
    const { rate, errors } = calculateScrapRate(inputs({ produced: '8 000', scrap: '120' }), 'cs')
    expect(Object.values(errors).every((e) => e === null)).toBe(true)
    expect(rate?.scrapShare).toBeCloseTo(0.015, 12)
    expect(rate?.ppm).toBeCloseTo(15_000, 6)
    expect(rate?.yieldShare).toBeCloseTo(0.985, 12)
  })

  it('matches the cost example of the post: 1 % of 2 400 000 pieces a year at 25 Kč', () => {
    // 200 000 pieces a month × 12, 1 % scrap, 25 Kč each: 600 000 Kč a year.
    const { annualCost } = calculateScrapRate(
      inputs({ produced: '1000', scrap: '10', costPerScrap: '25', annualPieces: '2 400 000' }),
      'cs',
    )
    expect(annualCost).toBeCloseTo(600_000, 6)
  })

  it('has no result while a required field is empty', () => {
    expect(calculateScrapRate(inputs({}), 'cs').rate).toBeNull()
    expect(calculateScrapRate(inputs({ produced: '100' }), 'cs').rate).toBeNull()
    expect(calculateScrapRate(inputs({ scrap: '5' }), 'en').rate).toBeNull()
  })

  it('accepts zero scrap', () => {
    const { rate } = calculateScrapRate(inputs({ produced: '500', scrap: '0' }), 'en')
    expect(rate).toEqual({ scrapShare: 0, ppm: 0, yieldShare: 1 })
  })

  it('reports zero pieces produced', () => {
    const result = calculateScrapRate(inputs({ produced: '0', scrap: '0' }), 'cs')
    expect(result.errors.produced).toBe('producedZero')
    expect(result.rate).toBeNull()
  })

  it('reports more scrap than pieces produced', () => {
    const result = calculateScrapRate(inputs({ produced: '100', scrap: '101' }), 'cs')
    expect(result.errors.scrap).toBe('scrapAboveProduced')
    expect(result.rate).toBeNull()
  })

  it('reports negative values in every field', () => {
    const { errors, annualCost } = calculateScrapRate(
      inputs({ produced: '-1', scrap: '-1', costPerScrap: '-1', annualPieces: '-1' }),
      'en',
    )
    expect(errors).toEqual({
      produced: 'negative',
      scrap: 'negative',
      costPerScrap: 'negative',
      annualPieces: 'negative',
    })
    expect(annualCost).toBeNull()
  })

  it('needs both optional fields for the annual cost', () => {
    const base = { produced: '1000', scrap: '10' }
    expect(calculateScrapRate(inputs({ ...base, costPerScrap: '25' }), 'cs').annualCost).toBeNull()
    expect(
      calculateScrapRate(inputs({ ...base, annualPieces: '5000' }), 'cs').annualCost,
    ).toBeNull()
    expect(
      calculateScrapRate(inputs({ ...base, costPerScrap: 'x', annualPieces: '5000' }), 'cs')
        .annualCost,
    ).toBeNull()
  })

  it('has no annual cost without a valid scrap rate', () => {
    const { annualCost } = calculateScrapRate(
      inputs({ produced: '0', scrap: '0', costPerScrap: '25', annualPieces: '5000' }),
      'cs',
    )
    expect(annualCost).toBeNull()
  })
})

describe('formatting', () => {
  it('formats percentages in the language of the page', () => {
    expect(formatPercent(0.015, 'cs')).toBe(`1,5${NBSP}%`)
    expect(formatPercent(0.015, 'en')).toBe('1.5%')
    expect(formatPercent(0.985, 'cs')).toBe(`98,5${NBSP}%`)
    expect(formatPercent(0, 'en')).toBe('0%')
    expect(formatPercent(1, 'cs')).toBe(`100${NBSP}%`)
  })

  it('keeps small percentages above zero', () => {
    expect(formatPercent(0.000123, 'en')).toBe('0.0123%')
    expect(formatPercent(0.005, 'cs')).toBe(`0,5${NBSP}%`)
    expect(formatPercent(1 / 3, 'en')).toBe('33.33%')
  })

  it('formats PPM with digit groups', () => {
    expect(formatPpm(15_000, 'cs')).toBe(`15${NBSP}000`)
    expect(formatPpm(15_000, 'en')).toBe('15,000')
    expect(formatPpm(1_000_000, 'cs')).toBe(`1${NBSP}000${NBSP}000`)
    expect(formatPpm(333_333.333, 'en')).toBe('333,333')
    expect(formatPpm(0.5, 'en')).toBe('0.5')
  })

  it('formats money in Czech crowns and in euros', () => {
    expect(formatMoney(600_000, 'cs')).toBe(`600${NBSP}000${NBSP}Kč`)
    expect(formatMoney(600_000, 'en')).toBe('€600,000')
    expect(formatMoney(1234.56, 'en')).toBe('€1,235')
  })
})

const blockNode = {
  type: 'block',
  version: 2,
  format: '',
  fields: { id: '6750a1b2c3d4e5f600000001', blockName: '', blockType: 'scrapRateCalculator' },
}
const paragraph = (t: string) => ({
  type: 'paragraph',
  version: 1,
  format: '',
  indent: 0,
  direction: 'ltr',
  children: [
    { type: 'text', text: t, version: 1, format: 0, detail: 0, mode: 'normal', style: '' },
  ],
})
const state = {
  root: {
    type: 'root',
    version: 1,
    format: '',
    indent: 0,
    direction: 'ltr',
    children: [paragraph('Before.'), blockNode, paragraph('After.')],
  },
} as unknown as Parameters<typeof RichText>[0]['data']

/** The provider with optional children, so that `createElement` can pass them as an argument. */
const IntlProvider = NextIntlClientProvider as React.FC<
  Omit<React.ComponentProps<typeof NextIntlClientProvider>, 'children'> & {
    children?: React.ReactNode
  }
>

const render = (locale: 'cs' | 'en') =>
  renderToStaticMarkup(
    React.createElement(
      IntlProvider,
      { locale, messages: locale === 'cs' ? cs : en },
      React.createElement(RichText, { data: state }),
    ),
  )

describe('calculator block in rich text', () => {
  it('renders the calculator between the paragraphs, in the language of the page', () => {
    const csHtml = render('cs')
    expect(csHtml).toContain('data-scrap-calculator')
    expect(csHtml).toContain('Kalkulačka zmetkovitosti a PPM')
    expect(csHtml).toContain('Náklady na jeden zmetek (Kč)')
    expect(csHtml).toContain('Výtěžnost')
    expect(csHtml).not.toContain('>Dobré kusy<')
    expect(csHtml.indexOf('Before.')).toBeLessThan(csHtml.indexOf('data-scrap-calculator'))
    expect(csHtml.indexOf('data-scrap-calculator')).toBeLessThan(csHtml.indexOf('After.'))

    const enHtml = render('en')
    expect(enHtml).toContain('Scrap rate and PPM calculator')
    expect(enHtml).toContain('Cost per scrap piece (EUR)')
  })

  it('labels every input and announces the results', () => {
    const html = render('cs')
    const ids = [...html.matchAll(/<input[^>]*\sid="([^"]+)"/g)].map((m) => m[1])
    expect(ids).toHaveLength(4)
    for (const id of ids) expect(html).toContain(`for="${id}"`)
    expect(html).toContain('aria-live="polite"')
  })

  it('lists the calculator in the markdown version of the post (issue #93)', () => {
    const md = lexicalToMarkdown(state, 'cs', { path: '/cs/blog/clanek' })
    expect(md.startsWith('Before.\n\n### Kalkulačka zmetkovitosti a PPM\n\n')).toBe(true)
    expect(md.endsWith('\n\nAfter.')).toBe(true)
    expect(md).toContain('- Vyrobené kusy celkem: dobré kusy i zmetky')
    expect(md).toContain('- Zmetkovitost (%) = zmetky / vyrobené kusy celkem × 100')
    expect(md).toContain(`- PPM = zmetky / vyrobené kusy celkem × 1${NBSP}000${NBSP}000`)
    expect(md).toContain('- Výtěžnost (%) = 100 − zmetkovitost (%), podíl dobrých kusů')
    expect(md).toContain(
      '- Roční náklady na zmetky = vyrobené kusy za rok × zmetky / vyrobené kusy celkem × náklady na jeden zmetek (Kč)',
    )
    expect(md).toMatch(
      /Interaktivní kalkulačka je ve webové verzi článku: \[https?:\/\/[^\]]+\/cs\/blog\/clanek\]\(https?:\/\/[^)]+\/cs\/blog\/clanek\)/,
    )

    const enMd = lexicalToMarkdown(state, 'en', { path: '/en/blog/post' })
    expect(enMd).toContain('### Scrap rate and PPM calculator')
    expect(enMd).toContain('- Scrap rate (%) = scrap pieces / total pieces produced × 100')
    expect(enMd).toContain('- PPM = scrap pieces / total pieces produced × 1,000,000')
    expect(enMd).toContain('- Yield (%) = 100 − scrap rate (%), share of good pieces')
    expect(enMd).toMatch(/The interactive calculator is in the web version of the article: \[/)
  })

  it('ends the markdown summary with a sentence when the page path is unknown', () => {
    const md = lexicalToMarkdown(state, 'cs')
    expect(md).toContain('Interaktivní kalkulačka je ve webové verzi článku.')
    expect(md).not.toContain('](')
  })
})
