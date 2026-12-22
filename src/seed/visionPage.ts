/**
 * The page "Robopipe Vision" (slug robopipe-vision, cs + en), issue #69. Idempotent: a second
 * run changes nothing. Moved into the repository from the release script upsertVisionPage.ts
 * (issue #81), so that the content migration 20261213_01_vision_page writes the page on deploy.
 *
 * All reader text comes from seed-assets/vision/draft.md (part A = cs, part B = en) and
 * seed-assets/vision/howitworks.md (approved by Filip 2026-12-10 19:15). Every h2 section is a
 * `textMedia` block, the app screenshots differ per language, and the page ends with the inquiry
 * form. The "How it works" diagram has a row for wide screens and a column for phones.
 *
 * Files: seed-assets/vision (illustration, diagram/, app/ with app/webp/). Uploads are found
 * again by file name, so keep the names. A changed picture needs a new file name.
 */
import fs from 'node:fs'
import path from 'node:path'

import type { SeoGeoClient } from './remoteClient'

const ASSETS = path.resolve(process.cwd(), 'seed-assets', 'vision')
const DRAFT = path.join(ASSETS, 'draft.md')
const HOW = path.join(ASSETS, 'howitworks.md')
const SLUG = 'robopipe-vision'
// Hero illustration (Filip 2026-12-10: an illustration, not a photo). One drawing without words
// for both languages, because the hero `image` field is not localised. Text is glyph outlines.
const ILLUSTRATION = {
  file: path.join(ASSETS, 'robopipe-vision-illustration.svg'),
  alt: {
    cs: 'Robopipe Vision: kamera porovná kus na pracovišti s jednou fotkou správného kusu a do 5 sekund ukáže výsledek',
    en: 'Robopipe Vision: the camera compares the part at the workstation with one photo of a correct part and shows the result within 5 seconds',
  },
}
// App screenshots with photos of real parts (Filip 2026-12-10 14:44 chose the generated set;
// round 2 point 17 replaced the drawn parts from app/). Same file names, so the upload is replaced.
const APP_SHOTS = path.join(ASSETS, 'app')
const DIAGRAM_DIR = path.join(ASSETS, 'diagram')
const DIAGRAM: Record<'cs' | 'en', string> = {
  cs: `${DIAGRAM_DIR}/robopipe-vision-diagram-cs.svg`,
  en: `${DIAGRAM_DIR}/robopipe-vision-diagram-en.svg`,
}
const DIAGRAM_MOBILE: Record<'cs' | 'en', string> = {
  cs: `${DIAGRAM_DIR}/robopipe-vision-diagram-mobile-cs.svg`,
  en: `${DIAGRAM_DIR}/robopipe-vision-diagram-mobile-en.svg`,
}
const DIAGRAM_ALT = {
  cs: 'Jak Robopipe Vision funguje: reference správného kusu, seznam Co model hlídá, kus ve výřezu Zóna, kontrola v cloudu, výsledek a Historie kontrol',
  en: 'How Robopipe Vision works: reference of good part, what the model checks, part in camera Zone, check in the cloud, result and Check history',
}
const WEBP = `${APP_SHOTS}/webp`
type Locale = 'cs' | 'en'
/**
 * Step screenshots in step order (point 11: step 5 shows a camera screen). Step 3 shows the
 * Reference page with the captured photo of the online project (2026-12-22, media 143 and 144
 * on production). It replaced the Capture screen of an offline project.
 */
