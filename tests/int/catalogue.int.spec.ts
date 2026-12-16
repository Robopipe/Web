import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { themeColors } from '../../catalogue/prices'
import {
  coverFrom,
  customersFrom,
  industriesFrom,
  pricingFrom,
  taskItemsFrom,
  tasksHeadingFrom,
} from '../../catalogue/sources'
import {
  PAGE_COUNT,
  escapeHtml,
  linkSite,
  renderCatalogue,
  tableGroups,
  type CatalogueContent,
  type CatalogueData,
} from '../../catalogue/template'
import { EMAIL_PATTERN, isValidEmail } from '@/lib/emailAddress'
import { applyAddonLayout, readPricingVisionAddonCopy } from '@/seed/pricingVisionAddon'
import type { Page } from '@/payload-types'

/** Issues #69 and #77: the catalogue PDF source. Three pages, every text from the website. */

type Layout = NonNullable<Page['layout']>

const content = (locale: 'cs' | 'en'): CatalogueContent =>
  JSON.parse(fs.readFileSync(path.resolve('catalogue/content', `${locale}.json`), 'utf8'))

const richText = (text: string) => ({
  root: { type: 'root', children: [{ type: 'paragraph', children: [{ type: 'text', text }] }] },
})

const tierNames = ['Open source', 'Standard', 'Pro', 'Enterprise']

/** The blocks of the live pricing page (13. 12. 2026), shortened. */
const pricingLayout = (columns = tierNames) =>
  [
    { blockType: 'hero', heading: 'AI kontrola kvality za pevnou měsíční cenu' },
    {
      blockType: 'pricingTable',
      source: 'custom',
      footnote: 'Ceny jsou uvedené bez DPH.',
      tiers: [
        { name: 'Open source', price: 'Zdarma', period: '', tagline: 'Sami.' },
        { name: 'Standard', price: '9 900 Kč', period: '/ kamera / měsíc', tagline: 'Jedna.' },
        {
          name: 'Pro',
          price: '14 900 Kč',
          period: '/ kamera / měsíc',
          badge: 'Nejoblíbenější',
          highlighted: true,
        },
        { name: 'Enterprise', price: 'Individuálně' },
      ],
    },
    {
      blockType: 'planComparison',
      isVariantComparison: true,
      columns: [{ name: 'X' }],
      groups: [],
    },
    {
      blockType: 'planComparison',
      columns: columns.map((name) => ({ name })),
      groups: [
        {
          label: 'Kontrola',
          rows: [
            {
              label: 'Pokročilá analytika',
              values: ['', '', '✓', '✓'].map((value) => ({ value })),
            },
            {
              id: 'cenik_vision_row',
              label: 'Robopipe Vision',
              values: [
                '—',
                '0,15 Kč za kontrolu',
                '25 000 kontrol měsíčně v ceně, další 0,15 Kč',
                'Individuálně',
              ].map((value) => ({ value })),
            },
          ],
        },
      ],
    },
    {
      blockType: 'faqAccordion',
      faqs: [
        { question: 'Je hardware v ceně?', answer: richText('Ano.') },
        { question: 'Kolik stojí Robopipe Vision?', answer: richText('0,15 Kč za kontrolu.') },
        87,
      ],
    },
  ] as unknown as Layout

/** The blocks of the live home page, shortened. */
const homeLayout = [
  {
    blockType: 'hero',
    eyebrow: 'Strojové vidění',
    heading: 'AI kontrola kvality',
    text: 'Robopipe hlídá kvalitu.',
  },
  {
    blockType: 'logoCloud',
    heading: 'Provozy',
    logos: [{ name: 'Crocodille' }, { name: 'Wolfberry' }],
  },
  { blockType: 'processSteps', stats: [{ value: 'IP67', label: 'krytí' }] },
  {
    blockType: 'industryCards',
    source: 'custom',
    heading: 'Nasazení podle oboru',
    text: 'Čtyři provozy.',
    cards: [{ title: 'Potravinářství', text: 'Vady a šarže.', image: { url: '/food.svg' } }],
  },
  { blockType: 'industryCards', source: 'solutions', heading: 'Podle úlohy', text: 'Různé úlohy.' },
  { blockType: 'logoCloud', heading: 'Jsme součástí', logos: [] },
] as unknown as Layout

