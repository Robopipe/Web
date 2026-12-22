import { hrefFor, type LinkData } from '@/components/CMSLink'
import type { Locale } from '@/i18n/routing'
import cs from '@/i18n/messages/cs.json'
import en from '@/i18n/messages/en.json'
import type {
  CaseStudy,
  Faq,
  Media,
  Page,
  Post,
  PricingTableBlock,
  SiteSetting,
} from '@/payload-types'

import { COMPANY_FACTS } from '../companyFacts'

import { absoluteUrl, pathFor } from '../paths'
import { absoluteHref, lexicalToMarkdown, markdownTable } from './lexical'

/**
 * Markdown version of pages, posts and case studies (issue #73). It reads the
 * same Payload documents as the HTML pages and gives only the content: no
 * header, footer, forms or scripts. Data that a block loads on its own (posts,
 * case studies, pricing, solution pages, memberships) comes from `MarkdownData`,
 * so these functions stay pure and testable.
 */

export type ListItem = { title: string; path: string; text?: string | null }

export type MarkdownData = {
  locale: Locale
  posts: (limit: number) => Promise<ListItem[]>
  caseStudies: (limit: number) => Promise<ListItem[]>
  solutionPages: () => Promise<ListItem[]>
  pricingTiers: () => Promise<PricingTableBlock['tiers'] | null>
  memberships: () => Promise<{ name: string; url?: string | null }[]>
  /** site-settings for the contact details next to the contact form. */
  settings: () => Promise<Pick<SiteSetting, 'contactEmail' | 'contact' | 'company'>>
}

const MESSAGES = { cs, en } as const

export const labels = (locale: Locale) => MESSAGES[locale].markdown

type Block = NonNullable<Page['layout']>[number]

const paragraphs = (...parts: (string | null | undefined | false)[]): string =>
  parts
    .filter((part): part is string => !!part && !!part.trim())
    .map((part) => part.trim())
    .join('\n\n')

const heading = (level: number, text: string | null | undefined) =>
  text?.trim() ? `${'#'.repeat(level)} ${text.trim()}` : null

const link = (label: string | null | undefined, href: string | null) =>
  label && href ? `[${label}](${href})` : (label ?? null)

const cmsHref = (data: LinkData | null | undefined, locale: Locale) =>
  absoluteHref(hrefFor(data, locale))

const linkLine = (links: { link: LinkData }[] | null | undefined, locale: Locale) => {
  const items = (links ?? [])
    .map(({ link: data }) => link(data.label, cmsHref(data, locale)))
    .filter(Boolean)
  return items.length ? items.join(' · ') : null
}

const bullets = (items: (string | null | undefined)[]) => {
  const lines = items.filter((item): item is string => !!item?.trim()).map((item) => `- ${item}`)
  return lines.length ? lines.join('\n') : null
}

const statLines = (stats: { value: string; label: string }[] | null | undefined) =>
  bullets((stats ?? []).map((stat) => `**${stat.value}** ${stat.label}`))

const listItems = (items: ListItem[]) =>
  bullets(
    items.map((item) => {
      const title = `[${item.title}](${absoluteUrl(item.path)})`
      return item.text ? `${title}: ${item.text}` : title
    }),
  )

const mediaImage = (media: number | Media | null | undefined, caption?: string | null) => {
  if (!media || typeof media === 'number' || !media.url) return null
  const alt = caption || media.alt || ''
  const url = absoluteHref(media.url)
  return media.mimeType?.startsWith('image/') ? `![${alt}](${url})` : `[${alt || url}](${url})`
}

const faqList = (faqs: (number | Faq)[] | null | undefined, level: number, locale: Locale) =>
  paragraphs(
    ...(faqs ?? [])
      .filter((faq): faq is Faq => typeof faq === 'object' && faq !== null)
      .map((faq) =>
        paragraphs(heading(level, faq.question), lexicalToMarkdown(faq.answer, locale)),
      ),
  )

