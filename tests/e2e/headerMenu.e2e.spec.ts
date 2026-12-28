import { expect, test, type Page } from '@playwright/test'

/**
 * Issue #70: main menu. Five items between the logo and the right block ("Kontakt" last, Filip 10. 12.), a "Řešení" submenu on click and on
 * mouse hover (W3C Disclosure Navigation Menu) with industry cards and tasks, a full-screen
 * mobile menu and a quiet language switch in the header. Needs the data of content migration 20261211_01_header_submenu_data (or the seed).
 */

/** Each industry card leads to the page of its industry (seed:industry-pages, Filip 10. 12.). */
const INDUSTRIES_CS = [
  ['Potravinářství', '/cs/kamerova-kontrola-potravinarstvi'],
  ['Farmacie a zdravotnictví', '/cs/kamerova-kontrola-farmacie-zdravotnictvi'],
  ['Retail a e-commerce', '/cs/strojove-videni-retail-ecommerce'],
  ['Strojírenství', '/cs/kamerova-kontrola-plechovych-dilu'],
]
const INDUSTRIES_EN = [
  ['Food processing', '/en/camera-quality-control-food-industry'],
  ['Pharma & healthcare', '/en/camera-quality-control-pharma-healthcare'],
  ['Retail & e-commerce', '/en/machine-vision-retail-ecommerce'],
  ['Mechanical engineering', '/en/camera-quality-control-sheet-metal-parts'],
]
const TASKS_CS = [
  'Detekce vad',
  'Počítání kusů',
  'Kontrola etiket',
  'Kompletnost balení',
  'Automatické označování snímků',
]
/** Production-type pages: no longer in the menu, still in the footer. */
const PRODUCTION_TYPES_CS = [
  '/cs/kamerova-kontrola-kvality',
  '/cs/kamerova-kontrola-kusova-vyroba',
  '/cs/kamerova-kontrola-kvality-na-pronajem',
]

const openPanel = async (page: Page, name = 'Řešení') => {
  const button = mainNav(page).getByRole('button', { name })
  const panel = page.locator(`#${await button.getAttribute('aria-controls')}`)
  await button.click()
  return { button, panel }
}

const hrefs = (links: ReturnType<Page['locator']>) =>
  links.evaluateAll((els) => els.map((el) => el.getAttribute('href')))

const mainNav = (page: Page) => page.locator('header nav').first()

