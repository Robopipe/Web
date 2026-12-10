import type { PricingTier, VariantComparison } from '../src/lib/variantComparison'

/** Texts of one catalogue language: `catalogue/content/{cs,en}.json`. */
export type CatalogueContent = {
  title: string
  subtitle: string
  footer: string
  intro: {
    heading: string
    lead: string
    paragraphs: string[]
    contentsHeading: string
    contents: string[]
  }
  variants: {
    heading: string
    lead: string
    cards: { title: string; sentence: string; points: string[] }[]
  }
  choice: {
    heading: string
    lead: string
    ruleHeading: string
    situationsHeading: string
    situationLabel: string
    variantLabel: string
    /** `variant` is the column index of the comparison. */
    situations: { situation: string; variant: number }[]
  }
  /** `explanations[i]` explains row `i` of the comparison. */
  parameters: { heading: string; lead: string; explanations: string[] }
  pricing: {
    heading: string
    lead: string
    tierLabel: string
    priceLabel: string
    photoLabel: string
    examplesHeading: string
    footnote: string
  }
  examples: { title: string; lines: string[]; total: string }[]
  /** Prices the examples were written with. The build stops when the admin prices differ. */
  pricesAtWriting: {
    locale: 'cs' | 'en'
    tiers: Record<string, { price: string; visionPrice: string }>
  }
  contact: {
    heading: string
    referencesHeading: string
    contactHeading: string
    lead: string
    /** Contact person. Empty = only the email and phone from the site settings. */
    person: string
    cta: string
  }
}

export type CatalogueReference = { customer: string; title: string; excerpt?: string | null }

export type CatalogueData = {
  locale: 'cs' | 'en'
  content: CatalogueContent
  /** The variant facts (seed copy `comparison`, the pricing page has no such block). */
  facts: VariantComparison
  /** Tiers of the pricing page (admin). */
  tiers: PricingTier[]
  /** Robopipe Vision price per tier name: the row of the tier comparison (admin). */
  visionPrices: Record<string, string>
  references: CatalogueReference[]
  contact: { email?: string | null; phone?: string | null }
  /** `--color-*` values of the website theme, without the prefix. */
  tokens: Record<string, string>
  logoSvg: string
  css: string
}

/** Pages of the catalogue. The build checks the count against this limit. */
export const MAX_PAGES = 6

export const escapeHtml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

const e = escapeHtml

const SITE_ADDRESS = /\brobopipe\.io(\/[A-Za-z0-9\-/]*)?/g

/**
 * Escapes the text and makes each robopipe.io address a link (issue #69, D3). The visible
 * text stays the same. A full stop after the address stays outside the link.
 */
export const linkSite = (text: string): string =>
  e(text).replace(SITE_ADDRESS, (match) => `<a href="https://${match}">${match}</a>`)

const mailLink = (email: string) => `<a href="mailto:${e(email)}">${e(email)}</a>`

const phoneLink = (phone: string) =>
  `<a href="tel:${e(phone.replace(/[^+\d]/g, ''))}">${e(phone)}</a>`

const list = (items: string[], className = 'points') =>
  `<ul class="${className}">${items.map((item) => `<li>${e(item)}</li>`).join('')}</ul>`

const page = (n: number, data: CatalogueData, body: string, className = '') =>
  `<section class="page ${className}" data-page="${n}">
  ${body}
  <footer class="page-footer"><span>${e(data.content.title)}</span><span>${linkSite(data.content.footer)}</span><span>${n}</span></footer>
</section>`

const factsTable = (facts: VariantComparison) => `<table class="facts">
  <thead><tr><th></th>${facts.columns.map((column) => `<th>${e(column)}</th>`).join('')}</tr></thead>
  <tbody>${facts.rows
    .map(
      (row) =>
        `<tr><th scope="row">${e(row.label)}</th>${row.values.map((value) => `<td>${e(value)}</td>`).join('')}</tr>`,
    )
    .join('')}</tbody>
</table>`

/**
 * The whole catalogue as one HTML document. Each `section.page` is one A4 page. Pure: the
 * build script reads the admin data and the files, this function only renders.
 */
