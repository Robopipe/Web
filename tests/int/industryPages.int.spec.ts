import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { withPageEnding } from '@/lib/pageEnding'
import type { Page } from '@/payload-types'
import {
  industryPageLayout,
  METAL_CARD_ID,
  METAL_SECTION_ID,
  parseIndustryPageCopy,
  readIndustriesCopy,
  readIndustryPageCopy,
  withIndustryCards,
  withIndustrySections,
  withSeoReplacements,
} from '@/seed/industryPages'
import { INDUSTRY_ANCHORS, INDUSTRY_SLUGS_CS } from '@/seed/solutionsMenu'

/**
 * Issue #69 (Filip, 10. 12. 2026 19:10): pages for Potravinářství, Farmacie a zdravotnictví,
 * Retail a e-commerce and Strojírenství. "Strojírenství" replaces "Logistika".
 * No database needed.
 */

type Block = NonNullable<Page['layout']>[number]
const LOCALES = ['cs', 'en'] as const
const COPY_DIR = path.resolve(process.cwd(), 'seed-assets/copy/industry-pages')
const copy = readIndustriesCopy()
const texts = Object.fromEntries(
  INDUSTRY_ANCHORS.map((key) => [
    key,
    { cs: readIndustryPageCopy(key, 'cs'), en: readIndustryPageCopy(key, 'en') },
  ]),
) as Record<
  (typeof INDUSTRY_ANCHORS)[number],
  Record<'cs' | 'en', ReturnType<typeof readIndustryPageCopy>>
>
const rawFiles = fs
  .readdirSync(COPY_DIR)
  .filter((file) => file.endsWith('.md') && file !== 'README.md')
  .map((file) => [file, fs.readFileSync(path.join(COPY_DIR, file), 'utf8')] as const)

const EN_SLUGS = {
  food: 'camera-quality-control-food-industry',
  pharma: 'camera-quality-control-pharma-healthcare',
  retail: 'machine-vision-retail-ecommerce',
  metal: 'camera-quality-control-sheet-metal-parts',
}

describe('industry page copy', () => {
  it('has the slugs of the drafts, the menu uses the same cs slugs', () => {
    for (const key of INDUSTRY_ANCHORS) {
      expect(texts[key].cs.slug).toBe(INDUSTRY_SLUGS_CS[key])
      expect(texts[key].en.slug).toBe(EN_SLUGS[key])
    }
  })

  it('has the same structure in cs and en', () => {
    for (const key of INDUSTRY_ANCHORS) {
      const { cs, en } = texts[key]
      expect(en.sections).toHaveLength(cs.sections.length)
      expect(en.faqs).toHaveLength(cs.faqs.length)
      expect(cs.faqs.length).toBeGreaterThanOrEqual(4)
    }
  })

  it('links only inside its own language', () => {
    for (const [file, text] of rawFiles) {
      const locale = file.split('.')[1]
      const links = [...text.matchAll(/\]\((\/[^)]*)\)/g)].map((m) => m[1])
      expect(links.length, file).toBeGreaterThan(0)
      for (const link of links)
        expect(link.startsWith(`/${locale}/`), `${file}: ${link}`).toBe(true)
    }
  })

  // Filip, 10. 12.: no cloud provider by name. Crocodille: never "three lines" (20. 11.).
  // Logistika is not an industry page. The sheet metal page names no company.
  it('follows the content rules', () => {
    for (const [file, text] of rawFiles) {
      expect(text, file).not.toMatch(/google|gemini/i)
      expect(text, file).not.toMatch(/třech|tři linky|three (sandwich )?lines/i)
      expect(text, file).not.toMatch(/logisti/i)
    }
    for (const locale of LOCALES) {
      const metal = rawFiles.find(([file]) => file === `metal.${locale}.md`)?.[1] ?? ''
      expect(metal).not.toMatch(/Crocodille|Wolfberry|MG Servis|Foodstr|Dina|Hitex|Siemens/)
    }
    expect(JSON.stringify(copy)).not.toMatch(/google|gemini/i)
  })

  it('keeps the prices of the drafts', () => {
    for (const key of ['food', 'pharma', 'metal'] as const) {
      const faq = (locale: 'cs' | 'en') => texts[key][locale].faqs.map((f) => f.answer).join(' ')
      expect(faq('cs')).toContain('9 900 Kč bez DPH')
      expect(faq('cs')).toContain('14 900 Kč bez DPH')
      expect(faq('en')).toContain('€390 excl. VAT')
      expect(faq('en')).toContain('€590 excl. VAT')
    }
  })

  it('stops on a missing field or a broken FAQ', () => {
    const [, food] = rawFiles.find(([file]) => file === 'food.cs.md') ?? []
    expect(() => parseIndustryPageCopy(food!.replace('# Slug', '# Slugs'), 'x.md')).toThrow(
      'x.md: field "Slug" is missing or empty.',
    )
    expect(() =>
      parseIndustryPageCopy(food!.replace('**Musíme kameru', 'Musíme kameru'), 'x.md'),
    ).toThrow('x.md: FAQ entry is not "**question**" + answer.')
  })
})