const hideOverlays = (page: Page) =>
  page.addStyleTag({ content: '[data-consent-banner]{display:none!important}' })

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('five items with "Kontakt" last, submenu opens on click and closes with Esc, a click and a click outside', async ({
    page,
  }) => {
    await page.goto('/cs')
    const items = mainNav(page).locator(':scope > ul > li > :is(a, button)')
    await expect(items).toHaveText(['Řešení', 'Případové studie', 'Ceník', 'Blog', 'Kontakt'])
    await expect(items.last()).toHaveAttribute('href', '/cs/kontakt')

    const button = mainNav(page).getByRole('button', { name: 'Řešení' })
    const panelId = await button.getAttribute('aria-controls')
    const panel = page.locator(`#${panelId}`)
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    await expect(panel).toBeHidden()

    await button.click()
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await expect(panel.getByRole('list')).toHaveCount(2)
    // Mega menu (#109 round 2): the tasks are the left list, the industry cards the right side.
    await expect(panel.locator('p')).toHaveText(['Podle úlohy', 'Podle oboru'])
    await expect(panel.getByRole('listitem')).toHaveText([
      ...TASKS_CS,
      ...INDUSTRIES_CS.map(([name]) => name),
    ])

    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    await expect(button).toBeFocused()

    await button.click()
    await page.mouse.click(1200, 700)
    await expect(panel).toBeHidden()

    // A click pins the panel: it stays open after the mouse leaves. A second click closes it.
    await button.click()
    await page.mouse.move(640, 780)
    await page.waitForTimeout(400)
    await expect(panel).toBeVisible()
    await button.click()
    await expect(panel).toBeHidden()
    await expect(button).toHaveAttribute('aria-expanded', 'false')
  })

  test('hover opens the submenu, the way into the panel keeps it, leaving closes it', async ({
    page,
  }) => {
    await page.goto('/cs')
    const button = mainNav(page).getByRole('button', { name: 'Řešení' })
    const panel = page.locator(`#${await button.getAttribute('aria-controls')}`)

    await button.hover()
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await expect(panel).toBeVisible()

    // Move slowly down from the button across the gap to the first card.
    const card = panel.getByRole('link', { name: 'Potravinářství' })
    const from = await button.boundingBox()
    const to = await card.boundingBox()
    if (!from || !to) throw new Error('no box')
    await page.mouse.move(to.x + 20, from.y + from.height / 2)
    await page.mouse.move(to.x + 20, to.y + 20, { steps: 10 })
    await page.waitForTimeout(400)
    await expect(panel).toBeVisible()
    await expect(card).toBeVisible()

    // Out of the panel and the button: closes after the short delay.
    await page.mouse.move(640, 780)
    await expect(panel).toBeHidden()
    await expect(button).toHaveAttribute('aria-expanded', 'false')

    // A click on a hover-opened panel keeps it open (and pins it).
    await button.hover()
    await expect(panel).toBeVisible()
    await button.click()
    await expect(panel).toBeVisible()
    await page.mouse.move(640, 780)
    await page.waitForTimeout(400)
    await expect(panel).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
  })

  for (const locale of ['cs', 'en']) {
    for (const width of [1280, 1440, 1920]) {
      test(`the bar at ${width} px (${locale}): content width, equal gaps around the menu, language switch last`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 })
        await page.goto(`/${locale}`)
        const bar = page.locator('header > div').first()
        const header = await bar.boundingBox()
        const nav = await mainNav(page).locator(':scope > ul').boundingBox()
        if (!header || !nav) throw new Error('no box')
        // The bar is as wide as the page content, not wider.
        const content = await page.locator('main .container-site').first().boundingBox()
        expect(header.width).toBe(content?.width)
        // Logo to the first menu label = last menu label to the login label.
        const gaps = await bar.evaluate((el) => {
          const items = el.querySelectorAll(':scope > nav > ul > li > :is(a, button)')
          // Boxes of the label texts: first menu item, last menu item, login link.
          const [first, last, login] = [
            items[0],
            items[items.length - 1],
            el.querySelector(':scope > div > a')!,
          ].map((node) => {
            const range = document.createRange()
            range.selectNodeContents(
              document.createTreeWalker(node, NodeFilter.SHOW_TEXT).nextNode()!,
            )
            return range.getBoundingClientRect()
          })
          const logo = el.querySelector(':scope > a')!.getBoundingClientRect()
          return { left: first.left - logo.right, right: login.left - last.right }
        })
        expect(Math.abs(gaps.left - gaps.right)).toBeLessThanOrEqual(2)

        // Right block: login, demo button, then the language switch as the last item.
        const right = bar.locator(':scope > div').last()
        const visible = await right
          .locator(':scope > *')
          .evaluateAll((els) =>
            els
              .filter((el) => el.getBoundingClientRect().width > 0)
              .map((el) => ({ lang: el.tagName === 'NAV', x: el.getBoundingClientRect().x })),
          )
        expect(visible.map((el) => el.lang)).toEqual([false, false, true])
        // The menu does not touch the right block.
        const rightBox = await right.boundingBox()
        expect((rightBox?.x ?? 0) - (nav.x + nav.width)).toBeGreaterThanOrEqual(24)
      })
    }
  }

  test('quiet language switch without a frame', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 800 })
    await page.goto('/cs')

    const lang = page.locator('header').getByRole('navigation', { name: 'Jazyk' })
    const style = await lang.evaluate((el) => {
      const cs = getComputedStyle(el)
      return { shadow: cs.boxShadow, border: cs.borderTopWidth, bg: cs.backgroundColor }
    })
    expect(style.shadow).toBe('none')
    expect(style.border).toBe('0px')
    expect(style.bg).toBe('rgba(0, 0, 0, 0)')
    const current = lang.locator('[aria-current="true"]')
    await expect(current).toHaveText('CS')
    await expect(current).toHaveCSS('text-decoration-line', 'none')
    await expect(current).toHaveCSS('color', 'rgba(0, 0, 0, 0.9)')
    // The other language: text-60 #555555 on white is 7.5:1, AA for small text (issue #109).
    await expect(lang.getByRole('link', { name: 'EN', exact: true })).toHaveCSS(
      'color',
      'rgb(85, 85, 85)',
    )
  })

  test('4 industry cards with an image, links to the industry pages, "Všechny obory"', async ({
    page,
  }) => {
    await page.goto('/cs')
    const button = mainNav(page).getByRole('button', { name: 'Řešení' })
    const panel = page.locator(`#${await button.getAttribute('aria-controls')}`)
    // The images load only when the panel opens.
    await expect(panel.locator('img')).toHaveCount(0)
    await button.click()

    const industries = panel.getByRole('list', { name: 'Podle oboru' }).getByRole('link')
    await expect(industries).toHaveText(INDUSTRIES_CS.map(([name]) => name))
    expect(await hrefs(industries)).toEqual(INDUSTRIES_CS.map(([, href]) => href))
    const images = panel.getByRole('list', { name: 'Podle oboru' }).locator('img')
    await expect(images).toHaveCount(4)
    for (const img of await images.all()) {
      await expect(img).toHaveAttribute('alt', '')
      await expect(img).toHaveJSProperty('complete', true)
      expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0)
    }
    const more = panel.getByRole('link', { name: 'Všechny obory' })
    await expect(more).toHaveAttribute('href', '/cs/obory')

    // Each card is one target, at least 44 px high.
    for (const card of await industries.all()) {
      expect((await card.boundingBox())?.height).toBeGreaterThanOrEqual(44)
    }
  })

  test('no "Podle typu výroby" group and no production-type pages in the menu', async ({
    page,
  }) => {
    await page.goto('/cs')
    const { panel } = await openPanel(page)
    await expect(panel.getByText('Podle typu výroby')).toHaveCount(0)
    const menuHrefs = await hrefs(page.locator('header a'))
    for (const href of PRODUCTION_TYPES_CS) expect(menuHrefs).not.toContain(href)
    // The footer keeps them one click away.
    const footerHrefs = await hrefs(page.locator('footer a'))
    for (const href of PRODUCTION_TYPES_CS) expect(footerHrefs).toContain(href)
  })

  test('en: the same structure with English labels', async ({ page }) => {
    await page.goto('/en')
    const items = mainNav(page).locator(':scope > ul > li > :is(a, button)')
    await expect(items).toHaveText(['Solutions', 'Case studies', 'Pricing', 'Blog', 'Contact'])
    await expect(items.last()).toHaveAttribute('href', '/en/contact')
    const { panel } = await openPanel(page, 'Solutions')
    const industries = panel.getByRole('list', { name: 'By industry' }).getByRole('link')
    await expect(industries).toHaveText(INDUSTRIES_EN.map(([name]) => name))
    expect(await hrefs(industries)).toEqual(INDUSTRIES_EN.map(([, href]) => href))
    await expect(panel.getByRole('list', { name: 'By task' }).getByRole('link')).toHaveCount(5)
    await expect(panel.getByRole('link', { name: 'All industries' })).toHaveAttribute(
      'href',
      '/en/industries',
    )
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
    await expect(mainNav(page).getByRole('link', { name: TASKS_CS[0] })).toBeFocused()

    // 5 tasks, 4 cards, "Všechny obory": Tab past the last one closes the submenu.
    for (let i = 0; i < 9; i++) await page.keyboard.press('Tab')
    await expect(mainNav(page).getByRole('link', { name: 'Všechny obory' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(mainNav(page).getByRole('link', { name: 'Případové studie' })).toBeFocused()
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
  // 1024 to 1279 px is the narrow desktop range: five items must fit there too, nothing hidden.
  for (const [locale, width] of [
    ['cs', 1024],
    ['en', 1024],
    ['cs', 1152],
    ['cs', 1279],
    ['cs', 1440],
  ] as const) {
    test(`bar at ${width} px (${locale}): five targets at least 44 px high, 8 px apart`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(`/${locale}`)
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
      // Every label is whole on one line.
      const clipped = await page
        .locator('header :is(nav, div) > :is(ul > li > :is(a, button), a)')
        .evaluateAll((els) =>
          els
            .filter((el) => el.getBoundingClientRect().width > 0)
            .filter(
              (el) => el.scrollWidth > el.clientWidth || el.getBoundingClientRect().height > 48,
            )
            .map((el) => el.textContent),
        )
      expect(clipped).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      // Logo, menu and right block do not overlap.
      const parts = await page
        .locator('header > div > *')
        .evaluateAll((els) =>
          els.map((el) => el.getBoundingClientRect()).map((b) => [b.x, b.right]),
        )
      for (let i = 1; i < parts.length; i++) {
        expect(parts[i][0]).toBeGreaterThanOrEqual(parts[i - 1][1])
      }

      // The open panel stays inside the viewport.
      const { panel } = await openPanel(page, locale === 'cs' ? 'Řešení' : 'Solutions')
      const panelBox = await panel.boundingBox()
      expect(panelBox?.x ?? -1).toBeGreaterThanOrEqual(0)
      expect((panelBox?.x ?? 0) + (panelBox?.width ?? 0)).toBeLessThanOrEqual(width)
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
    // One demo button in the header and its menu. The dark section of the home page has its own.
    await expect(
      page.locator('header').getByRole('link', { name: 'Domluvit demo' }).filter({ visible: true }),
    ).toHaveCount(1)
    await expect(panel.getByRole('link', { name: 'Přihlášení' })).toBeVisible()
    await expect(panel.getByRole('link', { name: 'EN', exact: true })).toBeVisible()
    await expect(panel.getByRole('link', { name: 'Kontakt', exact: true })).toHaveAttribute(
      'href',
      '/cs/kontakt',
    )

    const solutions = panel.getByRole('button', { name: 'Řešení' })
    await solutions.click()
    await expect(solutions).toHaveAttribute('aria-expanded', 'true')
    await expect(panel.getByRole('link', { name: 'Automatické označování snímků' })).toBeVisible()
    await expect(panel.getByRole('link', { name: 'Potravinářství' })).toHaveAttribute(
      'href',
      INDUSTRIES_CS[0][1],
    )
    await expect(panel.getByRole('link', { name: 'Strojírenství' })).toHaveAttribute(
      'href',
      INDUSTRIES_CS[3][1],
    )
    await expect(panel.getByRole('link', { name: 'Logistika' })).toHaveCount(0)
    await expect(panel.getByRole('link', { name: 'Všechny obory' })).toBeVisible()
    await expect(panel.getByText('Podle typu výroby')).toHaveCount(0)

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
    await panel.getByRole('link', { name: 'Detekce vad' }).click()
    await expect(page).toHaveURL(/\/cs\/detekce-vad-na-vyrobni-lince$/)
    await expect(panel).toBeHidden()
  })

  test('at 320 px the open "Řešení" fits: no overlap, targets at least 44 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('/cs')
    await hideOverlays(page)
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    const panel = page.locator('#mobile-menu')
    await panel.getByRole('button', { name: 'Řešení' }).click()
    const links = panel.locator('[id$="-mobile"] a')
    await expect(links).toHaveCount(10)
    const boxes = await links.evaluateAll((els) =>
      els.map((el) => {
        const b = el.getBoundingClientRect()
        return { x: b.x, right: b.right, y: b.y, bottom: b.bottom, height: b.height }
      }),
    )
    for (const box of boxes) {
      expect(box.height).toBeGreaterThanOrEqual(44)
      expect(box.right).toBeLessThanOrEqual(320)
    }
    for (let i = 1; i < boxes.length; i++)
      expect(boxes[i].y).toBeGreaterThanOrEqual(boxes[i - 1].bottom - 0.5)
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  })
})
