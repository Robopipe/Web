import type { CardSection, PricingData, Stat } from './sources'

/** Texts of one catalogue language that the website has no block for: `content/{cs,en}.json`. */
export type CatalogueContent = {
  title: string
  footer: string
  /** File name of the cover photo in the Payload media (a photo the website shows). */
  coverImage: string
  pricing: {
    footnote: string
    /**
     * Key row on top of the tier table (Filip 14. 12.): inspection in the unit at the line is
     * unlimited and included. Texts from the pricing page, one value for each tier.
     */
    inspection: { label: string; values: string[] }
    /** Own group for the Robopipe Vision row: only Vision has a fee per inspection. */
    vision: { group: string; note: string }
  }
  contact: {
    /** Contact person and role, from the contact sidebar and the about page. */
    person: string
    role: string
    cta: string
  }
}

/** Labels of the contact sidebar of the website (`src/i18n/messages`, namespace `contact`). */
export type ContactLabels = {
  salesLabel: string
  phoneLabel: string
  officeLabel: string
  bookingLabel: string
  companyIdLabel: string
}

export type CatalogueData = {
  locale: 'cs' | 'en'
  content: CatalogueContent
  cover: { eyebrow: string; heading: string; text: string; stats: Stat[]; image: string }
  pricing: PricingData
  tasks: CardSection
  industries: CardSection
  customers: { heading: string; names: string[] }
  contact: {
    heading: string
    text: string
    email?: string | null
    phone?: string | null
    phoneHours?: string | null
    bookingUrl?: string | null
    address?: string | null
    legalName?: string | null
    companyId?: string | null
    labels: ContactLabels
  }
  /** `--color-*` values of the website theme, without the prefix. */
  tokens: Record<string, string>
  logoSvg: string
  css: string
}

/** Pages of the catalogue (Filip 13. 12.: exactly three). The build checks the count. */
export const PAGE_COUNT = 3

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

/** A check mark of the comparison is a symbol, an empty cell a dash for "not included". */
const cell = (value: string) => {
  if (value === '✓') return '<td class="yes">✓</td>'
  if (!value || value === '—') return '<td class="no">–</td>'
  return `<td>${e(value)}</td>`
}

/** The office address without the company name line and the country: street, city. */
const officeLines = (address: string, legalName?: string | null) =>
  address
    .split('\n')
    .map((line) => line.trim())
    .filter((line, i, lines) => line && line !== legalName && i < lines.length - 1)
    .join(', ')

const page = (n: number, data: CatalogueData, body: string, className = '') =>
  `<section class="page ${className}" data-page="${n}">
  ${body}
  <footer class="page-footer"><span>${e(data.content.title)}</span><span>${linkSite(data.content.footer)}</span><span>${n} / ${PAGE_COUNT}</span></footer>
</section>`

const coverPage = (data: CatalogueData) => {
  const { cover, content } = data
  return page(
    1,
    data,
    `<div class="cover-photo" style="background-image: url('${cover.image}')"></div>
  <div class="cover-top">${data.logoSvg}<span class="cover-title">${e(content.title)}</span></div>
  <div class="cover-body">
    <p class="eyebrow">${e(cover.eyebrow)}</p>
    <h1>${e(cover.heading)}</h1>
    <p class="lead">${e(cover.text)}</p>
    <dl class="stats">${cover.stats
      .map((stat) => `<div><dt>${e(stat.value)}</dt><dd>${e(stat.label)}</dd></div>`)
      .join('')}</dl>
  </div>`,
    'cover',
  )
}

type TableRow = { label: string; values: string[]; note?: string; className?: string }
type TableGroup = { label: string; rows: TableRow[]; className?: string }

const VISION_ROW = 'Robopipe Vision'

/** Czech typography: a one-letter preposition stays on the line of the next word ("v ceně"). */
const keepPreposition = (text: string) => text.replace(/(^|\s)([kosuvzaiKOSUVZAI]) /g, '$1$2\u00a0')

/**
 * Groups of the tier table (Filip 14. 12.). The first group starts with the key row "inspection
 * in the unit at the line: unlimited, included". The Robopipe Vision row leaves the main table:
 * it is a separate block under it (Filip 14. 12. 07:26), so the fee per inspection reads as a
 * Vision fee only. Stops when the pricing page has no Vision row or the key row has a wrong
 * number of values. Since issue #86 the pricing page shows the key row and the Vision add-on
 * group too: the catalogue drops the web key row and the emptied add-on group, so the PDF stays
 * the same.
 */
export const tableGroups = (
  groups: { label: string; rows: { label: string; values: string[] }[] }[],
  texts: CatalogueContent['pricing'],
  tierCount: number,
): { main: TableGroup[]; addon: TableGroup } => {
  const { inspection, vision } = texts
  if (inspection.values.length !== tierCount) {
    throw new Error(`The inspection row has ${inspection.values.length} values, not ${tierCount}.`)
  }
  const visionRow = groups.flatMap((group) => group.rows).find((row) => row.label === VISION_ROW)
  if (!visionRow) throw new Error('The tier comparison has no Robopipe Vision row.')
  const [first, ...others]: TableGroup[] = groups
    .map((group) => ({
      ...group,
      rows: group.rows.filter((row) => row !== visionRow && row.label !== inspection.label),
    }))
    .filter((group) => group.rows.length)
  return {
    main: [
      {
        ...first,
        rows: [{ ...inspection, values: inspection.values.map(keepPreposition) }, ...first.rows],
      },
      ...others,
    ],
    addon: { label: vision.group, rows: [{ ...visionRow, note: vision.note }] },
  }
}

