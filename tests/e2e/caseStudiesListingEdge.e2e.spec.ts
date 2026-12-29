import { expect, test } from '@playwright/test'

/**
 * Tester edge case for round 3 of docs/specs/9-home-comments (7.4, test-report.md
 * D3). A card with three results and a long Czech word in a label. The test adds
 * the results to the page DOM only, the database stays as it is.
 * Needs a seeded local database and a server at E2E_BASE_URL.
 */

for (const width of [1440, 1024, 768]) {
  test(`keeps a long word of a result label inside the card with three results at ${width} px (D3)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/cs/case-studies')
    // The last card has one result on the listing. Give it three, as Filip could.
    const card = page.locator('main article').last()
    const overflow = await card.evaluate((article) => {
      const dl = article.querySelector('dl')!
      const first = dl.querySelector(':scope > div')!
      for (const [value, label] of [
        ['24/7', 'nepřetržitý provoz'],
        ['100 %', 'elektroinstalačních kontrol'],
      ]) {
        const row = first.cloneNode(true) as HTMLElement
        row.querySelector('dd')!.textContent = value
        row.querySelector('dt')!.textContent = label
        dl.appendChild(row)
      }
      const right = article.getBoundingClientRect().right
      return Math.max(
        ...[...dl.querySelectorAll('dd, dt')].map((el) => {
          const range = document.createRange()
          range.selectNodeContents(el)
          return Math.round(range.getBoundingClientRect().right - right)
        }),
      )
    })
    // A positive value is text cut off at the card edge.
    expect(overflow).toBeLessThanOrEqual(0)
  })
}

/**
 * #111, rounds 2 and 3: the line, the values and the labels of the results, the excerpt under
 * them and the arrow line up across the cards of one row, also when the texts differ in
 * length. The longer texts are in the DOM only.
 */
for (const path of ['/cs/case-studies', '/en/case-studies']) {
  for (const width of [1440, 1024, 768]) {
    test(`the results line up across a row of cards at ${width} px (${path})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(path)
      const cards = page.locator('main .grid > a > article')
      expect(await cards.count()).toBeGreaterThan(1)
      const spread = () =>
        cards.evaluateAll((articles) => {
          const rows = new Map<number, Element[]>()
          for (const a of articles) {
            const top = Math.round(a.getBoundingClientRect().top)
            rows.set(top, [...(rows.get(top) ?? []), a])
          }
          return [...rows.values()].flatMap((row) =>
            ['dl', 'dd', 'dt', 'p', '.tile-arrow'].map((selector) => {
              const tops = row.flatMap((a) =>
                [...a.querySelectorAll(selector)].map((el) => el.getBoundingClientRect().top),
              )
              return Math.max(...tops) - Math.min(...tops)
            }),
          )
        })
      for (const difference of await spread()) expect(difference).toBeLessThan(1)

      await cards.first().evaluate((article) => {
        article.querySelector('h2')!.textContent = 'A much longer title of a case study '.repeat(4)
        article.querySelector('dd')!.textContent = '1 000 000 000 000 000'
        article.querySelector('dt')!.textContent = 'a label that wraps to many lines '.repeat(3)
        article.querySelector('p')!.textContent = 'A longer excerpt of a case study. '.repeat(12)
      })
      for (const difference of await spread()) expect(difference).toBeLessThan(1)
    })
  }
}
