import fs from 'node:fs'
import path from 'node:path'

import type { Locale } from '@/i18n/routing'
import { markdownToLexical } from '@/jobs/markdown'
import type { IndustryCardsBlock, IndustrySectionBlock, Page } from '@/payload-types'

import type { SeoGeoClient } from './remoteClient'
import { parseSeedArgs, type SeedArgs } from './seedArgs'
import { isUploadOf } from './seoGeo'
import {
  INDUSTRIES_SLUG_CS,
  INDUSTRY_ANCHORS,
  INDUSTRY_SLUGS_CS,
  writeSolutionsMenu,
  type IndustryAnchor,
} from './solutionsMenu'

/**
 * Issue #69 (Filip, 10. 12. 2026 19:10): a page for each industry, cs and en:
 * Potravinářství, Farmacie a zdravotnictví, Retail a e-commerce, Strojírenství (the card label;
 * until 11. 12. 2026 "Strojírenství a plech").
 * "Strojírenství" replaces "Logistika" on the home page, on the Obory page and in the
 * menu. The industry cards and the Obory sections link to the new pages.
 *
 * Copy: seed-assets/copy/industry-pages (README there). The structure follows the small-batch
 * page: hero, first section as `textMedia` with the industry illustration, the other sections,
 * FAQ, inquiry form, call to action (the layout template moves it beside the form).
 *
 * Run twice, it changes nothing the second time. A page that exists stays as it is. A page with
 * an unpublished draft is skipped, as in seed:solution-text-media.
 */

type Localized<T> = Record<Locale, T>
type Block = NonNullable<Page['layout']>[number]
type RichText = Awaited<ReturnType<typeof markdownToLexical>>
type Card = NonNullable<IndustryCardsBlock['cards']>[number]

export type IndustryPagesReport = {
  created: string[]
  updated: string[]
  unchanged: string[]
  skipped: string[]
}

const LOCALES: Locale[] = ['cs', 'en']
const ASSETS = path.resolve(process.cwd(), 'seed-assets')
const COPY = path.join(ASSETS, 'copy', 'industry-pages')

/** The anchor of the Obory section and home card that "Strojírenství" replaces. */
export const RETIRED_ANCHOR = 'logistics'

/** Fixed block ids: the cs and en writes address the same blocks. */
export const industryBlockId = (key: IndustryAnchor, part: string): string =>
  `industry-${key}-${part}`

/* ---------------------------------- copy ---------------------------------- */

export type FaqItem = { question: string; answer: string }

export type IndustryPageCopy = {
  seoTitle: string
  seoDescription: string
  slug: string
  eyebrow: string
  heading: string
  text: string
  button: string
  /** Sections of the page: `## heading` and the markdown under it. */
  sections: { heading: string; body: string }[]
  faqHeading: string
  faqs: FaqItem[]
  formHeading: string
  ctaHeading: string
  ctaText: string
  ctaButton: string
}

type SectionCopy = {
  chip: string
  heading: string
  text: string
  bullets: string[]
  stats: [string, string][]
}

export type IndustriesCopy = {
  linkLabel: Localized<string>
  metal: {
    section: Localized<SectionCopy>
    card: Localized<{ title: string; text: string }>
    images: {
      illustration: Localized<string>
      alt: Localized<string>
      /**
       * Crop of the app screenshot with the part and the frames of the checked features, no UI
       * text (one file for both languages): the Obory section, the menu card and the shared hero
       * image. Until 11. 12. 2026 a photo of the part (Filip 11. 12.: an image from the app).
       */
      photo: string
      photoAlt: Localized<string>
      /** App screenshot with the part, per language: the hero of the page (Filip 11. 12.). */
      app: Localized<string>
      appAlt: Localized<string>
      /** App screen Provoz with the part checked OK, per language: the first section of the page. */
      run: Localized<string>
      runAlt: Localized<string>
    }
  }
  /** Exact replacements [old, new] in seo.title and seo.description, by cs slug and locale. */
  seo: Record<string, Localized<[string, string][]>>
}

