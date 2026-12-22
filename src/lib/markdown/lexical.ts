import cs from '@/i18n/messages/cs.json'
import en from '@/i18n/messages/en.json'
import type { Locale } from '@/i18n/routing'

import { absoluteUrl, pathFor, type PreviewCollection } from '../paths'

/**
 * Lexical rich text to markdown for the markdown version of pages (issue #73).
 * Covers the nodes the site uses: paragraphs, headings, lists, quotes, links,
 * tables, uploads, line breaks and horizontal rules. Unknown nodes give their text.
 * The scrap rate calculator block gives a short summary with its formulas.
 */
type LexicalNode = {
  type?: string
  text?: string
  format?: number | string
  tag?: string
  listType?: 'bullet' | 'number' | 'check'
  start?: number
  checked?: boolean
  children?: LexicalNode[]
  headerState?: number
  url?: string
  fields?: {
    linkType?: 'custom' | 'internal'
    url?: string
    doc?: { relationTo?: string; value?: unknown } | null
    alt?: string
  } | null
  value?: unknown
  [key: string]: unknown
}

export type LexicalState = { root?: LexicalNode } | null | undefined

const BOLD = 1
const ITALIC = 2
const STRIKETHROUGH = 4
const CODE = 16

/** Absolute URL for a site path, unchanged for http(s), mailto and tel links. */
export const absoluteHref = (href: string | null | undefined): string | null => {
  if (!href) return null
  if (href.startsWith('/')) return absoluteUrl(href)
  return href
}

const wrap = (text: string, marker: string): string => {
  const match = text.match(/^(\s*)([\s\S]*?)(\s*)$/)
  if (!match || !match[2]) return text
  return `${match[1]}${marker}${match[2]}${marker}${match[3]}`
}

const formatText = (node: LexicalNode): string => {
  let text = node.text ?? ''
  const format = typeof node.format === 'number' ? node.format : 0
  if (format & CODE) return wrap(text, '`')
  if (format & STRIKETHROUGH) text = wrap(text, '~~')
  if (format & ITALIC) text = wrap(text, '_')
  if (format & BOLD) text = wrap(text, '**')
  return text
}

const COLLECTIONS: PreviewCollection[] = ['pages', 'posts', 'case-studies']

const linkHref = (node: LexicalNode, locale: Locale): string | null => {
  const fields = node.fields ?? {}
  if (fields.linkType === 'internal') {
    const doc = fields.doc
    const value = doc?.value as { slug?: string | null } | number | undefined
    const collection = doc?.relationTo as PreviewCollection | undefined
    if (!value || typeof value !== 'object' || !value.slug) return null
    if (!collection || !COLLECTIONS.includes(collection)) return null
    return absoluteUrl(pathFor(collection, value.slug, locale))
  }
  return absoluteHref(fields.url ?? node.url)
}

/** `path` is the page of the rich text. Blocks that link to the web version use it. */
type Ctx = { locale: Locale; path?: string | null }

const MESSAGES = { cs, en } as const

const inline = (nodes: LexicalNode[] | undefined, ctx: Ctx): string =>
  (nodes ?? []).map((node) => inlineNode(node, ctx)).join('')

const inlineNode = (node: LexicalNode, ctx: Ctx): string => {
  switch (node.type) {
    case 'text':
      return formatText(node)
    case 'linebreak':
      return '  \n'
    case 'tab':
      return ' '
    case 'link':
    case 'autolink': {
      const label = inline(node.children, ctx)
      const href = linkHref(node, ctx.locale)
      return href ? `[${label}](${href})` : label
    }
    default:
      return inline(node.children, ctx)
  }
}

const cellText = (node: LexicalNode, ctx: Ctx): string =>
  (node.children ?? [])
    .map((child) => inline(child.children ?? [child], ctx))
    .join(' ')
    .replace(/\s*\n\s*/g, ' ')
    .replace(/\|/g, '\\|')
    .trim()

/** A Lexical table as a markdown table. The first row is the header row. */
const table = (node: LexicalNode, ctx: Ctx): string => {
  const rows = (node.children ?? []).map((row) =>
    (row.children ?? []).map((cell) => cellText(cell, ctx)),
  )
  if (!rows.length) return ''
  return markdownTable(rows[0], rows.slice(1))
}

/** A markdown table. Short rows get empty cells. */
export const markdownTable = (header: string[], rows: string[][]): string => {
  const width = Math.max(header.length, ...rows.map((row) => row.length))
  const pad = (row: string[]) => [...row, ...Array(width - row.length).fill('')]
  const line = (row: string[]) => `| ${pad(row).join(' | ')} |`
  return [line(header), line(Array(width).fill('---')), ...rows.map(line)].join('\n')
}