export const renderCatalogue = (data: CatalogueData): string => {
  const { content: c, facts, tiers, tokens } = data
  const vars = Object.entries(tokens)
    .map(([name, value]) => `--color-${name}: ${value};`)
    .join(' ')

  const cover = page(
    1,
    data,
    `<div class="cover-top">${data.logoSvg}</div>
  <div class="cover-body">
    <p class="eyebrow">${e(c.subtitle)}</p>
    <h1>${e(c.title)}</h1>
    <h2>${e(c.intro.heading)}</h2>
    <p class="lead">${e(c.intro.lead)}</p>
    ${c.intro.paragraphs.map((text) => `<p>${e(text)}</p>`).join('')}
  </div>
  <div class="cover-contents">
    <p class="label">${e(c.intro.contentsHeading)}</p>
    <ol>${c.intro.contents.map((item) => `<li>${e(item)}</li>`).join('')}</ol>
  </div>`,
    'cover',
  )

  const variants = page(
    2,
    data,
    `<h2>${e(c.variants.heading)}</h2>
  <p class="lead">${e(c.variants.lead)}</p>
  <div class="cards">${c.variants.cards
    .map(
      (card, i) => `<article class="card${i === 1 ? ' card-dark' : ''}">
      <h3>${e(card.title)}</h3>
      <p class="sentence">${e(card.sentence)}</p>
      ${list(card.points)}
    </article>`,
    )
    .join('')}</div>
  ${factsTable(facts)}`,
  )

  const choice = page(
    3,
    data,
    `<h2>${e(c.choice.heading)}</h2>
  <p class="lead">${e(c.choice.lead)}</p>
  <div class="rule"><p class="label">${e(c.choice.ruleHeading)}</p>${list(facts.rule, 'rule-lines')}</div>
  <h3>${e(c.choice.situationsHeading)}</h3>
  <table class="situations">
    <thead><tr><th>${e(c.choice.situationLabel)}</th><th>${e(c.choice.variantLabel)}</th></tr></thead>
    <tbody>${c.choice.situations
      .map(
        (row) =>
          `<tr><td>${e(row.situation)}</td><td class="variant-${row.variant}">${e(facts.columns[row.variant] ?? '')}</td></tr>`,
      )
      .join('')}</tbody>
  </table>`,
  )

  const parameters = page(
    4,
    data,
    `<h2>${e(c.parameters.heading)}</h2>
  <p class="lead">${e(c.parameters.lead)}</p>
  <div class="params">${facts.rows
    .map(
      (row, i) => `<article class="param">
      <p class="param-label">${e(row.label)}</p>
      <dl>${facts.columns
        .map((column, ci) => `<div><dt>${e(column)}</dt><dd>${e(row.values[ci] ?? '')}</dd></div>`)
        .join('')}</dl>
      ${c.parameters.explanations[i] ? `<p>${e(c.parameters.explanations[i])}</p>` : ''}
    </article>`,
    )
    .join('')}</div>`,
  )

  const pricing = page(
    5,
    data,
    `<h2>${e(c.pricing.heading)}</h2>
  <p class="lead">${e(c.pricing.lead)}</p>
  <table class="tiers">
    <thead><tr><th>${e(c.pricing.tierLabel)}</th><th>${e(c.pricing.priceLabel)}</th><th>${e(c.pricing.photoLabel)}</th></tr></thead>
    <tbody>${tiers
      .map(
        (tier) => `<tr><th scope="row">${e(tier.name)}</th>
        <td class="price">${e(tier.price)}${tier.period ? ` <span>${e(tier.period)}</span>` : ''}</td>
        <td>${e(data.visionPrices[tier.name] ?? '')}</td></tr>`,
      )
      .join('')}</tbody>
  </table>
  <h3>${e(c.pricing.examplesHeading)}</h3>
  <div class="examples">${c.examples
    .map(
      (example) => `<article class="example">
      <p class="example-title">${e(example.title)}</p>
      ${list(example.lines, 'example-lines')}
      <p class="example-total">${e(example.total)}</p>
    </article>`,
    )
    .join('')}</div>
  <p class="note">${linkSite(c.pricing.footnote)}</p>`,
  )

  const contact = page(
    6,
    data,
    `<h2>${e(c.contact.heading)}</h2>
  <h3>${e(c.contact.referencesHeading)}</h3>
  <div class="references">${data.references
    .map(
      (ref) => `<article class="reference">
      <p class="reference-customer">${e(ref.customer)}</p>
      <p class="reference-title">${e(ref.title)}</p>
      ${ref.excerpt ? `<p>${e(ref.excerpt)}</p>` : ''}
    </article>`,
    )
    .join('')}</div>
  <div class="contact">
    <h3>${e(c.contact.contactHeading)}</h3>
    <p>${e(c.contact.lead)}</p>
    ${c.contact.person ? `<p class="person">${e(c.contact.person)}</p>` : ''}
    <p>${[
      data.contact.email && mailLink(data.contact.email),
      data.contact.phone && phoneLink(data.contact.phone),
    ]
      .filter(Boolean)
      .join(' · ')}</p>
    <p class="cta">${linkSite(c.contact.cta)}</p>
  </div>`,
    'last',
  )

  return `<!doctype html>
<html lang="${data.locale}">
<head>
<meta charset="utf-8">
<title>${e(c.title)} · Robopipe</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@600;700&family=Inter:wght@500;600&family=Space+Grotesk:wght@400;500;600&display=block" rel="stylesheet">
<style>:root { ${vars} }
${data.css}</style>
</head>
<body>
${[cover, variants, choice, parameters, pricing, contact].join('\n')}
</body>
</html>`
}