/** Splits `# Field` lines from their values. */
const fieldsOf = (md: string): Map<string, string> => {
  const fields = new Map<string, string>()
  const parts = md.split(/^# (.+)$/m)
  for (let i = 1; i < parts.length; i += 2) fields.set(parts[i].trim(), parts[i + 1].trim())
  return fields
}

/** Splits markdown at its `## ` lines. Text before the first heading is dropped. */
const sectionsOf = (md: string): { heading: string; body: string }[] => {
  const parts = md.split(/^## (.+)$/m)
  const sections: { heading: string; body: string }[] = []
  for (let i = 1; i < parts.length; i += 2) {
    sections.push({ heading: parts[i].trim(), body: parts[i + 1].trim() })
  }
  return sections
}

/** Parses one copy file (see seed-assets/copy/industry-pages/README.md). */
export const parseIndustryPageCopy = (md: string, file = 'copy'): IndustryPageCopy => {
  const fields = fieldsOf(md)
  const field = (name: string): string => {
    const value = fields.get(name)
    if (!value) throw new Error(`${file}: field "${name}" is missing or empty.`)
    return value
  }
  const [faq] = sectionsOf(field('FAQ'))
  if (!faq) throw new Error(`${file}: the FAQ has no "## heading".`)
  const faqs = faq.body.split(/\n\s*\n/).map((block) => {
    const [first, ...rest] = block.trim().split('\n')
    const question = first.match(/^\*\*(.+)\*\*$/)?.[1]
    const answer = rest.join('\n').trim()
    if (!question || !answer) throw new Error(`${file}: FAQ entry is not "**question**" + answer.`)
    return { question, answer }
  })
  const sections = sectionsOf(field('Content'))
  if (!sections.length) throw new Error(`${file}: the content has no "## heading".`)
  return {
    seoTitle: field('SEO title'),
    seoDescription: field('SEO description'),
    slug: field('Slug'),
    eyebrow: field('Hero eyebrow'),
    heading: field('Hero heading'),
    text: field('Hero text'),
    button: field('Hero button label'),
    sections,
    faqHeading: faq.heading,
    faqs,
    formHeading: field('Contact form heading'),
    ctaHeading: field('CTA heading'),
    ctaText: field('CTA text'),
    ctaButton: field('CTA button label'),
  }
}

export const readIndustryPageCopy = (key: IndustryAnchor, locale: Locale): IndustryPageCopy => {
  const file = path.join(COPY, `${key}.${locale}.md`)
  return parseIndustryPageCopy(fs.readFileSync(file, 'utf8'), path.basename(file))
}

export const readIndustriesCopy = (): IndustriesCopy =>
  JSON.parse(fs.readFileSync(path.join(COPY, 'industries.json'), 'utf8'))

const readMicrocopy = (): Localized<string> => {
  const form = JSON.parse(
    fs.readFileSync(path.join(ASSETS, 'copy', 'landing-lead-form.json'), 'utf8'),
  ) as Localized<{ microcopy: string }>
  return { cs: form.cs.microcopy, en: form.en.microcopy }
}

/* --------------------------------- layout --------------------------------- */

export type PageTargets = {
  contactPageId: number | null
  heroImage: number | null
  /** Image of this language only (an app screenshot). It shows whole, in the app window frame. */
  heroLocaleImage?: number | null
  illustration: number | null
  /** Image of the first section instead of the illustration: an app screenshot, this language. */
  firstImage?: number | null
  faqs: number[]
  microcopy: string
}

const markdown = (body: string, heading?: string) => (heading ? `## ${heading}\n\n${body}` : body)

/**
 * Blocks of an industry page in one locale. `md` converts markdown to rich text. Every block
 * and array row has a fixed id, so the en write fills the blocks of the cs write.
 */
export const industryPageLayout = async (
  key: IndustryAnchor,
  copy: IndustryPageCopy,
  targets: PageTargets,
  md: (markdown: string) => Promise<RichText>,
): Promise<Block[]> => {
  const id = (part: string) => industryBlockId(key, part)
  const contact = (label: string, row: string) => ({
    id: id(row),
    link: targets.contactPageId
      ? { label, type: 'internal' as const, page: targets.contactPageId }
      : { label, type: 'external' as const, url: '/cs/kontakt' },
  })
  const [first, ...rest] = copy.sections
  const layout: Block[] = [
    {
      id: id('hero'),
      blockType: 'hero',
      eyebrow: copy.eyebrow,
      heading: copy.heading,
      text: copy.text,
      links: [contact(copy.button, 'hero-link')],
      image: targets.heroImage,
      ...(targets.heroLocaleImage
        ? { localeImage: targets.heroLocaleImage, imageStyle: 'window' as const }
        : {}),
      variant: targets.heroImage || targets.heroLocaleImage ? 'split' : 'centered',
    },
    {
      id: id('what'),
      blockType: 'textMedia',
      heading: first.heading,
      content: await md(first.body),
      media: targets.firstImage ?? targets.illustration,
      mediaPosition: 'right',
      mediaStyle: targets.firstImage ? 'shadow' : 'plain',
      background: 'tinted',
    },
  ]
  if (rest.length) {
    layout.push({
      id: id('content'),
      blockType: 'content',
      content: await md(rest.map((s) => markdown(s.body, s.heading)).join('\n\n')),
      width: 'narrow',
    })
  }
  if (targets.faqs.length) {
    layout.push({
      id: id('faqs'),
      blockType: 'faqAccordion',
      heading: copy.faqHeading,
      faqs: targets.faqs,
    })
  }
  layout.push(
    {
      id: id('contact'),
      blockType: 'contactForm',
      heading: copy.formHeading,
      microcopy: targets.microcopy,
      showSidebar: false,
    },
    {
      id: id('cta'),
      blockType: 'ctaBanner',
      heading: copy.ctaHeading,
      text: copy.ctaText,
      links: [contact(copy.ctaButton, 'cta-link')],
    },
  )
  return layout
}

/* ------------------------------ Obory, home ------------------------------- */

const idOf = (value: unknown): number | null =>
  typeof value === 'number'
    ? value
    : value && typeof value === 'object' && 'id' in value && typeof value.id === 'number'
      ? value.id
      : null

const anchorOfUrl = (url: string | null | undefined): string | null =>
  url?.match(/#([a-z-]+)$/)?.[1] ?? null

/** Block id of the "Strojírenství" section on the Obory page. */
export const METAL_SECTION_ID = 'industries-metal'
/** Row id of the "Strojírenství" card on the home page. */
export const METAL_CARD_ID = 'home-industry-metal'

/**
 * The Obory layout of one locale: the "Logistika" section becomes "Strojírenství" in
 * its place, and every industry section links to the page of its industry. Null: no change.
 */
export const withIndustrySections = (
  layout: Block[],
  locale: Locale,
  copy: IndustriesCopy,
  pageIds: Partial<Record<IndustryAnchor, number>>,
  sectionImage: number | null,
): Block[] | null => {
  let changed = false
  const next = layout.map((block): Block => {
    if (block.blockType !== 'industrySection') return block
    let section: IndustrySectionBlock = block
    if (section.anchor === RETIRED_ANCHOR) {
      const c = copy.metal.section[locale]
      changed = true
      section = {
        id: METAL_SECTION_ID,
        blockType: 'industrySection',
        anchor: 'metal',
        chip: c.chip,
        heading: c.heading,
        text: c.text,
        image: sectionImage,
        imageSide: block.imageSide,
        background: block.background,
        bullets: c.bullets.map((text, i) => ({ id: `${METAL_SECTION_ID}-bullet-${i}`, text })),
        stats: c.stats.map(([value, label], i) => ({
          id: `${METAL_SECTION_ID}-stat-${i}`,
          value,
          label,
        })),
      }
    }
    const anchor = INDUSTRY_ANCHORS.find((a) => a === section.anchor)
    const page = anchor ? pageIds[anchor] : undefined
    if (page && (idOf(section.link?.page) !== page || !section.link?.label)) {
      changed = true
      section = {
        ...section,
        link: { label: copy.linkLabel[locale], type: 'internal', page, newTab: false },
      }
    }
    return section
  })
  return changed ? next : null
}

/**
 * The industry cards of the home page in one locale: the "Logistika" card becomes
 * "Strojírenství", and every card links to the page of its industry. A card is matched
 * by its link: the Obory anchor (`/cs/obory#food`) or the page of the industry. Null: no change.
 */
export const withIndustryCards = (
  layout: Block[],
  locale: Locale,
  copy: IndustriesCopy,
  pageIds: Partial<Record<IndustryAnchor, number>>,
  illustration: number | null,
): Block[] | null => {
  const keyOf = (card: Card): IndustryAnchor | typeof RETIRED_ANCHOR | null => {
    const page = card.link?.type === 'internal' ? idOf(card.link.page) : null
    const byPage = INDUSTRY_ANCHORS.find((key) => page !== null && pageIds[key] === page)
    if (byPage) return byPage
    const anchor = card.link?.type === 'external' ? anchorOfUrl(card.link.url) : null
    if (anchor === RETIRED_ANCHOR) return RETIRED_ANCHOR
    return INDUSTRY_ANCHORS.find((key) => key === anchor) ?? null
  }
  let changed = false
  const next = layout.map((block): Block => {
    if (block.blockType !== 'industryCards' || block.source !== 'custom') return block
    const cards = (block.cards ?? []).map((card): Card => {
      const key = keyOf(card)
      if (!key) return card
      let next = card
      if (key === RETIRED_ANCHOR) {
        const c = copy.metal.card[locale]
        next = {
          ...card,
          id: METAL_CARD_ID,
          title: c.title,
          text: c.text,
          image: illustration,
          link: { ...card.link, label: c.title },
        }
      }
      const cardKey: IndustryAnchor = key === RETIRED_ANCHOR ? 'metal' : key
      const page = pageIds[cardKey]
      if (page && (next.link?.type !== 'internal' || idOf(next.link.page) !== page)) {
        next = {
          ...next,
          link: { ...next.link, type: 'internal', page, url: null, newTab: false },
        }
      }
      if (next !== card) changed = true
      return next
    })
    return { ...block, cards }
  })
  return changed ? next : null
}

type Seo = Page['seo']

/** The SEO texts with the replacements applied. Null: no old text found. */
export const withSeoReplacements = (
  seo: Seo,
  replacements: [string, string][] | undefined,
): Seo | null => {
  if (!seo || !replacements?.length) return null
  let { title, description } = seo
  for (const [from, to] of replacements) {
    title = title?.replace(from, to)
    description = description?.replace(from, to)
  }
  return title === seo.title && description === seo.description
    ? null
    : { ...seo, title, description }
}

/* ---------------------------------- run ----------------------------------- */

export const INDUSTRY_PAGES_USAGE =
  'Usage: pnpm seed:industry-pages [--dry-run] [--production] [--remote=<URL>]'

export const parseIndustryPagesArgs = (args: string[]): SeedArgs =>
  parseSeedArgs(args, INDUSTRY_PAGES_USAGE)

export const applyIndustryPages = async (
  client: SeoGeoClient,
  { dryRun = false }: { dryRun?: boolean } = {},
): Promise<IndustryPagesReport> => {
  const report: IndustryPagesReport = { created: [], updated: [], unchanged: [], skipped: [] }
  const write = !dryRun
  const copy = readIndustriesCopy()
  const microcopy = readMicrocopy()
  const md = (text: string) => markdownToLexical(client.config, text)

  const findPage = async (slug: string) => {
    const { docs } = await client.find({
      collection: 'pages',
      where: { slug: { equals: slug } },
      locale: 'cs',
      draft: false,
      limit: 1,
      depth: 0,
    })
    return docs[0] ?? null
  }
  const readLocale = (id: number, locale: Locale) =>
    client.findByID({
      collection: 'pages',
      id,
      locale,
      draft: false,
      depth: 0,
      fallbackLocale: false,
    })
  /** True when the page has a draft newer than its published version. */
  const hasDraft = async (id: number) =>
    (await client.findByID({ collection: 'pages', id, locale: 'cs', draft: true, depth: 0 }))
      ._status === 'draft'

  /** An upload of seed-assets/img, found again by its file name. */
  const upload = async (file: string, alt: Localized<string>): Promise<number | null> => {
    const found = await client.find({
      collection: 'media',
      where: { filename: { like: path.parse(file).name } },
      limit: 100,
      depth: 0,
    })
    const existing = found.docs.find((doc) => isUploadOf(file, doc.filename))
    if (existing) {
      report.unchanged.push(`media ${file}`)
      return existing.id
    }
    report.created.push(`media ${file}`)
    if (!write) return null
    const doc = await client.create({
      collection: 'media',
      locale: 'cs',
      data: { alt: alt.cs },
      filePath: path.join(ASSETS, 'img', file),
    })
    await client.update({ collection: 'media', id: doc.id, locale: 'en', data: { alt: alt.en } })
    return doc.id
  }

  const images = copy.metal.images
  const metalIllustration: Localized<number | null> = {
    cs: await upload(images.illustration.cs, images.alt),
    en: await upload(images.illustration.en, images.alt),
  }
  const photo = await upload(images.photo, images.photoAlt)
  const appImage: Localized<number | null> = {
    cs: await upload(images.app.cs, images.appAlt),
    en: await upload(images.app.en, images.appAlt),
  }
  const runImage: Localized<number | null> = {
    cs: await upload(images.run.cs, images.runAlt),
    en: await upload(images.run.en, images.runAlt),
  }

  const contact = await findPage('kontakt')
  const industries = await findPage(INDUSTRIES_SLUG_CS)
  const home = await findPage('home')

  /** Hero photo of each industry: the image of its Obory section. */
  const heroImages: Partial<Record<IndustryAnchor, number | null>> = { metal: photo }
  for (const block of industries?.layout ?? []) {
    if (block.blockType !== 'industrySection') continue
    const anchor = INDUSTRY_ANCHORS.find((a) => a === block.anchor)
    if (anchor && anchor !== 'metal') heroImages[anchor] = idOf(block.image)
  }

  /** Illustration of each industry and locale: the image of its home card. */
  const illustrations: Localized<Partial<Record<IndustryAnchor, number | null>>> = {
    cs: { metal: metalIllustration.cs },
    en: { metal: metalIllustration.en },
  }
  if (home) {
    for (const locale of LOCALES) {
      const doc = await readLocale(home.id, locale)
      for (const block of doc.layout ?? []) {
        if (block.blockType !== 'industryCards' || block.source !== 'custom') continue
        for (const card of block.cards ?? []) {
          // Before this script the cards link to the Obory sections (`/cs/obory#food`). The
          // illustrations are only needed then: an existing page is not written again.
          const anchor = card.link?.type === 'external' ? anchorOfUrl(card.link.url) : null
          const key = INDUSTRY_ANCHORS.find((a) => a !== 'metal' && a === anchor)
          if (key) illustrations[locale][key] = idOf(card.image)
        }
      }
    }
  }

  /* FAQs: the faqs collection has no key field. The Czech question identifies a FAQ. */
  const faq = async (cs: FaqItem, en: FaqItem): Promise<number | null> => {
    const found = await client.find({
      collection: 'faqs',
      where: { question: { equals: cs.question } },
      locale: 'cs',
      limit: 1,
      depth: 0,
    })
    if (found.docs[0]) return found.docs[0].id
    report.created.push(`faq "${cs.question}"`)
    if (!write) return null
    const doc = await client.create({
      collection: 'faqs',
      locale: 'cs',
      data: { question: cs.question, answer: await md(cs.answer) },
    })
    await client.update({
      collection: 'faqs',
      id: doc.id,
      locale: 'en',
      data: { question: en.question, answer: await md(en.answer) },
    })
    return doc.id
  }

  /* The four pages. */
  const pageIds: Partial<Record<IndustryAnchor, number>> = {}
  for (const key of INDUSTRY_ANCHORS) {
    const texts = { cs: readIndustryPageCopy(key, 'cs'), en: readIndustryPageCopy(key, 'en') }
    if (texts.cs.slug !== INDUSTRY_SLUGS_CS[key]) {
      throw new Error(
        `${key}.cs.md: slug "${texts.cs.slug}", the menu expects "${INDUSTRY_SLUGS_CS[key]}".`,
      )
    }
    if (texts.cs.faqs.length !== texts.en.faqs.length) {
      throw new Error(`${key}: the cs and en copy have a different number of FAQs.`)
    }
    const label = `page ${texts.cs.slug}`
    const existing = await findPage(texts.cs.slug)
    if (existing) {
      pageIds[key] = existing.id
      report.unchanged.push(label)
      continue
    }
    const faqs: number[] = []
    for (const [i, item] of texts.cs.faqs.entries()) {
      const id = await faq(item, texts.en.faqs[i])
      if (id) faqs.push(id)
    }
    report.created.push(label)
    if (!write) continue
    const targets = (locale: Locale): PageTargets => ({
      contactPageId: contact?.id ?? null,
      heroImage: heroImages[key] ?? null,
      heroLocaleImage: key === 'metal' ? appImage[locale] : null,
      illustration: illustrations[locale][key] ?? null,
      firstImage: key === 'metal' ? runImage[locale] : null,
      faqs,
      microcopy: microcopy[locale],
    })
    const data = async (locale: Locale) => ({
      title: texts[locale].heading,
      slug: texts[locale].slug,
      seo: { title: texts[locale].seoTitle, description: texts[locale].seoDescription },
      layout: await industryPageLayout(key, texts[locale], targets(locale), md),
      _status: 'published' as const,
    })
    // Czech first: it adds the blocks. English then fills its values by block id.
    const doc = await client.create({ collection: 'pages', locale: 'cs', data: await data('cs') })
    await client.update({ collection: 'pages', id: doc.id, locale: 'en', data: await data('en') })
    pageIds[key] = doc.id
  }

  /* Obory and home: "Strojírenství" instead of "Logistika", links to the pages. */
  const rewrite = async (
    page: Page | null,
    slug: string,
    change: (layout: Block[], locale: Locale) => Block[] | null,
  ) => {
    const label = `page ${slug}`
    if (!page) {
      report.skipped.push(`${label} (missing)`)
      return
    }
    if (await hasDraft(page.id)) {
      report.skipped.push(`${label} (unpublished draft: publish or discard it, then run again)`)
      return
    }
    const next = {} as Localized<{ layout: Block[] | null; seo: Seo | null }>
    for (const locale of LOCALES) {
      const doc = await readLocale(page.id, locale)
      next[locale] = {
        layout: change(doc.layout ?? [], locale),
        seo: withSeoReplacements(doc.seo, copy.seo[slug]?.[locale]),
      }
    }
    const changed = LOCALES.filter((l) => next[l].layout || next[l].seo)
    if (!changed.length) {
      report.unchanged.push(label)
      return
    }
    report.updated.push(
      `${label} (${LOCALES.flatMap((l) => [
        ...(next[l].layout ? [`${l} blocks`] : []),
        ...(next[l].seo ? [`${l} SEO`] : []),
      ]).join(', ')})`,
    )
    if (!write) return
    // Both locales: the layout is shared, so the cs write must not drop en values.
    for (const locale of LOCALES) {
      const { layout, seo } = next[locale]
      await client.update({
        collection: 'pages',
        id: page.id,
        locale,
        data: {
          layout: layout ?? (await readLocale(page.id, locale)).layout ?? [],
          ...(seo ? { seo } : {}),
          _status: 'published',
        },
      })
    }
  }
  await rewrite(industries, INDUSTRIES_SLUG_CS, (layout, locale) =>
    withIndustrySections(layout, locale, copy, pageIds, photo),
  )
  await rewrite(home, 'home', (layout, locale) =>
    withIndustryCards(layout, locale, copy, pageIds, metalIllustration[locale]),
  )

  /* Menu: the cards lead to the pages, "Strojírenství" instead of "Logistika". */
  const menu = await writeSolutionsMenu(client, undefined, { dryRun })
  const menuChanged = menu.some((line) => /^(cs|en): (?!unchanged)/.test(line))
  ;(menuChanged ? report.updated : report.unchanged).push(`header (${menu.join('; ')})`)

  return report
}