const STEP_SHOTS = ['newProject', 'zone', 'referencePhoto', 'reference', 'runNok', 'detail'] as const
type Shot = (typeof STEP_SHOTS)[number] | 'history'
/** App screenshot file per language. Alt text of step shots comes from howitworks.md. */
const SHOT_FILES: Record<Shot, (l: Locale) => string> = {
  newProject: (l) => `${WEBP}/${l}-02-new-project-details.webp`,
  zone: (l) => `${WEBP}/${l}-05-camera-settings-zone.webp`,
  referencePhoto: (l) => `${WEBP}/${l}-03-reference-photo.webp`,
  reference: (l) => `${APP_SHOTS}/${l}-04-product-reference-checklist.png`,
  runNok: (l) => `${WEBP}/${l}-05-run-nok-missing-part.webp`,
  detail: (l) => `${APP_SHOTS}/${l}-09-check-detail-wrong-place.png`,
  history: (l) => `${APP_SHOTS}/${l}-08-check-history.png`,
}
/** Alt text for shots that howitworks.md does not describe (written from the image content). */
const OWN_ALT: Partial<Record<Shot, Record<Locale, string>>> = {
  referencePhoto: {
    cs: 'Stránka Reference: produkt Montážní deska MP-40 s nasnímanou referenční fotkou, model fotku prochází, vpravo panel Položky na referenci',
    en: 'Reference page: the product Mounting plate MP-40 with a captured reference photo while the model reads it, and the Items on the reference panel',
  },
  runNok: {
    cs: 'Stránka Provoz: Kamera 2 hlásí NOK u sady spojovacího materiálu KS-12, chybí inbusový klíč, Kamera 1 právě kontroluje desku MP-40',
    en: 'Run page: Camera 2 reports NOK for the fastener kit KS-12 with a missing Allen wrench, while Camera 1 checks the MP-40 plate',
  },
  history: {
    cs: 'Aplikace Robopipe Vision: historie kontrol s výsledkem a důvodem každé vady',
    en: 'Robopipe Vision app: check history with the result and the reason for each defect',
  },
}
/** New button labels (round 1): the pricing link in the "Pricing" section. */
const PRICING_LINK_LABEL = { cs: 'Zobrazit ceník', en: 'View pricing' } as const
const IN_TEXT_LINK = {
  cs: { words: 'Běžná kontrola Robopipe', url: '/cs/kamerova-kontrola-kvality' },
  en: { words: 'Standard Robopipe inspection', url: '/en/camera-quality-inspection' },
} as const

// ---------- parse the draft ----------
type Copy = {
  seoTitle: string
  seoDescription: string
  h1: string
  lead: string
  /** The h2 sections before the call to action, in page order. */
  sections: { heading: string; md: string }[]
  ctaHeading: string
  ctaText: string
  ctaLabel: string
}

