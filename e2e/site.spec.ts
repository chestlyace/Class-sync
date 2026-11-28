import { expect, test, type Locator } from '@playwright/test'
import { EN, expectNoHorizontalScroll, signUp } from './helpers'

/**
 * The public site's shell: the Features menu (desktop and phone), the light/dark toggle that only
 * the public pages carry, and the signed-in nav. Viewports are set here, so both projects run the
 * same checks.
 */

const DESKTOP = { width: 1280, height: 800 }
const PHONE = { width: 390, height: 844 }

/** The menu's button (its name changes with the width and with the state). */
const MENU_BUTTON = 'button[aria-controls="site-menu"]'

/** Opens the menu, clicking again only if a click before hydration was lost. */
async function openMenu(button: Locator) {
  await expect(async () => {
    if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click()
    await expect(button).toHaveAttribute('aria-expanded', 'true', { timeout: 1_000 })
  }).toPass({ timeout: 15_000 })
}

test.describe('desktop', () => {
  test.use({ viewport: DESKTOP })

  test('Features menu lists the six features and opens one', async ({ page }) => {
    await page.goto('/for-schools')
    const nav = page.getByRole('navigation', { name: 'Main' })
    const button = nav.getByRole('button', { name: 'Features' })
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    await openMenu(button)

    const panel = page.locator('#site-menu')
    await expect(panel).toBeVisible()
    await expect(panel.locator('a[href^="/features/"]')).toHaveCount(6)
    for (const name of ['Attendance', 'Tests', 'Marking', 'CA', 'Notes and revision', 'AI assistant']) {
      await expect(panel.getByText(name, { exact: true })).toBeVisible()
    }

    // Escape closes it and gives focus back to the button.
    await page.keyboard.press('Escape')
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    await expect(button).toBeFocused()
    await expect(panel).toBeHidden()

    await openMenu(button)
    await panel.locator('a[href="/features/tests"]').click()
    await expect(page).toHaveURL(/\/features\/tests$/)
  })

  test('theme choice survives a reload and other public pages, and stops at the app', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/for-schools')
    const site = page.locator('[data-site]')
    await expect(site).toHaveAttribute('data-site-theme', 'light')

    const toDark = page.getByRole('button', { name: 'Switch to dark mode' })
    await expect(async () => {
      if ((await site.getAttribute('data-site-theme')) !== 'dark') await toDark.click()
      await expect(site).toHaveAttribute('data-site-theme', 'dark', { timeout: 1_000 })
    }).toPass({ timeout: 15_000 })
    await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible()

    await page.reload()
    await expect(site).toHaveAttribute('data-site-theme', 'dark')

    await page.goto('/about')
    await expect(site).toHaveAttribute('data-site-theme', 'dark')

    // The signed-in app and the sign-in pages never get the public theme.
    await page.goto('/sign-in')
    await expect(page).toHaveURL(/\/sign-in$/)
    await expect(page.locator('[data-site-theme]')).toHaveCount(0)
    await expect(page.locator('[data-site]')).toHaveCount(0)
  })

  test('a signed-in visitor gets Dashboard instead of the sign-in links', async ({ page }, testInfo) => {
    const run = `${Date.now().toString(36)}-${testInfo.project.name}`
    await signUp(page, { name: 'Sara Site', email: `e2e-${run}-site@example.test`, role: 'lecturer' }, EN)

    await page.goto('/for-schools')
    const nav = page.getByRole('navigation', { name: 'Main' })
    await expect(nav.getByRole('link', { name: 'Dashboard' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard')
    await expect(nav.getByRole('link', { name: 'Sign in' })).toHaveCount(0)
    await expect(nav.getByRole('link', { name: 'Get started' })).toHaveCount(0)
  })
})

test.describe('dark system setting', () => {
  test.use({ viewport: DESKTOP, colorScheme: 'dark' })

  test('with no stored choice the site follows the system', async ({ page }) => {
    await page.goto('/for-schools')
    await expect(page.locator('[data-site]')).toHaveAttribute('data-site-theme', 'dark')
  })
})

test('the full pill starts at 1000 px; just below, everything is in the menu', async ({ page }) => {
  await page.setViewportSize({ width: 999, height: 800 })
  await page.goto('/for-schools')
  const button = page.locator(MENU_BUTTON)
  await expect(button).toHaveAccessibleName('Open menu')
  await openMenu(button)
  const panel = page.locator('#site-menu')
  await expect(panel.getByRole('group', { name: 'Language' })).toBeVisible()
  await expect(panel.getByRole('link', { name: 'Sign in' })).toBeVisible()

  await page.setViewportSize({ width: 1000, height: 800 })
  await page.goto('/for-schools')
  const nav = page.getByRole('navigation', { name: 'Main' })
  await expect(nav.getByRole('button', { name: 'Features' })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Sign in' })).toBeVisible()
  await expect(nav.getByRole('group', { name: 'Language' })).toBeVisible()
})

for (const width of [1000, 1280]) {
  test(`French labels fit the pill at ${width} px`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: 'NEXT_LOCALE', value: 'fr', url: baseURL! }])
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/for-schools')
    const nav = page.getByRole('navigation', { name: 'Navigation principale' })
    await expect(nav.getByRole('button', { name: 'Fonctionnalités' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Se connecter' })).toBeVisible()
    await expectNoHorizontalScroll(page)
  })
}

test.describe('phone', () => {
  test.use({ viewport: PHONE })

  test('the menu button opens a panel with the features, EN/FR and Sign in', async ({ page }) => {
    await page.goto('/for-schools')
    const button = page.locator(MENU_BUTTON)
    await expect(button).toHaveAccessibleName('Open menu')
    await openMenu(button)
    await expect(button).toHaveAccessibleName('Close menu')

    const panel = page.locator('#site-menu')
    await expect(panel.locator('a[href^="/features/"]')).toHaveCount(6)
    await expect(panel.getByRole('link', { name: /For schools/ })).toBeVisible()
    await expect(panel.getByRole('group', { name: 'Language' })).toBeVisible()
    await expect(panel.getByRole('link', { name: 'Sign in' })).toBeVisible()
    await expect(panel.getByRole('link', { name: 'Get started' })).toBeVisible()
    await expectNoHorizontalScroll(page)
  })
})
