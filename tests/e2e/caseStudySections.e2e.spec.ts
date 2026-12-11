import fs from 'node:fs'
import nodePath from 'node:path'

import { expect, test } from '@playwright/test'

/**
 * Issue #69, Filip 11. 12. 2026 16:16 (thread mDxvbwP9iW4, point 22): expanded case studies.
 * Every case study has five own sections (Výchozí stav, Řešení, Průběh, Výsledek, Technika) and
 * four shared ones (three cards and the related task pages) before the FAQ and the form.
 * The draft had marks for missing facts: none may reach the page. No AI or cloud provider names.
 * Content: pnpm seed:case-study-sections. It writes only Průběh and Technika: Výchozí stav,
 * Řešení and Výsledek keep the approved v2 texts (live since 9. 12.), never the draft.
 */

const FIELDS = ['problem', 'solution', 'process', 'result', 'technique']
const SEEDED = ['process', 'technique']

/** Whitespace-normalised paragraphs of the seed copy. */
const COPY = new Set(
  fs
    .readFileSync(
      nodePath.resolve(process.cwd(), 'seed-assets/copy/case-study-sections/copy.md'),
      'utf8',
    )
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, ' ').trim()),
)

type RichNode = { text?: string; type?: string; children?: RichNode[] }
/** Paragraph texts of a rich text field, as the page shows them. */
const richParagraphs = (value: { root?: RichNode } | null | undefined): string[] => {
  const text = (n: RichNode): string => (n.text ?? '') + (n.children ?? []).map(text).join('')
  return (value?.root?.children ?? []).map((n) => text(n).replace(/\s+/g, ' ').trim())
}

const STUDIES: [path: string, own: string[], shared: string[], related: string][] = [
  ...[
    'crocodille-kvalita-na-lince',
    'wolfberry-pocitani-kapsli',
    'ai-tagovani-produktu',
    'mg-servis-kontrola-baleni',
  ].map(
    (slug) =>
      [
        `/cs/case-studies/${slug}`,
        ['Výchozí stav', 'Řešení', 'Průběh', 'Výsledek', 'Technika'],
        ['Jak probíhá spolupráce', 'Co je na lince', 'Data a snímky'],
        'Podobné úlohy',
      ] as [string, string[], string[], string],
  ),
  ...[
    'crocodille-line-quality',
    'wolfberry-capsule-counting',
    'ai-product-tagging',
    'mg-servis-packaging-checks',
  ].map(
    (slug) =>
      [
        `/en/case-studies/${slug}`,
        ['Baseline', 'Solution', 'Process', 'Result', 'Technology'],
        ['How cooperation works', 'What is on the line', 'Data and images'],
        'Related inspection tasks',
      ] as [string, string[], string[], string],
  ),
]

test.describe('expanded case studies', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  for (const [path, own, shared, related] of STUDIES) {
    test(path, async ({ page }) => {
      expect((await page.goto(path))?.status()).toBe(200)
      const main = page.locator('main')

      // Five own sections in this order, each with its centred section heading and text.
      const sections = main.locator('[data-case-study-section]')
      await expect(sections.locator('[data-section-heading] > h2')).toHaveText(own)
      expect(
        await sections.evaluateAll((els) =>
          els.map((el) => el.getAttribute('data-case-study-section')),
        ),
      ).toEqual(FIELDS)

      // Each section shows its field. Only Průběh and Technika come from the seed copy.
      const locale = path.split('/')[1]
      const slug = path.split('/').pop()!
      const api = await page.request.get(
        `/api/case-studies?where[slug][equals]=${slug}&locale=${locale}&depth=0&limit=1`,
      )
      const study = (await api.json()).docs[0]
      for (const field of FIELDS) {
        const shown = (
          await main.locator(`[data-case-study-section="${field}"] .prose > *`).allInnerTexts()
        ).map((p) => p.replace(/\s+/g, ' ').trim())
        expect(shown, field).toEqual(richParagraphs(study[field]))
        for (const p of shown) expect(COPY.has(p), `${field}: ${p}`).toBe(SEEDED.includes(field))
      }
      for (const text of await sections.locator('.prose, p').allInnerTexts()) {
        expect(text.trim().length).toBeGreaterThan(0)
      }

      // Three shared cards and the related task pages.
      await expect(main.locator('[data-case-study-common] h2')).toHaveText(shared)
      const relatedSection = main.locator('[data-testid="case-study-related"]')
      await expect(relatedSection.locator('[data-section-heading] > h2')).toHaveText(related)
      const links = relatedSection.locator('a[href]')
      await expect(links).toHaveCount(5)
      for (const href of await links.evaluateAll((els) =>
        els.map((el) => el.getAttribute('href')),
      )) {
        expect(href?.startsWith(`/${locale}/`)).toBe(true)
        expect((await page.request.get(href!)).status(), href!).toBe(200)
      }

      // Order: own sections, shared cards, related tasks, FAQ, then the inquiry form.
      const top = async (selector: string) =>
        (await main.locator(selector).first().boundingBox())!.y
      const lastOwn = (await sections.last().boundingBox())!.y
      const cards = await top('[data-case-study-common]')
      const relatedTop = await top('[data-testid="case-study-related"]')
      const faq = await top('details')
      const form = await top('#contact')
      expect(lastOwn).toBeLessThan(cards)
      expect(cards).toBeLessThan(relatedTop)
      expect(relatedTop).toBeLessThan(faq)
      expect(faq).toBeLessThan(form)

      const text = await main.innerText()
      expect(text).not.toMatch(/\[CHYBÍ|\[MISSING|CHYBÍ:|MISSING:/)
      expect(text).not.toMatch(/google|gemini/i)
      expect(text).not.toMatch(/tři linky|třech linkách|three (sandwich )?lines/i)
    })
  }

  test('phone: the shared cards stack in one column', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(STUDIES[0][0])
    const boxes = await page
      .locator('main [data-case-study-common]')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x))
    expect(boxes).toHaveLength(3)
    expect(new Set(boxes.map(Math.round)).size).toBe(1)
  })
})