/** Pricing tiers: one summary table, then each tier with its features. */
export const pricingMarkdown = (
  tiers: NonNullable<PricingTableBlock['tiers']>,
  level: number,
  locale: Locale,
): string => {
  const l = labels(locale)
  const price = (tier: (typeof tiers)[number]) =>
    [tier.price, tier.period].filter(Boolean).join(' ').replace(/\|/g, '\\|')
  const cell = (text: string | null | undefined) => (text ?? '').replace(/\|/g, '\\|')
  const summary = markdownTable(
    [l.plan, l.price, l.note],
    tiers.map((tier) => [cell(tier.name), price(tier), cell(tier.subNote)]),
  )
  const details = tiers.map((tier) =>
    paragraphs(
      heading(level, tier.name),
      tier.tagline,
      `**${l.price}:** ${[tier.price, tier.period].filter(Boolean).join(' ')}`,
      tier.subNote,
      tier.featuresLeadIn,
      bullets((tier.features ?? []).map((feature) => feature.text)),
      link(tier.cta?.label, cmsHref(tier.cta, locale)),
    ),
  )
  return paragraphs(summary, ...details)
}

const oneLine = (text: string | null | undefined) =>
  (text ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join(', ')

/** The contact details that the contact form shows in its sidebar. */
export const contactDetails = (
  settings: Pick<SiteSetting, 'contactEmail' | 'contact' | 'company'>,
  locale: Locale,
): string | null => {
  const t = MESSAGES[locale].contact
  const { contact, company, contactEmail } = settings
  const office = oneLine(contact?.address)
  const billing = company?.companyId
    ? [
        company.legalName,
        oneLine(COMPANY_FACTS.billingAddress),
        `${t.companyIdLabel} ${company.companyId}`,
      ]
        .filter(Boolean)
        .join(', ')
    : null
  const phone = contact?.phone
    ? [contact.phone, contact.phoneHours && `(${contact.phoneHours})`].filter(Boolean).join(' ')
    : null
  const booking = contact?.bookingUrl
    ? [link(t.bookingCta, contact.bookingUrl), contact.bookingPerson].filter(Boolean).join(', ')
    : null
  return bullets([
    booking && `**${t.bookingLabel}:** ${booking}`,
    contactEmail && `**${t.salesLabel}:** [${contactEmail}](mailto:${contactEmail})`,
    phone && `**${t.phoneLabel}:** ${phone}`,
    office && `**${t.officeLabel}:** ${office}`,
    billing &&
      `**${t.billingLabel}:** ${billing}${company?.registration ? `. ${company.registration}` : ''}`,
  ])
}

/** One block of a page layout. Blocks without text give an empty string. */
export const blockMarkdown = async (
  block: Block,
  data: MarkdownData,
  isFirst = false,
): Promise<string> => {
  const { locale } = data
  switch (block.blockType) {
    case 'hero':
      return paragraphs(
        heading(isFirst ? 1 : 2, block.heading),
        block.text,
        linkLine(block.links, locale),
        bullets((block.trust?.items ?? []).map((item) => item.text)),
      )
    case 'featureGrid':
      return paragraphs(
        heading(2, block.heading),
        block.text,
        ...block.features.map((feature) =>
          paragraphs(
            heading(block.heading ? 3 : 2, feature.title),
            feature.text,
            link(feature.link?.label, cmsHref(feature.link, locale)),
          ),
        ),
      )
    case 'content':
      return lexicalToMarkdown(block.content, locale)
    case 'mediaBlock':
      return paragraphs(mediaImage(block.media, block.caption), block.caption)
    case 'videoEmbed': {
      const video = block.video
      if (typeof video !== 'object' || !video) return ''
      return paragraphs(`[${video.title}](${video.url})`, video.description)
    }
    case 'stats':
      return paragraphs(heading(2, block.heading), statLines(block.items))
    case 'logoCloud': {
      const logos = block.source === 'memberships' ? await data.memberships() : (block.logos ?? [])
      if (!logos.length) return ''
      return paragraphs(
        heading(2, block.heading),
        bullets(logos.map((logo) => link(logo.name, absoluteHref(logo.url ?? null)))),
      )
    }
    case 'testimonialBar':
      return paragraphs(
        heading(2, block.heading),
        ...block.testimonials
          .filter((t) => typeof t === 'object' && t !== null)
          .map((t) => {
            if (typeof t !== 'object') return ''
            const who = [t.personName, t.personRole, t.company].filter(Boolean).join(', ')
            return `> ${t.quote.trim().replace(/\n+/g, '\n> ')}\n>\n> ${who}`
          }),
        link(block.link?.link?.label, cmsHref(block.link?.link, locale)),
      )
    case 'industryCards': {
      const cards: ListItem[] =
        block.source === 'solutions'
          ? await data.solutionPages()
          : (block.cards ?? []).map((card) => ({
              title: card.title,
              text: card.text,
              path: hrefFor(card.link, locale) ?? '',
            }))
      if (!cards.length) return ''
      return paragraphs(
        heading(2, block.heading),
        block.text,
        bullets(
          cards.map((card) => {
            const href = absoluteHref(card.path || null)
            const title = href ? `[${card.title}](${href})` : card.title
            return card.text ? `${title}: ${card.text}` : title
          }),
        ),
      )
    }
    case 'industrySection':
      return paragraphs(
        heading(2, block.heading),
        block.text,
        bullets((block.bullets ?? []).map((item) => item.text)),
        statLines(block.stats),
      )
    case 'processSteps':
      return paragraphs(
        heading(2, block.heading),
        block.text,
        block.steps
          .map(
            (step, i) =>
              `${i + 1}. **${step.title.trim()}**${step.text ? `: ${step.text.trim()}` : ''}`,
          )
          .join('\n'),
        statLines(block.stats),
        link(block.cta?.link?.label, cmsHref(block.cta?.link, locale)),
      )
    case 'pricingTable': {
      const tiers = block.source === 'pricingPage' ? await data.pricingTiers() : block.tiers
      if (!tiers?.length) return ''
      return paragraphs(
        heading(2, block.heading),
        block.text,
        pricingMarkdown(tiers, block.heading ? 3 : 2, locale),
        block.footnote,
      )
    }
    case 'planComparison': {
      const header = ['', ...block.columns.map((column) => column.name)]
      return paragraphs(
        heading(2, block.heading),
        ...block.groups.map((group) =>
          paragraphs(
            heading(block.heading ? 3 : 2, group.label),
            markdownTable(
              header,
              group.rows.map((row) => [
                row.label,
                ...row.values.map((value) => (value.value ?? '').replace(/\|/g, '\\|')),
              ]),
            ),
            // Notes under the labels, e.g. the use of the Robopipe Vision add-on (issue #86).
            ...group.rows.map((row) => row.note && `${row.label}: ${row.note}`),
          ),
        ),
      )
    }
    case 'faqAccordion':
      return paragraphs(
        heading(2, block.heading),
        faqList(block.faqs, block.heading ? 3 : 2, locale),
      )
    case 'splitSection': {
      const posts = await data.posts(block.blog?.limit ?? 2)
      return paragraphs(
        posts.length ? heading(2, block.blog?.heading) : null,
        listItems(posts),
        heading(2, block.faq?.heading),
        faqList(block.faq?.faqs, block.faq?.heading ? 3 : 2, locale),
      )
    }
    case 'caseStudyGrid': {
      const chosen = (block.caseStudies ?? []).filter(
        (item): item is CaseStudy => typeof item === 'object' && !!item?.slug,
      )
      const items = chosen.length
        ? chosen.map((item) => ({
            title: item.title,
            path: pathFor('case-studies', item.slug as string, locale),
            text: item.excerpt,
          }))
        : await data.caseStudies(block.limit ?? 3)
      if (!items.length) return ''
      return paragraphs(heading(2, block.heading), listItems(items))
    }
    case 'blogTeaser': {
      const posts = await data.posts(block.limit ?? 3)
      if (!posts.length) return ''
      return paragraphs(heading(2, block.heading), listItems(posts))
    }
    case 'ctaBanner':
      return paragraphs(heading(2, block.heading), block.text, linkLine(block.links, locale))
    case 'textMedia': {
      const items = block.items ?? []
      return paragraphs(
        heading(2, block.heading),
        lexicalToMarkdown(block.content, locale),
        linkLine(block.links, locale),
        mediaImage(block.media),
        block.itemsStyle === 'steps'
          ? items
              .map(
                (item, i) =>
                  `${i + 1}. **${item.title.trim()}**${item.text ? `: ${item.text.trim()}` : ''}`,
              )
              .join('\n')
          : bullets(
              items.map((item) =>
                item.text ? `**${item.title.trim()}**: ${item.text.trim()}` : item.title,
              ),
            ),
      )
    }
    case 'catalogueForm':
      return paragraphs(heading(2, block.heading), block.text)
    case 'contactForm':
      return paragraphs(
        heading(2, block.heading),
        block.microcopy,
        block.showSidebar === false ? null : contactDetails(await data.settings(), locale),
      )
    default:
      return ''
  }
}

/** Ends every markdown document with one newline. */
const doc = (...parts: (string | null | undefined | false)[]) => `${paragraphs(...parts)}\n`

/** A CMS page. The first hero gives the h1, otherwise the page title does. */
export const pageMarkdown = async (page: Page, data: MarkdownData): Promise<string> => {
  const layout = page.layout ?? []
  const heroFirst = layout[0]?.blockType === 'hero'
  const parts = await Promise.all(layout.map((block, i) => blockMarkdown(block, data, i === 0)))
  return doc(heroFirst ? null : heading(1, page.title), ...parts)
}

export const postMarkdown = (post: Post, locale: Locale): string => {
  const authors = (post.authors ?? [])
    .filter((author) => typeof author === 'object' && author !== null)
    .map((author) => (typeof author === 'object' ? author.name : ''))
    .filter(Boolean)
  const date = post.publishedAt ? post.publishedAt.slice(0, 10) : null
  const byline = [authors.join(', '), date].filter(Boolean).join(', ')
  return doc(
    heading(1, post.title),
    byline ? `_${byline}_` : null,
    post.excerpt,
    lexicalToMarkdown(post.content, locale, {
      path: post.slug ? pathFor('posts', post.slug, locale) : null,
    }),
  )
}

const CASE_STUDY_SECTIONS = ['problem', 'solution', 'process', 'result', 'technique'] as const

export const caseStudyMarkdown = (caseStudy: CaseStudy, locale: Locale): string => {
  const t = MESSAGES[locale].caseStudies
  const faqs = faqList(caseStudy.faqs, 3, locale)
  return doc(
    heading(1, caseStudy.title),
    caseStudy.excerpt,
    statLines(caseStudy.metrics),
    ...CASE_STUDY_SECTIONS.map((key) =>
      caseStudy[key]
        ? paragraphs(heading(2, t[key]), lexicalToMarkdown(caseStudy[key], locale))
        : null,
    ),
    faqs ? paragraphs(heading(2, t.faq), faqs) : null,
  )
}

/** /blog: every post of the locale, newest first. */
export const blogIndexMarkdown = (posts: ListItem[], locale: Locale): string => {
  const t = MESSAGES[locale].blog
  return doc(heading(1, t.headline), t.description, listItems(posts))
}

/** /case-studies: every case study, then the solution pages. */
export const caseStudiesIndexMarkdown = (
  caseStudies: ListItem[],
  solutions: ListItem[],
  locale: Locale,
): string => {
  const t = MESSAGES[locale].caseStudies
  return doc(
    heading(1, t.headline),
    t.description,
    listItems(caseStudies),
    solutions.length ? paragraphs(heading(2, t.byTask), listItems(solutions)) : null,
  )
}
