import { expect, test, type Page } from '@playwright/test'

/**
 * Issue #70: main menu, variant A. Five items, a "Řešení" submenu on click (W3C Disclosure
 * Navigation Menu), a full-screen mobile menu and a language switch in the header.
 * Needs the data of migration 20261209_052430_header_submenu (or the seed).
 */

const mainNav = (page: Page) => page.locator('header nav').first()

const hideOverlays = (page: Page) =>
  page.addStyleTag({ content: '[data-consent-banner]{display:none!important}' })

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('five items, submenu opens on click and closes with Esc and a click outside', async ({
    page,
  }) => {
    await page.goto('/cs')
    const items = mainNav(page).locator(':scope > ul > li > :is(a, button)')
    await expect(items).toHaveCount(5)
    await expect(items).toHaveText(['Řešení', 'Obory', 'Případové studie', 'Ceník', 'Blog'])
    await expect(mainNav(page).getByRole('link', { name: 'Kontakt' })).toHaveCount(0)

    const button = mainNav(page).getByRole('button', { name: 'Řešení' })
    const panelId = await button.getAttribute('aria-controls')
    const panel = page.locator(`#${panelId}`)
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    await expect(panel).toBeHidden()

    // Hover does nothing.
    await button.hover()
    await expect(panel).toBeHidden()

    await button.click()
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await expect(panel.getByRole('list')).toHaveCount(2)
    await expect(panel.getByRole('listitem')).toHaveText([
      'Pásová výroba',
      'Kusová výroba',
      'Kamera na pronájem',
      'Detekce vad',
      'Počítání kusů',
      'Kontrola etiket',
      'Kompletnost balení',
      'Automatické označování snímků',
    ])

    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    await expect(button).toBeFocused()

    await button.click()
    await page.mouse.click(1200, 600)
    await expect(panel).toBeHidden()
  })

  test('keyboard: skip link, Enter opens, Tab enters the submenu, focus out closes', async ({
    page,
  }) => {
    await page.goto('/cs')
    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'Přeskočit na obsah' })
    await expect(skip).toBeFocused()
    await expect(skip).toBeInViewport()

    await page.keyboard.press('Tab') // logo
    await page.keyboard.press('Tab')
    const button = mainNav(page).getByRole('button', { name: 'Řešení' })
    await expect(button).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Tab')
    await expect(mainNav(page).getByRole('link', { name: 'Pásová výroba' })).toBeFocused()

    // Tab past the last submenu link to "Obory" closes the submenu.
    for (let i = 0; i < 8; i++) await page.keyboard.press('Tab')
    await expect(mainNav(page).getByRole('link', { name: 'Obory' })).toBeFocused()
    await expect(button).toHaveAttribute('aria-expanded', 'false')
  })

  test('the skip link moves focus to the main content', async ({ page }) => {
    await page.goto('/cs')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await expect(page.locator('main#main')).toBeFocused()
  })

  test('aria-current on the current page, also inside the submenu', async ({ page }) => {
    await page.goto('/cs/cenik')
    await expect(mainNav(page).getByRole('link', { name: 'Ceník' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await page.goto('/cs/kontrola-etiket')
    await mainNav(page).getByRole('button', { name: 'Řešení' }).click()
    await expect(mainNav(page).getByRole('link', { name: 'Kontrola etiket' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  test('language switch in the header leads to the same page in English', async ({ page }) => {
    await page.goto('/cs/cenik')
    const en = page.locator('header').getByRole('link', { name: 'EN', exact: true })
    await expect(en).toHaveAttribute('href', '/en/pricing')
    await en.click()
    await expect(page).toHaveURL(/\/en\/pricing$/)
    await expect(mainNav(page).getByRole('button', { name: 'Solutions' })).toBeVisible()
  })
})

test.describe('sizes', () => {
  for (const width of [1024, 1440]) {
    test(`bar at ${width} px: targets at least 44 px high, 8 px apart`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await page.goto('/cs')
      const box = (sel: ReturnType<Page['locator']>) =>
        sel.evaluateAll((els) =>
          els
            .map((el) => el.getBoundingClientRect())
            .filter((b) => b.height > 0)
            .map((b) => ({ x: b.x, right: b.right, height: b.height })),
        )
      const boxes = [
        ...(await box(mainNav(page).locator(':scope > ul > li > :is(a, button)'))),
        ...(await box(page.locator('header [data-locale-switch]'))),
      ]
      expect(boxes.length).toBe(6)
      for (const box of boxes) expect(box.height).toBeGreaterThanOrEqual(44)
      const navBoxes = boxes.slice(0, 5)
      for (let i = 1; i < navBoxes.length; i++) {
        expect(navBoxes[i].x - navBoxes[i - 1].right).toBeGreaterThanOrEqual(8)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    })
  }

  test('at 1023 px the menu button replaces the bar', async ({ page }) => {
    await page.setViewportSize({ width: 1023, height: 800 })
    await page.goto('/cs')
    await expect(mainNav(page)).toBeHidden()
    await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeVisible()
  })

  test('at 320 px nothing in the header overlaps', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('/cs')
    const boxes = await page.locator('header a, header button').evaluateAll((els) =>
      els
        .filter((el) => (el as HTMLElement).offsetParent !== null)
        .map((el) => {
          const b = el.getBoundingClientRect()
          return { x: b.x, right: b.right, y: b.y, bottom: b.bottom }
        }),
    )
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const [a, b] = [boxes[i], boxes[j]]
        const overlap = a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom
        expect(overlap, `boxes ${i} and ${j} overlap`).toBe(false)
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  })
})

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('full screen, scroll lock, one demo button, Solutions expands, Esc and X close', async ({
    page,
  }) => {
    await page.goto('/cs')
    await hideOverlays(page)
    const toggle = page.getByRole('button', { name: 'Menu', exact: true })
    await expect(toggle).toHaveAttribute('aria-controls', 'mobile-menu')
    await toggle.click()

    const panel = page.locator('#mobile-menu')
    await expect(panel).toBeVisible()
    const box = await panel.boundingBox()
    expect(box?.width).toBe(390)
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBe(844)
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe(
      'hidden',
    )
    await expect(page.getByRole('link', { name: 'Domluvit demo' }).filter({ visible: true })).toHaveCount(1)
    await expect(panel.getByRole('link', { name: 'Přihlášení' })).toBeVisible()
    await expect(panel.getByRole('link', { name: 'EN', exact: true })).toBeVisible()

    const solutions = panel.getByRole('button', { name: 'Řešení' })
    await solutions.click()
    await expect(solutions).toHaveAttribute('aria-expanded', 'true')
    await expect(panel.getByRole('link', { name: 'Automatické označování snímků' })).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).not.toBe(
      'hidden',
    )

    await toggle.click()
    await page.getByRole('button', { name: 'Zavřít menu' }).click()
    await expect(panel).toBeHidden()
  })

  test('a link in the mobile menu navigates and closes the menu', async ({ page }) => {
    await page.goto('/cs')
    await hideOverlays(page)
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    const panel = page.locator('#mobile-menu')
    await panel.getByRole('button', { name: 'Řešení' }).click()
    await panel.getByRole('link', { name: 'Kusová výroba' }).click()
    await expect(page).toHaveURL(/\/cs\/kamerova-kontrola-kusova-vyroba$/)
    await expect(panel).toBeHidden()
  })
})
