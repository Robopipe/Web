import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

/** Files that decide the catalogue text and layout. Admin data comes from the site. */
const SOURCES = (locale: string) => [
  `catalogue/content/${locale}.json`,
  'catalogue/template.ts',
  'catalogue/print.css',
  'catalogue/prices.ts',
  'catalogue/sources.ts',
  // The contact labels of page 3 (issue #77).
  `src/i18n/messages/${locale}.json`,
]

/**
 * SHA-256 of the catalogue source files for one language (issue #69, S1). The build writes it
 * next to the PDF. The e2e test `catalogueFresh` compares it with the files of the checkout and
 * the served PDF with the built one, so an old catalogue on the site makes a test fail.
 */
export const catalogueSourceHash = (locale: string, root = process.cwd()): string => {
  const hash = createHash('sha256')
  for (const file of SOURCES(locale)) {
    hash.update(file)
    hash.update(fs.readFileSync(path.join(root, file)))
  }
  return hash.digest('hex')
}

export const distFiles = (locale: string, root = process.cwd()) => {
  const dir = path.join(root, 'catalogue/dist')
  return {
    pdf: path.join(dir, `robopipe-catalogue-${locale}.pdf`),
    source: path.join(dir, `robopipe-catalogue-${locale}.source-sha256`),
  }
}