const data = (locale: 'cs' | 'en'): CatalogueData => ({
  locale,
  content: content(locale),
  cover: { ...coverFrom(homeLayout), image: 'data:image/jpeg;base64,AA==' },
  pricing: pricingFrom(pricingLayout()),
  tasks: {
    ...tasksHeadingFrom(homeLayout),
    items: [{ title: 'Kontrola <etiket>', text: 'Text.' }],
  },
  industries: industriesFrom(homeLayout),
  customers: customersFrom(homeLayout),
  contact: {
    heading: 'Domluvte si ukázku',
    text: 'Napište nám.',
    email: 'jan.jelinek@robopipe.io',
    phone: '+420 728 488 116',
    phoneHours: 'Po–Pá, 8:00–17:00',
    bookingUrl: 'https://calendly.com/jan-jelinek/60min',
    address: 'robopipe s.r.o.\nSokolovská 81/55\n186 00 Praha 8 - Karlín\nCzech Republic',
    legalName: 'robopipe s.r.o.',
    companyId: '24111791',
    labels: {
      salesLabel: 'Obchod',
      phoneLabel: 'Telefon',
      officeLabel: 'Kancelář',
      bookingLabel: 'Rezervovat schůzku',
      companyIdLabel: 'IČO',
    },
  },
  tokens: { brand: '#cef94c' },
  logoSvg: '<svg></svg>',
  css: '',
})

describe('catalogue sources (#77)', () => {
  it('reads the tiers, the tier comparison, the footnote and only the Robopipe Vision questions', () => {
    const pricing = pricingFrom(pricingLayout())
    expect(pricing.heading).toBe('AI kontrola kvality za pevnou měsíční cenu')
    expect(pricing.tiers.map((tier) => tier.price)).toEqual([
      'Zdarma',
      '9 900 Kč',
      '14 900 Kč',
      'Individuálně',
    ])
    expect(pricing.comparison.columns).toEqual(tierNames)
    expect(pricing.comparison.groups[0].rows[1].values[2]).toBe(
      '25 000 kontrol měsíčně v ceně, další 0,15 Kč',
    )
    expect(pricing.footnote).toBe('Ceny jsou uvedené bez DPH.')
    expect(pricing.faqs).toEqual([
      { question: 'Kolik stojí Robopipe Vision?', answer: '0,15 Kč za kontrolu.' },
    ])
  })

  it('stops when the comparison columns are not the tiers', () => {
    expect(() => pricingFrom(pricingLayout(['Standard', 'Pro']))).toThrow(/not the tiers/)
    expect(() => pricingFrom([] as unknown as Layout)).toThrow(/no tiers/)
  })

  it('reads the cover, industries, tasks and customers from the home page', () => {
    expect(coverFrom(homeLayout)).toEqual({
      eyebrow: 'Strojové vidění',
      heading: 'AI kontrola kvality',
      text: 'Robopipe hlídá kvalitu.',
      stats: [{ value: 'IP67', label: 'krytí' }],
    })
    expect(industriesFrom(homeLayout).items).toEqual([
      { title: 'Potravinářství', text: 'Vady a šarže.', image: '/food.svg' },
    ])
    expect(tasksHeadingFrom(homeLayout)).toEqual({ heading: 'Podle úlohy', text: 'Různé úlohy.' })
    expect(customersFrom(homeLayout)).toEqual({
      heading: 'Provozy',
      names: ['Crocodille', 'Wolfberry'],
    })
  })

  it('keeps the order of site-settings.solutions and skips a missing page', () => {
    const pages = [
      { id: 8, title: 'Detekce vad', seo: { description: 'B' } },
      { id: 7, title: 'Kamerová kontrola', seo: { description: 'A' } },
    ] as Page[]
    expect(taskItemsFrom(pages, [7, 99, 8])).toEqual([
      { title: 'Kamerová kontrola', text: 'A' },
      { title: 'Detekce vad', text: 'B' },
    ])
  })
})