describe('industry page layout', () => {
  const md = async (markdown: string) =>
    ({ root: { type: 'root', children: [{ type: 'text', text: markdown }] } }) as never

  const layoutOf = (key: (typeof INDUSTRY_ANCHORS)[number], locale: 'cs' | 'en') =>
    industryPageLayout(
      key,
      texts[key][locale],
      { contactPageId: 15, heroImage: 21, illustration: 44, faqs: [1, 2, 3, 4], microcopy: 'm' },
      md,
    )

  it('follows the small-batch page: hero, textMedia, sections, FAQ, form, call to action', async () => {
    const layout = await layoutOf('food', 'cs')
    expect(layout.map((block) => block.blockType)).toEqual([
      'hero',
      'textMedia',
      'content',
      'faqAccordion',
      'contactForm',
      'ctaBanner',
    ])
    const [hero, what] = layout as [
      Extract<Block, { blockType: 'hero' }>,
      Extract<Block, { blockType: 'textMedia' }>,
    ]
    expect(hero).toMatchObject({ heading: texts.food.cs.heading, variant: 'split', image: 21 })
    expect(hero.links?.[0].link).toMatchObject({
      label: 'Domluvit demo',
      type: 'internal',
      page: 15,
    })
    expect(what).toMatchObject({
      heading: texts.food.cs.sections[0].heading,
      media: 44,
      mediaStyle: 'plain',
    })
  })

  it('sheet metal: the hero shows the app screenshot of the language in the app window', async () => {
    const targets = { contactPageId: 15, heroImage: 21, illustration: 44, faqs: [], microcopy: 'm' }
    const [hero] = await industryPageLayout(
      'metal',
      texts.metal.cs,
      { ...targets, heroLocaleImage: 77 },
      md,
    )
    expect(hero).toMatchObject({ image: 21, localeImage: 77, imageStyle: 'window' })
    // First section: the app screen with the part instead of the illustration (Filip 11. 12.).
    const [, metalWhat] = await industryPageLayout(
      'metal',
      texts.metal.cs,
      { ...targets, firstImage: 88 },
      md,
    )
    expect(metalWhat).toMatchObject({ blockType: 'textMedia', media: 88, mediaStyle: 'shadow' })
    const [plain] = await industryPageLayout('food', texts.food.cs, targets, md)
    expect(plain).not.toHaveProperty('localeImage')
    for (const file of [
      copy.metal.images.photo,
      copy.metal.images.app.cs,
      copy.metal.images.app.en,
      copy.metal.images.run.cs,
      copy.metal.images.run.en,
    ]) {
      expect(fs.existsSync(path.resolve(process.cwd(), 'seed-assets/img', file))).toBe(true)
    }
  })

  it('uses the same block ids in cs and en, so the en write fills the cs blocks', async () => {
    for (const key of INDUSTRY_ANCHORS) {
      const ids = async (locale: 'cs' | 'en') => (await layoutOf(key, locale)).map((b) => b.id)
      expect(await ids('en')).toEqual(await ids('cs'))
    }
  })

  it('ends with exactly one inquiry form and no dark call to action', async () => {
    for (const key of INDUSTRY_ANCHORS) {
      const shown = withPageEnding(await layoutOf(key, 'cs'), { heading: 'h', text: 't' })
      expect(shown.filter((b) => b.blockType === 'contactForm')).toHaveLength(1)
      expect(shown.at(-1)?.blockType).toBe('contactForm')
      expect(shown.some((b) => b.blockType === 'ctaBanner')).toBe(false)
      // The template puts the words of the call to action beside the form, as on other pages.
      expect(shown.at(-1)).toMatchObject({
        heading: texts[key].cs.ctaHeading,
        text: texts[key].cs.ctaText,
      })
    }
  })
})

