import { lexicalPlainText } from '../src/lib/readingTime'
import { pricingTiersFrom, type PricingTier } from '../src/lib/variantComparison'
import type { Faq, Media, Page, PlanComparisonBlock } from '../src/payload-types'

/**
 * Pure readers of the website data for the catalogue (issue #77). Every text and number in the
 * PDF comes from one of these blocks of the live site, so the catalogue says what the site says.
 */

type LayoutBlock = NonNullable<Page['layout']>[number]
type Layout = LayoutBlock[] | null | undefined

const blocksOf = <T extends LayoutBlock['blockType']>(layout: Layout, type: T) =>
  (layout ?? []).filter(
    (item): item is Extract<LayoutBlock, { blockType: T }> => item.blockType === type,
  )

const mediaOf = (value: unknown): Media | null =>
  typeof value === 'object' && value !== null ? (value as Media) : null

export type Stat = { value: string; label: string }

/** Home page hero and the stats of its process steps: the cover of the catalogue. */
export const coverFrom = (home: Layout) => {
  const hero = blocksOf(home, 'hero')[0]
  if (!hero) throw new Error('The home page has no hero.')
  const stats: Stat[] = (blocksOf(home, 'processSteps')[0]?.stats ?? []).map((stat) => ({
    value: stat.value,
    label: stat.label,
  }))
  return { eyebrow: hero.eyebrow ?? '', heading: hero.heading, text: hero.text ?? '', stats }
}

export type ComparisonGroup = { label: string; rows: { label: string; values: string[] }[] }
export type TierComparison = { columns: string[]; groups: ComparisonGroup[] }

/** The tier comparison of the pricing page (not the variant comparison). */
export const tierComparisonFrom = (pricing: Layout): TierComparison => {
  const block = blocksOf(pricing, 'planComparison').find(
    (item: PlanComparisonBlock) => item.isVariantComparison !== true,
  )
  if (!block) throw new Error('The pricing page has no tier comparison.')
  const columns = (block.columns ?? []).map((column) => column.name)
  return {
    columns,
    groups: (block.groups ?? []).map((group) => ({
      label: group.label,
      rows: (group.rows ?? []).map((row) => ({
        label: row.label,
        values: columns.map((_, i) => row.values?.[i]?.value?.trim() ?? ''),
      })),
    })),
  }
}

export type PricingData = {
  heading: string
  tiers: PricingTier[]
  comparison: TierComparison
  /** Footnote of the tier cards: what all paid tiers include, prices without VAT. */
  footnote: string
  /** Questions of the pricing page about Robopipe Vision (populated, depth >= 1). */
  faqs: { question: string; answer: string }[]
}

/** Everything page 2 shows: the pricing page hero, tiers, comparison and Vision questions. */
export const pricingFrom = (pricing: Layout): PricingData => {
  const tiers = pricingTiersFrom(pricing)
  if (!tiers.length) throw new Error('The pricing page has no tiers.')
  const comparison = tierComparisonFrom(pricing)
  const names = tiers.map((tier) => tier.name).join(', ')
  if (comparison.columns.join(', ') !== names) {
    throw new Error(`The comparison columns (${comparison.columns}) are not the tiers (${names}).`)
  }
  const faqs = blocksOf(pricing, 'faqAccordion')
    .flatMap((block) => block.faqs ?? [])
    .map((faq) => mediaOf(faq) as Faq | null)
    .filter((faq): faq is Faq => Boolean(faq?.question?.includes('Robopipe Vision')))
    .map((faq) => ({ question: faq.question, answer: lexicalPlainText(faq.answer).trim() }))
  return {
    heading: blocksOf(pricing, 'hero')[0]?.heading ?? '',
    tiers,
    comparison,
    footnote: blocksOf(pricing, 'pricingTable')[0]?.footnote ?? '',
    faqs,
  }
}

export type CardItem = { title: string; text: string; image?: string | null }
export type CardSection = { heading: string; text: string; items: CardItem[] }

/** The custom industry cards of the home page (title, short text, illustration URL). */
export const industriesFrom = (home: Layout): CardSection => {
  const block = blocksOf(home, 'industryCards').find((item) => item.source !== 'solutions')
  if (!block) throw new Error('The home page has no industry cards.')
  return {
    heading: block.heading ?? '',
    text: block.text ?? '',
    items: (block.cards ?? []).map((card) => ({
      title: card.title,
      text: card.text ?? '',
      image: mediaOf(card.image)?.url ?? null,
    })),
  }
}

/** Heading and text of the home block with the solution pages ("by task"). */
export const tasksHeadingFrom = (home: Layout) => {
  const block = blocksOf(home, 'industryCards').find((item) => item.source === 'solutions')
  if (!block) throw new Error('The home page has no solution cards.')
  return { heading: block.heading ?? '', text: block.text ?? '' }
}

/** The solution pages as the home page cards show them: title and SEO description. */
export const taskItemsFrom = (pages: Pick<Page, 'id' | 'title' | 'seo'>[], ids: number[]) =>
  ids.flatMap((id): CardItem[] => {
    const page = pages.find((one) => one.id === id)
    return page ? [{ title: page.title, text: page.seo?.description ?? '' }] : []
  })

/** The first logo cloud of the home page: the operations where Robopipe runs. */
export const customersFrom = (home: Layout) => {
  const block = blocksOf(home, 'logoCloud').find((item) => (item.logos ?? []).length > 0)
  return {
    heading: block?.heading ?? '',
    names: (block?.logos ?? []).map((logo) => logo.name).filter(Boolean),
  }
}

/** Contact page hero: heading and the promise to answer. */
export const contactHeroFrom = (contact: Layout) => {
  const hero = blocksOf(contact, 'hero')[0]
  return { heading: hero?.heading ?? '', text: hero?.text ?? '' }
}