const list = (node: LexicalNode, ctx: Ctx, depth: number): string => {
  let number = node.start ?? 1
  return (node.children ?? [])
    .map((item) => {
      const nested = (item.children ?? []).filter((child) => child.type === 'list')
      const own = (item.children ?? []).filter((child) => child.type !== 'list')
      const indent = '  '.repeat(depth)
      const marker =
        node.listType === 'number'
          ? `${number++}.`
          : node.listType === 'check'
            ? `- [${item.checked ? 'x' : ' '}]`
            : '-'
      const text = inline(own, ctx).trim()
      const sub = nested.map((child) => list(child, ctx, depth + 1)).join('\n')
      // A list item that holds only a nested list has no line of its own.
      if (!text && sub) return sub
      return [`${indent}${marker} ${text}`, sub].filter(Boolean).join('\n')
    })
    .join('\n')
}

const upload = (node: LexicalNode): string => {
  const media = node.value as { url?: string | null; alt?: string | null; mimeType?: string | null }
  if (!media || typeof media !== 'object' || !media.url) return ''
  const alt = (node.fields?.alt as string | undefined) || media.alt || ''
  const url = absoluteHref(media.url) ?? ''
  return media.mimeType?.startsWith('image/') ? `![${alt}](${url})` : `[${alt || url}](${url})`
}

/**
 * The scrap rate calculator (issue #84) runs in the browser. The markdown version
 * lists its inputs and its formulas (src/lib/scrapRate.ts) with the labels of the
 * page language, and links to the web version (issue #93).
 */
const scrapRateCalculator = (ctx: Ctx): string => {
  const t = MESSAGES[ctx.locale].scrapCalculator
  const lower = (text: string) => text.charAt(0).toLocaleLowerCase(ctx.locale) + text.slice(1)
  const million = new Intl.NumberFormat(ctx.locale).format(1_000_000)
  const share = `${lower(t.scrap)} / ${lower(t.produced)}`
  const inputs = [
    `- ${t.produced}: ${lower(t.producedHint)}`,
    `- ${t.scrap}: ${lower(t.scrapHint)}`,
    `- ${t.costPerScrap}: ${lower(t.costPerScrapHint)}`,
    `- ${t.annualPieces}`,
  ]
  const results = [
    `- ${t.scrapRate} (%) = ${share} × 100`,
    `- ${t.ppm} = ${share} × ${million}, ${lower(t.ppmHint)}`,
    `- ${t.yield} (%) = 100 − ${lower(t.scrapRate)} (%), ${lower(t.yieldHint)}`,
    `- ${t.annualCost} = ${lower(t.annualPieces)} × ${share} × ${lower(t.costPerScrap)}`,
  ]
  const href = ctx.path ? absoluteUrl(ctx.path) : null
  return [
    `### ${t.title}`,
    `${t.inputs}:`,
    inputs.join('\n'),
    `${t.results}:`,
    results.join('\n'),
    href ? `${t.webVersion} [${href}](${href})` : t.webVersion.replace(/:$/, '.'),
  ].join('\n\n')
}

/** Lexical blocks (`BlocksFeature`). Blocks without a markdown form give nothing. */
const lexicalBlock = (node: LexicalNode, ctx: Ctx): string => {
  const fields = node.fields as { blockType?: string } | null | undefined
  return fields?.blockType === 'scrapRateCalculator' ? scrapRateCalculator(ctx) : ''
}

const block = (node: LexicalNode, ctx: Ctx): string => {
  switch (node.type) {
    case 'heading': {
      const level = Number(String(node.tag ?? 'h2').replace('h', '')) || 2
      return `${'#'.repeat(level)} ${inline(node.children, ctx).trim()}`
    }
    case 'paragraph':
      return inline(node.children, ctx).trim()
    case 'quote':
      return inline(node.children, ctx)
        .trim()
        .split('\n')
        .map((line) => `> ${line}`)
        .join('\n')
    case 'list':
      return list(node, ctx, 0)
    case 'horizontalrule':
      return '---'
    case 'table':
      return table(node, ctx)
    case 'upload':
      return upload(node)
    case 'block':
      return lexicalBlock(node, ctx)
    default:
      return node.children ? blocks(node.children, ctx) : inlineNode(node, ctx).trim()
  }
}

const blocks = (nodes: LexicalNode[], ctx: Ctx): string =>
  nodes
    .map((node) => block(node, ctx))
    .filter(Boolean)
    .join('\n\n')

export const lexicalToMarkdown = (
  state: LexicalState | unknown,
  locale: Locale,
  options: { path?: string | null } = {},
): string => {
  const root = (state as LexicalState)?.root
  if (!root?.children) return ''
  return blocks(root.children, { locale, path: options.path })
}