describe('Obory and home: Strojírenství instead of Logistika', () => {
  const pageIds = { food: 163, pharma: 164, retail: 165, metal: 166 }
  const section = (id: string, anchor: string, extra = {}): Block => ({
    id,
    blockType: 'industrySection',
    anchor,
    heading: anchor,
    image: 1,
    imageSide: 'right',
    background: 'tinted',
    bullets: [{ id: `${id}-b`, text: 'x' }],
    ...extra,
  })
  const obory: Block[] = [
    { id: 'hero', blockType: 'hero', heading: 'Obory' },
    section('s1', 'food'),
    section('s2', 'pharma'),
    section('s3', 'retail'),
    section('s4', 'logistics'),
  ]

  it('Obory: the Logistika section becomes the sheet metal section in its place', () => {
    const next = withIndustrySections(obory, 'cs', copy, pageIds, 129)!
    expect(next.map((b) => b.id)).toEqual(['hero', 's1', 's2', 's3', METAL_SECTION_ID])
    expect(next[4]).toMatchObject({
      anchor: 'metal',
      chip: 'Strojírenství',
      image: 129,
      imageSide: 'right',
      background: 'tinted',
      link: { label: 'Více o oboru', type: 'internal', page: 166 },
    })
    const sections = next.filter((b) => b.blockType === 'industrySection')
    expect(sections.map((b) => b.link?.page)).toEqual([163, 164, 165, 166])
    expect(withIndustrySections(next, 'cs', copy, pageIds, 129)).toBeNull()
    const en = withIndustrySections(obory, 'en', copy, pageIds, 129)!
    expect(en[4]).toMatchObject({
      chip: 'Mechanical engineering',
      link: { label: 'See industry' },
    })
    expect(en.map((b) => b.id)).toEqual(next.map((b) => b.id))
  })

  it('Obory: without the pages only the section changes', () => {
    const next = withIndustrySections(obory, 'cs', copy, {}, 129)!
    expect(next.filter((b) => b.blockType === 'industrySection').map((b) => b.link)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ])
  })

  const card = (id: string, anchor: string) => ({
    id,
    title: anchor,
    text: 't',
    image: 40,
    exploreLabel: 'Více o oboru',
    link: { label: anchor, type: 'external' as const, url: `/cs/obory#${anchor}`, newTab: false },
  })
  const home: Block[] = [
    {
      id: 'cards',
      blockType: 'industryCards',
      source: 'custom',
      cards: ['food', 'pharma', 'retail', 'logistics'].map((a, i) => card(`c${i}`, a)),
    },
    { id: 'solutions', blockType: 'industryCards', source: 'solutions' },
  ]

  it('home: the Logistika card becomes the sheet metal card, all cards lead to the pages', () => {
    const next = withIndustryCards(home, 'cs', copy, pageIds, 127)!
    const cards = (next[0] as Extract<Block, { blockType: 'industryCards' }>).cards ?? []
    expect(cards.map((c) => [c.id, c.link?.type, c.link?.page])).toEqual([
      ['c0', 'internal', 163],
      ['c1', 'internal', 164],
      ['c2', 'internal', 165],
      [METAL_CARD_ID, 'internal', 166],
    ])
    expect(cards[3]).toMatchObject({
      title: 'Strojírenství',
      text: copy.metal.card.cs.text,
      image: 127,
      exploreLabel: 'Více o oboru',
    })
    expect(next[1]).toBe(home[1])
    expect(withIndustryCards(next, 'cs', copy, pageIds, 127)).toBeNull()
  })

  it('the short card text comes from the sheet metal draft', () => {
    const hero = texts.metal.cs.text
    for (const word of ['trhliny', 'navařené prvky', 'nalisované matice']) {
      expect(hero.toLowerCase()).toContain(word)
    }
    expect(copy.metal.section.cs.text).toBe(texts.metal.cs.text)
    expect(copy.metal.section.en.text).toBe(texts.metal.en.text)
  })

  it('SEO: replaces the Logistika words once', () => {
    const seo = {
      title: 'Obory — strojové vidění pro potravinářství, farmacii, retail a logistiku | Robopipe',
      description: 'x',
    }
    const next = withSeoReplacements(seo, copy.seo.obory.cs)
    expect(next?.title).toBe(
      'Obory — strojové vidění pro potravinářství, farmacii, retail a strojírenství | Robopipe',
    )
    expect(withSeoReplacements(next!, copy.seo.obory.cs)).toBeNull()
  })
})