describe('catalogue', () => {
  it('reads the colours from the website theme', () => {
    const css = fs.readFileSync(path.resolve('src/app/(frontend)/styles.css'), 'utf8')
    const colors = themeColors(css)
    expect(colors.brand).toBe('#cef94c')
    expect(colors['surface-dark']).toBe('#0f0f18')
    expect(colors).not.toHaveProperty('*')
  })

  it.each(['cs', 'en'] as const)(
    '%s: renders exactly three pages with the website data',
    (locale) => {
      const html = renderCatalogue(data(locale))
      expect(html.match(/<section class="page/g)).toHaveLength(PAGE_COUNT)
      expect(PAGE_COUNT).toBe(3)
      expect(html).toContain('--color-brand: #cef94c;')
      expect(html).toContain('Kontrola &lt;etiket&gt;')
      for (const value of [
        '9 900 Kč',
        '14 900 Kč',
        escapeHtml('25 000 kontrol měsíčně v ceně, další 0,15 Kč'),
      ]) {
        expect(html).toContain(value)
      }
      expect(html).toContain('<td class="yes">✓</td>')
      expect(html).toContain('Jan Jelínek')
      expect(html).toContain(escapeHtml(content(locale).contact.role))
      // The office line: street and city, without the company name line and the country.
      expect(html).toContain('<dd>Sokolovská 81/55, 186 00 Praha 8 - Karlín</dd>')
      expect(html).toContain('IČO 24111791')
      expect(html).toContain('href="tel:+420728488116"')
    },
  )

  // Filip 14. 12.: inspection in the unit at the line is unlimited. Only the Robopipe Vision
  // row has a fee per inspection, so it has its own group. The first row looks like the others.
  it.each(['cs', 'en'] as const)(
    '%s: starts the table with the unlimited inspection row, Robopipe Vision is a block at the end',
    (locale) => {
      const texts = content(locale).pricing
      const { main, addon } = tableGroups(
        data(locale).pricing.comparison.groups,
        texts,
        tierNames.length,
      )
      expect(main[0].rows[0]).toMatchObject({ label: texts.inspection.label })
      expect(main[0].rows[0]).not.toHaveProperty('className')
      expect(main[0].rows[0]).not.toHaveProperty('note')
      expect(texts.inspection.values.slice(1)).toEqual(
        Array(texts.inspection.values.length - 1).fill(locale === 'cs' ? 'Neomezeně' : 'Unlimited'),
      )
      expect(main.flatMap((group) => group.rows.map((row) => row.label))).not.toContain(
        'Robopipe Vision',
      )
      expect(addon.label).toBe(texts.vision.group)
      expect(addon.rows).toMatchObject([{ label: 'Robopipe Vision', note: texts.vision.note }])
      const html = renderCatalogue(data(locale))
      expect(html).not.toContain('<tr class="key">')
      // The Vision block is the last part of the table, after the main table.
      expect(html.indexOf('class="addon-block"')).toBeGreaterThan(html.indexOf('</table>'))
      expect(() => tableGroups([], texts, tierNames.length)).toThrow(/no Robopipe Vision row/)
      expect(() =>
        tableGroups(data(locale).pricing.comparison.groups, texts, tierNames.length + 1),
      ).toThrow(/values/)
    },
  )

  // Issue #86: the pricing page shows the inspection row and the Vision add-on group itself. The
  // catalogue PDF stays the same as with the table of 13. 12.
  it.each(['cs', 'en'] as const)('%s: renders the same with the add-on table (#86)', (locale) => {
    const old = pricingLayout() as unknown as Page['layout']
    const { layout, missing } = applyAddonLayout(old, readPricingVisionAddonCopy()[locale])
    expect(missing).toEqual([])
    const withAddon = { ...data(locale), pricing: pricingFrom(layout as never) }
    expect(renderCatalogue(withAddon)).toBe(renderCatalogue(data(locale)))
  })

  // Filip 13. 12.: no new numbers. Every number comes from the website, not from the JSON.
  it('has no numbers and no cloud provider in its own texts', () => {
    for (const locale of ['cs', 'en'] as const) {
      const own = JSON.stringify(content(locale))
      expect(own).not.toMatch(/\d/)
      expect(own).not.toMatch(/google/i)
    }
  })
})

describe('catalogue form email check (D1)', () => {
  it('uses the zod email pattern, so the browser and the server agree', () => {
    expect(EMAIL_PATTERN.source).toBe(z.regexes.email.source)
  })

  it('rejects what the server rejects', () => {
    expect(isValidEmail('jan@firma.cz')).toBe(true)
    expect(isValidEmail('jan@firma.c')).toBe(false)
    expect(isValidEmail('jan@firma')).toBe(false)
    expect(isValidEmail(`${'a'.repeat(64)}@${'b'.repeat(260)}.cz`)).toBe(false)
  })
})

describe('catalogue links (D3)', () => {
  it('makes robopipe.io addresses links and keeps the text', () => {
    expect(linkSite('Aktuální ceník je na robopipe.io/cs/cenik.')).toBe(
      'Aktuální ceník je na <a href="https://robopipe.io/cs/cenik">robopipe.io/cs/cenik</a>.',
    )
    expect(linkSite('robopipe.io')).toBe('<a href="https://robopipe.io">robopipe.io</a>')
    expect(linkSite('a < b')).toBe('a &lt; b')
  })
})
