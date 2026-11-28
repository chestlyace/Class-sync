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

/** The home page: the scene with the hero, the six feature tiles, the schools band and the closing call. */
const FEATURE_SLUGS = ['attendance', 'tests', 'marking', 'ca', 'revision', 'assistant']
const HEADLINE = { en: 'You teach. Clasync does the rest.', fr: "Vous enseignez. Clasync s'occupe du reste." }
const STAGE_LABEL =
  'A class on Clasync: the projector shows a check-in code, a student types it on her phone, and the room fills up'
const CHECK_IN_CAPTIONS = ['The code goes up.', 'They type it in.', 'Present. Ten seconds.']

test.describe('home page', () => {
  test.describe('desktop', () => {
    test.use({ viewport: DESKTOP })

    test('reads in English, links to sign-up and to the six feature pages', async ({ page }) => {
      await page.goto('/')
      // Three lines on screen, one heading: the lines are separated by spaces in the text.
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(HEADLINE.en)
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      await expect(page.getByRole('link', { name: 'Start as a lecturer' })).toHaveAttribute('href', '/sign-up')

      const grid = page.locator('#features')
      await expect(grid.getByRole('heading', { level: 2, name: 'Everything a class needs.' })).toBeVisible()
      await expect(grid.locator('a[href^="/features/"]')).toHaveCount(6)
      for (const slug of FEATURE_SLUGS) {
        await expect(grid.locator(`a[href="/features/${slug}"]`)).toHaveCount(1)
      }

      // With motion allowed, the scene pins once the page is running.
      await expect(page.locator('section.cs')).toHaveAttribute('data-pinned')
      await expectNoHorizontalScroll(page)
    })
  })

  test.describe('phone', () => {
    test.use({ viewport: PHONE })

    test('never scrolls sideways', async ({ page }) => {
      await page.goto('/')
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(HEADLINE.en)
      await expectNoHorizontalScroll(page)
    })
  })

  test.describe('small phone, French', () => {
    test.use({ viewport: { width: 360, height: 740 } })

    test('both hero buttons are fully on screen while the scene is pinned', async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: 'NEXT_LOCALE', value: 'fr', url: baseURL! }])
      await page.goto('/')
      await expect(page.locator('section.cs')).toHaveAttribute('data-pinned')
      for (const name of ['Commencer comme enseignant', 'Rejoindre comme étudiant']) {
        await expect(page.getByRole('link', { name })).toBeInViewport({ ratio: 1 })
      }
    })
  })

  test('reads in French', async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: 'NEXT_LOCALE', value: 'fr', url: baseURL! }])
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(HEADLINE.fr)
    await expect(page.getByRole('link', { name: 'Commencer comme enseignant' })).toHaveAttribute('href', '/sign-up')
  })

  test.describe('reduced motion', () => {
    test.use({ viewport: DESKTOP, reducedMotion: 'reduce' })

    test('shows the still layout: hero, stage, captions and every feature, nothing pinned', async ({ page }) => {
      await page.goto('/')
      // Let the page hydrate, so the scene's engine has had its chance to pin (it must not).
      await page.waitForLoadState('networkidle')

      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(HEADLINE.en)
      await expect(page.getByRole('img', { name: STAGE_LABEL })).toBeVisible()
      for (const caption of CHECK_IN_CAPTIONS) {
        await expect(page.getByText(caption, { exact: true })).toBeVisible()
      }
      const tiles = page.locator('#features [data-feature-tile]')
      await expect(tiles).toHaveCount(6)
      for (const slug of FEATURE_SLUGS) {
        await expect(page.locator(`#features [data-feature-tile="${slug}"]`)).toBeVisible()
      }
      await expect(page.locator('section.cs')).not.toHaveAttribute('data-pinned')
      await expect(page.locator('[data-reveal="pending"]')).toHaveCount(0)
    })
  })

  test('a signed-in visitor goes straight to the dashboard', async ({ page }, testInfo) => {
    const run = `${Date.now().toString(36)}-${testInfo.project.name}`
    await signUp(page, { name: 'Hana Home', email: `e2e-${run}-home@example.test`, role: 'lecturer' }, EN)

    await page.goto('/')
    await expect(page).toHaveURL(/\/dashboard$/)
  })
})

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