const parsePart = (md: string): Copy => {
  const lines = md.split('\n')
  const field = (re: RegExp) => {
    const line = lines.find((l) => re.test(l))
    if (!line) throw new Error(`Missing field ${re}`)
    return line.replace(re, '').trim()
  }
  const seoTitle = field(/^\*\*SEO (titulek|title):\*\*/)
  const seoDescription = field(/^\*\*Meta (popis|description):\*\*/)
  const h1Index = lines.findIndex((l) => l.startsWith('# '))
  const h1 = lines[h1Index].slice(2).trim()
  const rest = lines.slice(h1Index + 1).join('\n').trim()
  const blocks = rest.split(/\n\s*\n/)
  const lead = blocks[0].trim()
  const afterLead = blocks.slice(1).join('\n\n')
  const sections = afterLead.split(/\n(?=## )/)
  const cta = sections.pop()!.trim().split(/\n\s*\n/)
  if (cta.length !== 3) throw new Error('CTA section must have heading, text and button label')
  return {
    seoTitle,
    seoDescription,
    h1,
    lead,
    sections: sections.map((section) => {
      const [first, ...body] = section.trim().split('\n')
      return { heading: first.replace(/^## /, '').trim(), md: body.join('\n').trim() }
    }),
    ctaHeading: cta[0].replace(/^## /, '').trim(),
    ctaText: cta[1].trim(),
    ctaLabel: cta[2].trim(),
  }
}

const draft = fs.readFileSync(DRAFT, 'utf8')
const partA = draft.split(/^## A\. .*$/m)[1].split(/^## B\. /m)[0].replace(/\n---\s*$/, '')
const partB = draft.split(/^## B\. .*$/m)[1].split(/^## C\. /m)[0].replace(/\n---\s*$/, '')
const copy: Record<Locale, Copy> = { cs: parsePart(partA.trim()), en: parsePart(partB.trim()) }

// ---------- parse howitworks.md (points 10 and 11), words unchanged ----------
type How = {
  steps: { title: string; text: string; alt: string }[]
  nokHeading: string
  nok: string
  caption: string
  intro: string
  fits: string
  fullPricing: string
}
const howMd = fs.readFileSync(HOW, 'utf8')
const between = (start: RegExp, end?: RegExp) => {
  const after = howMd.split(start)[1]
  if (after === undefined) throw new Error(`howitworks.md: missing ${start}`)
  return (end ? after.split(end)[0] : after).replace(/\n---\s*$/, '').trim()
}
const lastParagraph = (md: string) => md.split(/\n\s*\n/).pop()!.trim()
const parseSteps = (md: string, marker: RegExp, altPrefix: RegExp, imagePrefix: RegExp) => {
  const chunks = md.split(marker).slice(1)
  if (chunks.length !== 6) throw new Error(`Expected 6 steps, got ${chunks.length}`)
  return chunks.map((chunk) => {
    const [title, ...rest] = chunk.trim().split('\n')
    const alt = rest.find((l) => altPrefix.test(l))?.replace(altPrefix, '').trim()
    if (!alt) throw new Error(`Step without alt text: ${title}`)
    const body = rest
      .filter((l) => !altPrefix.test(l) && !imagePrefix.test(l))
      .join('\n')
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
    if (body.length !== 1) throw new Error(`Step must have one paragraph: ${title}`)
    return { title: title.replace(/^\d+\.\s*/, '').trim(), text: body[0], alt }
  })
}
const enPart = between(/^## D\. .*$/m, /^## E\. /m)
const how: Record<Locale, How> = {
  cs: {
    steps: parseSteps(between(/^## A\. .*$/m, /^## B\. /m), /^### \d+\. /m, /^Alt popis:/, /^Snímek:/),
    nokHeading: /^## B\. (.*)$/m.exec(howMd)![1].trim(),
    nok: between(/^## B\. .*$/m, /^## C\. /m),
    caption: lastParagraph(between(/^## C\. .*$/m, /^## D\. /m)),
    intro: between(/^### E1\. .*$/m, /^### E2\. /m),
    fits: between(/^### E2\. .*$/m, /^### E3\. /m),
    fullPricing: between(/^### E3\. .*$/m, /^## F\. /m),
  },
  en: {
    steps: parseSteps(enPart.split(/^### What the operator/m)[0], /^#### \d+\. /m, /^Alt text:/, /^Image:/),
    nokHeading: /^### (What the operator sees on NOK)$/m.exec(enPart)![1].trim(),
    nok: enPart.split(/^### What the operator sees on NOK$/m)[1].split(/^### Diagram labels$/m)[0].trim(),
    caption: lastParagraph(enPart.split(/^### Diagram labels$/m)[1]),
    intro: between(/^### F1\. .*$/m, /^### F2\. /m),
    fits: between(/^### F2\. .*$/m, /^### F3\. /m),
    fullPricing: between(/^### F3\. .*$/m),
  },
}
const altFor = (shot: Shot, locale: Locale) => {
  const step = STEP_SHOTS.indexOf(shot as (typeof STEP_SHOTS)[number])
  const own = OWN_ALT[shot]?.[locale]
  if (own) return own
  if (step === -1) throw new Error(`No alt text for ${shot}`)
  return how[locale].steps[step].alt
}

// ---------- lexical in the shape Payload stores ----------
const text = (t: string, format = 0) => ({
  mode: 'normal',
  text: t,
  type: 'text',
  style: '',
  detail: 0,
  format,
  version: 1,
})

const inline = (s: string, locale: Locale): unknown[] => {
  const out: unknown[] = []
  for (const part of s.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g)) {
    if (!part) continue
    if (part.startsWith('**')) {
      out.push(text(part.slice(2, -2), 1))
      continue
    }
    const md = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part)
    if (md) {
      out.push({
        type: 'link',
        fields: { url: md[2], newTab: false, linkType: 'custom' },
        format: '',
        indent: 0,
        version: 3,
        children: [text(md[1])],
        direction: null,
      })
      continue
    }
    const { words, url } = IN_TEXT_LINK[locale]
    const at = part.indexOf(words)
    if (at === -1) {
      out.push(text(part))
      continue
    }
    if (at > 0) out.push(text(part.slice(0, at)))
    out.push({
      type: 'link',
      fields: { url, newTab: false, linkType: 'custom' },
      format: '',
      indent: 0,
      version: 3,
      children: [text(words)],
      direction: null,
    })
    if (part.slice(at + words.length)) out.push(text(part.slice(at + words.length)))
  }
  return out
}

const toLexical = (md: string, locale: Locale) => {
  const children = md.split(/\n\s*\n|\n(?=## )/).flatMap((raw): unknown[] => {
    const block = raw.trim()
    if (!block) return []
    if (block.startsWith('## ')) {
      return [
        {
          tag: 'h2',
          type: 'heading',
          format: '',
          indent: 0,
          version: 1,
          children: inline(block.slice(3).trim(), locale),
          direction: null,
        },
      ]
    }
    const items = block.split('\n')
    const ordered = items.every((l) => /^\d+\. /.test(l))
    const bullet = items.every((l) => /^- /.test(l))
    if (ordered || bullet) {
      return [
        {
          tag: ordered ? 'ol' : 'ul',
          type: 'list',
          start: 1,
          format: '',
          indent: 0,
          version: 1,
          listType: ordered ? 'number' : 'bullet',
          direction: null,
          children: items.map((l, i) => ({
            type: 'listitem',
            value: i + 1,
            format: '',
            indent: 0,
            version: 1,
            children: inline(l.replace(/^(\d+\.|-) /, ''), locale),
            direction: null,
          })),
        },
      ]
    }
    if (items.length > 1) throw new Error(`Unexpected multi-line block: ${block}`)
    return [
      {
        type: 'paragraph',
        format: '',
        indent: 0,
        version: 1,
        children: inline(block, locale),
        direction: null,
        textStyle: '',
        textFormat: 0,
      },
    ]
  })
  return {
    root: { type: 'root', format: '', indent: 0, version: 1, children, direction: null },
  }
}

// ---------- desired document ----------
type Ids = {
  contactPage: number
  pricingPage: number
  heroImage: number
  diagram: number
  diagramMobile: number
  shots: Record<Shot, number>
}

const desired = (c: Copy, locale: Locale, ids: Ids) => {
  const contactLink = (id: string) => ({
    id,
    link: { label: c.ctaLabel, type: 'internal', page: ids.contactPage, url: null, newTab: false },
  })
  const [howSection, fits, unit, pricing] = c.sections
  if (!pricing || c.sections.length !== 4) throw new Error('Expected 4 h2 sections before the CTA')
  const h = how[locale]
  return {
    title: c.h1,
    slug: SLUG,
    _status: 'published',
    seo: { title: c.seoTitle, description: c.seoDescription },
    layout: [
      {
        id: 'robopipe-vision-hero',
        blockType: 'hero',
        variant: 'split',
        image: ids.heroImage,
        heading: c.h1,
        text: h.intro,
        links: [contactLink('robopipe-vision-hero-link')],
      },
      {
        // Diagram over the container width, then the steps with an app screenshot each.
        id: 'robopipe-vision-how',
        blockType: 'textMedia',
        heading: howSection.heading,
        content: toLexical(h.caption, locale),
        links: [],
        media: ids.diagram,
        mediaMobile: ids.diagramMobile,
        mediaPosition: 'wide',
        mediaStyle: 'plain',
        itemsStyle: 'steps',
        items: h.steps.map((step, i) => ({
          id: `robopipe-vision-how-step-${i + 1}`,
          image: ids.shots[STEP_SHOTS[i]],
          title: step.title,
          text: step.text,
        })),
        background: 'white',
      },
      {
        id: 'robopipe-vision-nok',
        blockType: 'textMedia',
        heading: h.nokHeading,
        content: toLexical(h.nok, locale),
        links: [],
        media: null,
        items: [],
        background: 'tinted',
      },
      {
        id: 'robopipe-vision-fits',
        blockType: 'textMedia',
        heading: fits.heading,
        content: toLexical(h.fits, locale),
        links: [],
        media: ids.shots.history,
        mediaPosition: 'right',
        mediaStyle: 'window',
        items: [],
        background: 'white',
      },
      {
        id: 'robopipe-vision-unit',
        blockType: 'textMedia',
        heading: unit.heading,
        content: toLexical(unit.md, locale),
        links: [],
        media: null,
        items: [],
        background: 'tinted',
      },
      {
        id: 'robopipe-vision-pricing',
        blockType: 'textMedia',
        heading: pricing.heading,
        content: toLexical(`${pricing.md}\n\n${h.fullPricing}`, locale),
        links: [
          {
            id: 'robopipe-vision-pricing-link',
            link: {
              label: PRICING_LINK_LABEL[locale],
              type: 'internal',
              page: ids.pricingPage,
              url: null,
              newTab: false,
            },
          },
        ],
        media: null,
        items: [],
        background: 'white',
      },
      {
        // Page ending (round 1): the inquiry form with the CTA heading and text beside it.
        id: 'robopipe-vision-contact',
        blockType: 'contactForm',
        heading: c.ctaHeading,
        text: c.ctaText,
        showSidebar: false,
      },
    ],
  }
}

/** True when every key of `want` has the same value in `have` (arrays: same length). */
const covers = (want: unknown, have: unknown): boolean => {
  if (want === null || typeof want !== 'object') {
    if (want === null) return have === null || have === undefined
    return want === have
  }
  if (Array.isArray(want)) {
    return Array.isArray(have) && have.length === want.length && want.every((w, i) => covers(w, have[i]))
  }
  if (!have || typeof have !== 'object') return false
  const idOf = (v: unknown) => (v && typeof v === 'object' && 'id' in v ? (v as { id: unknown }).id : v)
  return Object.entries(want).every(([k, w]) => {
    const h = (have as Record<string, unknown>)[k]
    if (typeof w === 'number' && ['image', 'page', 'media', 'mediaMobile'].includes(k)) return idOf(h) === w
    return covers(w, h)
  })
}

/**
 * Writes the page through the local API or the REST client. With dryRun only lists the
 * changes. Returns the change list (none when the page already matches).
 */
export const applyVisionPage = async (
  client: SeoGeoClient,
  { dryRun, remote = false }: { dryRun: boolean; remote?: boolean },
): Promise<Record<string, string[]>> => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const payload = client as any
  const pageId = async (slug: string) => {
    const found = await payload.find({
      collection: 'pages',
      locale: 'cs',
      where: { slug: { equals: slug } },
      limit: 1,
      depth: 0,
    })
    const id: number | undefined = found.docs[0]?.id
    if (!id) throw new Error(`Page (cs slug ${slug}) not found`)
    return id
  }
  const changes: string[] = []

  /**
   * Uploads a file once, found again by its file name. A different file under the same name
   * (a new diagram from Arthur) replaces the stored file. Alt text goes to both languages:
   * a screenshot of one language is used on that language's page only.
   */
  const upload = async (file: string, alt: Record<Locale, string>): Promise<number> => {
    if (!fs.existsSync(file)) throw new Error(`File not found: ${file}`)
    const fileName = path.basename(file)
    // Payload stores a second file with the same name as "name-1.png". Match both forms and
    // take the newest, so a repeated run does not upload the file again.
    const ext = path.extname(fileName)
    const stem = fileName.slice(0, -ext.length)
    const sameName = new RegExp(`^${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(-\\d+)?${ext.replace('.', '\\.')}$`)
    const found = await payload.find({
      collection: 'media',
      where: { filename: { like: stem } },
      sort: '-id',
      limit: 50,
      depth: 0,
    })
    const doc = found.docs.find((d: { filename?: string | null }) => sameName.test(d.filename ?? ''))
    const size = fs.statSync(file).size
    // Payload re-encodes WebP on upload, so the stored size never equals the file size. WebP
    // matches by name only (as seed:solution-text-media does). Use a new name for a new picture.
    if (doc && (doc.filesize === size || ext === '.webp')) {
      for (const locale of ['cs', 'en'] as const) {
        const have = await payload.findByID({ collection: 'media', id: doc.id, locale, depth: 0, fallbackLocale: false })
        if (have.alt === alt[locale]) continue
        changes.push(`alt ${locale} ${fileName}`)
        if (!dryRun) await payload.update({ collection: 'media', id: doc.id, locale, data: { alt: alt[locale] } })
      }
      return doc.id
    }
    changes.push(`${doc ? 'replace' : 'upload'} ${fileName}`)
    if (dryRun) return doc?.id ?? -1
    // The REST client cannot replace a stored file. Upload it under a new name instead.
    if (remote && doc) throw new Error(`--remote cannot replace ${fileName}: use a new file name`)
    const saved = doc
      ? await payload.update({ collection: 'media', id: doc.id, locale: 'cs', data: { alt: alt.cs }, filePath: file })
      : await payload.create({ collection: 'media', locale: 'cs', data: { alt: alt.cs }, filePath: file })
    await payload.update({ collection: 'media', id: saved.id, locale: 'en', data: { alt: alt.en } })
    return saved.id
  }

  const contactPage = await pageId('kontakt')
  const pricingPage = await pageId('cenik')
  const heroImage = await upload(ILLUSTRATION.file, ILLUSTRATION.alt)
  const idsFor = async (locale: Locale): Promise<Ids> => {
    const shots = {} as Record<Shot, number>
    for (const key of Object.keys(SHOT_FILES) as Shot[]) {
      const alt = altFor(key, locale)
      shots[key] = await upload(SHOT_FILES[key](locale), { cs: alt, en: alt })
    }
    const diagramAlt = DIAGRAM_ALT[locale]
    const diagram = await upload(DIAGRAM[locale], { cs: diagramAlt, en: diagramAlt })
    const diagramMobile = await upload(DIAGRAM_MOBILE[locale], { cs: diagramAlt, en: diagramAlt })
    return { contactPage, pricingPage, heroImage, diagram, diagramMobile, shots }
  }

  const want = {
    cs: desired(copy.cs, 'cs', await idsFor('cs')),
    en: desired(copy.en, 'en', await idsFor('en')),
  }

  const existing = await payload.find({
    collection: 'pages',
    locale: 'cs',
    draft: true,
    where: { slug: { equals: SLUG } },
    limit: 1,
    depth: 0,
  })
  let id: number | undefined = existing.docs[0]?.id

  if (!id) {
    changes.push('create cs')
    if (!dryRun) {
      const doc = await payload.create({ collection: 'pages', locale: 'cs', data: want.cs })
      id = doc.id
    }
  }
  for (const locale of ['cs', 'en'] as const) {
    if (!id) {
      changes.push(`update ${locale} (planned)`)
      continue
    }
    const have = await payload.findByID({ collection: 'pages', id, locale, draft: true, depth: 0, fallbackLocale: false })
    if (covers(want[locale], have)) continue
    changes.push(`update ${locale}`)
    if (!dryRun) await payload.update({ collection: 'pages', id, locale, data: want[locale] })
  }
  return { changes: changes.length ? changes : [] }
}