const tableBody = (groups: TableGroup[], columns: number) =>
  groups
    .map(
      (group) =>
        `<tr class="group"><th colspan="${columns}" scope="rowgroup">${e(group.label)}</th></tr>${group.rows
          .map(
            (row) =>
              `<tr${row.className ? ` class="${row.className}"` : ''}><th scope="row">${e(row.label)}${row.note ? `<span class="row-note">${e(row.note)}</span>` : ''}</th>${row.values.map(cell).join('')}</tr>`,
          )
          .join('')}`,
    )
    .join('')

const pricingPage = (data: CatalogueData) => {
  const { pricing } = data
  const { tiers, comparison } = pricing
  const head = tiers
    .map(
      (tier) => `<th class="tier${tier.highlighted ? ' highlighted' : ''}">
      <span class="badge">${e(tier.badge ?? '')}</span>
      <span class="tier-name">${e(tier.name)}</span>
      <span class="tier-price">${e(tier.price)}</span>
      <span class="tier-period">${e(tier.period ?? '')}</span>
      <span class="tier-tagline">${e(tier.tagline ?? '')}</span>
    </th>`,
    )
    .join('')
  const highlighted = tiers.findIndex((tier) => tier.highlighted)
  const { main, addon } = tableGroups(comparison.groups, data.content.pricing, tiers.length)
  const columns = tiers.length + 1
  return page(
    2,
    data,
    `<h2>${e(pricing.heading)}</h2>
  <table class="tiers" data-highlight="${highlighted}">
    <thead><tr><th class="corner"></th>${head}</tr></thead>
    <tbody>${tableBody(main, columns)}</tbody>
  </table>
  <div class="addon-block">
    <table class="tiers addon" data-highlight="${highlighted}">
      <colgroup><col class="label-col" />${tiers.map(() => '<col />').join('')}</colgroup>
      <tbody>${tableBody([addon], columns)}</tbody>
    </table>
  </div>
  <p class="note">${e(pricing.footnote)} ${linkSite(data.content.pricing.footnote)}</p>
  <div class="faqs">${pricing.faqs
    .map(
      (faq) => `<article class="faq"><h3>${e(faq.question)}</h3><p>${e(faq.answer)}</p></article>`,
    )
    .join('')}</div>`,
  )
}

const cards = (section: CardSection, className: string) => `<section class="${className}">
  <h2>${e(section.heading)}</h2>
  <p class="lead">${e(section.text)}</p>
  <div class="grid">${section.items
    .map(
      (item) => `<article class="item">
      ${item.image ? `<img src="${e(item.image)}" alt="">` : ''}
      <h3>${e(item.title)}</h3>
      <p>${e(item.text)}</p>
    </article>`,
    )
    .join('')}</div>
</section>`

const tasksPage = (data: CatalogueData) => {
  const { contact, content } = data
  const l = contact.labels
  const lines = [
    contact.email && `<dt>${e(l.salesLabel)}</dt><dd>${mailLink(contact.email)}</dd>`,
    contact.phone &&
      `<dt>${e(l.phoneLabel)}</dt><dd>${phoneLink(contact.phone)}${contact.phoneHours ? `<span class="hours">${e(contact.phoneHours)}</span>` : ''}</dd>`,
    contact.bookingUrl &&
      `<dt>${e(l.bookingLabel)}</dt><dd><a href="${e(contact.bookingUrl)}">${e(contact.bookingUrl.replace(/^https?:\/\//, ''))}</a></dd>`,
    contact.address &&
      `<dt>${e(l.officeLabel)}</dt><dd>${e(officeLines(contact.address, contact.legalName))}</dd>`,
  ].filter(Boolean)
  const company = [
    contact.legalName && e(contact.legalName),
    contact.companyId && `${e(l.companyIdLabel)} ${e(contact.companyId)}`,
  ].filter(Boolean)
  return page(
    3,
    data,
    `${cards(data.tasks, 'tasks')}
  ${cards(data.industries, 'industries')}
  ${
    data.customers.names.length
      ? `<p class="customers"><span class="label">${e(data.customers.heading)}</span> ${data.customers.names.map(e).join(' · ')}</p>`
      : ''
  }
  <section class="contact">
    <div class="contact-text">
      <h2>${e(contact.heading)}</h2>
      <p>${e(contact.text)}</p>
      <p class="cta">${linkSite(content.contact.cta)}</p>
    </div>
    <div class="contact-person">
      <p class="person">${e(content.contact.person)}</p>
      <p class="role">${e(content.contact.role)}</p>
      <dl>${lines.join('')}</dl>
      ${company.length ? `<p class="company">${company.join(' · ')}</p>` : ''}
    </div>
  </section>`,
    'last',
  )
}

/**
 * The whole catalogue as one HTML document. Each `section.page` is one A4 page. Pure: the
 * build script reads the website data and the files, this function only renders.
 */
export const renderCatalogue = (data: CatalogueData): string => {
  const vars = Object.entries(data.tokens)
    .map(([name, value]) => `--color-${name}: ${value};`)
    .join(' ')
  return `<!doctype html>
<html lang="${data.locale}">
<head>
<meta charset="utf-8">
<title>${e(data.content.title)} · Robopipe</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@600;700&family=Inter:wght@500;600&family=Space+Grotesk:wght@400;500;600&display=block" rel="stylesheet">
<style>:root { ${vars} }
${data.css}</style>
</head>
<body>
${[coverPage(data), pricingPage(data), tasksPage(data)].join('\n')}
</body>
</html>`
}
