import { expect, test, type Locator, type Page } from '@playwright/test'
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

/** The six feature pages (site.features.<slug> in en.json), in the class day's order. */
const FEATURE_PAGES: Record<string, { name: string; title: string; next: string }> = {
  attendance: { name: 'Attendance', title: 'A code that changes every minute.', next: 'tests' },
  tests: { name: 'Tests', title: 'Tests in class, on their phones.', next: 'marking' },
  marking: { name: 'Marking', title: 'Marked before you pack up.', next: 'ca' },
  ca: { name: 'CA', title: 'The CA adds itself up.', next: 'revision' },
  revision: { name: 'Notes and revision', title: "Every course's material, in one place.", next: 'assistant' },
  // The last one leads back to the first.
  assistant: { name: 'AI assistant', title: 'Your own AI assistant, connected to your classes.', next: 'attendance' },
}

/** The CA page's stage label (site.scene.ca.stageLabel in en.json). */
const CA_STAGE_LABEL =
  "The CA on Clasync: a student's test mark lands in her CA, the total adds itself up, a student who is slipping stands out, and the lecturer exports the class's CA to Excel"
/** The test and revision chapters' captions (site.scene.<chapter>.captions in en.json), in order. */
const TEST_CAPTIONS = [
  'One tap starts the room.',
  'Every answer is saved.',
  'No signal? Nothing is lost.',
  'Leaving the test is logged.',
  'Multiple choice marks itself.',
]
const REVISION_CAPTIONS = [
  'The test becomes practice.',
  'Practice that never counts.',
  'Notes and files, by topic.',
  'Ready for the next class.',
]

/**
 * English scene text (site.scene and site.home.grid in en.json) that a French page must never show,
 * as whole words in any case (a label may be drawn in capitals): "Checked in", "check-in" or
 * "Question 4 of 100" do not count.
 */
const ENGLISH_SCENE_TEXT = [/\bCheck in\b/i, /\bQuestion 4 of 10\b/i, /\bStart test\b/i]

/**
 * Everything the page's nav, main content and footer hold, hidden or not (textContent): all of it
 * must be in the page's language, whatever the scene happens to show at the moment.
 */
async function pageText(page: Page): Promise<string> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('[data-site] > header, main, footer'))
      .map((el) => el.textContent ?? '')
      .join(' '),
  )
}

/** Scrolls so a pinned scene is `progress` (0 to 1) through its track, as ScrollTrigger counts it. */
async function scrollSceneTo(page: Page, progress: number) {
  await page.evaluate((p) => {
    const track = document.querySelector<HTMLElement>('section.cs')!
    const top = track.getBoundingClientRect().top + window.scrollY
    window.scrollTo(0, top + p * (track.offsetHeight - window.innerHeight))
  }, progress)
}

/** Question 4 on her phone (site.scene.test.phone.question.q4.text in en.json). */
const QUESTION_4 = 'Which normal form removes partial dependencies on a composite key?'

/**
 * The test runner is on her phone's screen, not pushed off it: the question is in the viewport and
 * the runner's box lies inside the glass (a left-over transform from an earlier run of the scene
 * once kept it a full screen below).
 */
async function expectTestOnPhone(scene: Locator) {
  const question = scene.locator('[data-cs="question-text"]')
  await expect(question).toHaveText(QUESTION_4)
  await expect(question).toBeInViewport()
  await expect
    .poll(async () => {
      const app = await scene.locator('[data-cs="test-app"]').boundingBox()
      const glass = await scene.locator('[data-cs="glass"]').boundingBox()
      if (!app || !glass) return false
      return (
        app.x >= glass.x - 1 &&
        app.y >= glass.y - 1 &&
        app.x + app.width <= glass.x + glass.width + 1 &&
        app.y + app.height <= glass.y + glass.height + 1
      )
    })
    .toBe(true)
}

test.describe('feature pages', () => {
  test.describe('desktop', () => {
    test.use({ viewport: DESKTOP })

    for (const [slug, { title, next }] of Object.entries(FEATURE_PAGES)) {
      test(`/features/${slug} shows its title and leads to the next feature`, async ({ page }) => {
        const res = await page.goto(`/features/${slug}`)
        expect(res?.status()).toBe(200)
        const h1 = page.getByRole('heading', { level: 1 })
        await expect(h1).toHaveCount(1)
        await expect(h1).toHaveText(title)

        const crumb = page.getByRole('navigation', { name: 'Breadcrumb' })
        await expect(crumb.getByRole('link', { name: 'Features', exact: true })).toHaveAttribute('href', '/#features')
        await expect(page.getByRole('link', { name: 'Start as a lecturer' })).toHaveAttribute('href', '/sign-up')
        await expect(page.getByRole('heading', { level: 2, name: 'What you get.' })).toBeVisible()

        const nextLink = page
          .locator('[data-next-feature]')
          .getByRole('link', { name: FEATURE_PAGES[next].name, exact: true })
        await expect(nextLink).toHaveAttribute('href', `/features/${next}`)
      })
    }

    test('/features/ca names its own scene, and only its chapter captions are read', async ({ page }) => {
      await page.goto('/features/ca')
      const scene = page.locator('section.cs')
      await expect(scene).toHaveAttribute('data-pinned')
      await expect(page.getByRole('img', { name: CA_STAGE_LABEL, exact: true })).toBeVisible()
      await expect(page.getByRole('img', { name: STAGE_LABEL, exact: true })).toHaveCount(0)
      // Every chapter's captions stay in the stage, but the other chapters' are not read.
      await expect(scene.locator('[data-cs="caption-addsUp"]')).not.toHaveAttribute('aria-hidden')
      await expect(scene.locator('[data-cs="caption-codeUp"]')).toHaveAttribute('aria-hidden', 'true')
      await expect(scene.locator('[data-cs="caption-saved"]')).toHaveAttribute('aria-hidden', 'true')
    })

    test('an unknown feature is the 404 page', async ({ page }) => {
      const res = await page.goto('/features/nope')
      expect(res?.status()).toBe(404)
      await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
    })
  })

  test.describe('without JavaScript', () => {
    test.use({ viewport: DESKTOP, javaScriptEnabled: false })

    test("/features/tests lists the test chapter's captions, not the check-in's", async ({ page }) => {
      await page.goto('/features/tests')
      const stage = page.locator('section.cs [data-cs="stage"]')
      for (const caption of TEST_CAPTIONS) {
        await expect(stage.getByText(caption, { exact: true })).toBeVisible()
      }
      await expect(page.getByText('The code goes up.', { exact: true })).toBeHidden()
    })
  })

  test.describe('small phone, French', () => {
    test.use({ viewport: { width: 360, height: 740 } })

    for (const slug of Object.keys(FEATURE_PAGES)) {
      test(`/features/${slug} never scrolls sideways`, async ({ page, context, baseURL }) => {
        await context.addCookies([{ name: 'NEXT_LOCALE', value: 'fr', url: baseURL! }])
        await page.goto(`/features/${slug}`)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await expectNoHorizontalScroll(page)
      })
    }
  })

  // The later chapters' own strings: a French page of that chapter shows none of them.
  const ENGLISH_CHAPTER_TEXT: Record<string, RegExp[]> = {
    '/features/ca': [/\bExport to Excel\b/i, /\bOn track\b/i, /\bcounted as 8 of 10\b/i, /\bIt adds itself up\b/i],
    '/features/revision': [
      /\bTurn into practice\b/i,
      /\bPractice that never counts\b/i,
      /\bStart practising\b/i,
      /\bpartial dependency\b/i,
    ],
    '/features/assistant': [
      /\bStart catch-up\b/i,
      /\bClasync connected\b/i,
      /\bwaiting for you in Clasync\b/i,
      /\bIt drafts\. You decide\b/i,
    ],
  }
  for (const [path, english] of Object.entries(ENGLISH_CHAPTER_TEXT)) {
    test(`French ${path} shows none of its chapter's English text`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: 'NEXT_LOCALE', value: 'fr', url: baseURL! }])
      await page.goto(path)
      await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
      // Let the scene start, so whatever it writes on the stage is in the text too.
      await page.waitForLoadState('networkidle')
      const text = await pageText(page)
      for (const pattern of [...ENGLISH_SCENE_TEXT, ...english]) expect(text).not.toMatch(pattern)
    })
  }

  // The scene's text is translated: the French pages show none of the English scene strings.
  for (const path of ['/', '/features/tests']) {
    test(`French ${path} shows no English scene text`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: 'NEXT_LOCALE', value: 'fr', url: baseURL! }])
      await page.goto(path)
      await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
      // Let the scene start, so whatever it writes on the stage is in the text too.
      await page.waitForLoadState('networkidle')
      const text = await pageText(page)
      for (const english of ENGLISH_SCENE_TEXT) expect(text).not.toMatch(english)
    })
  }

  test.describe('test scene', () => {
    test.use({ viewport: DESKTOP })

    // 30% of the tests window (11.3 to 19.6) is 13.79: question 4 is on her phone.
    test('/features/tests shows the test on her phone partway through', async ({ page }) => {
      await page.goto('/features/tests')
      const scene = page.locator('section.cs')
      await expect(scene).toHaveAttribute('data-pinned')
      await scrollSceneTo(page, 0.3)
      await expectTestOnPhone(scene)
    })

    test('/features/tests still shows the test on her phone after the layout changes and back', async ({ page }) => {
      await page.goto('/features/tests')
      const scene = page.locator('section.cs')
      await expect(scene).toHaveAttribute('data-pinned')
      await scrollSceneTo(page, 0.3)
      await expectTestOnPhone(scene)
      // Under 900 px the scene tears down and runs again with the narrow layout, then again wide.
      await page.setViewportSize({ width: 800, height: 800 })
      // The narrow layout is on when the laptop is drawn 130vw wide (wide, it is at most 58vw).
      await expect
        .poll(() => scene.locator('[data-cs="laptop"]').evaluate((el) => (el as HTMLElement).offsetWidth))
        .toBeGreaterThan(800)
      await scrollSceneTo(page, 0.3)
      await expectTestOnPhone(scene)
      await page.setViewportSize(DESKTOP)
      await expect
        .poll(() => scene.locator('[data-cs="laptop"]').evaluate((el) => (el as HTMLElement).offsetWidth))
        .toBeLessThan(800)
      await expect(scene).toHaveAttribute('data-pinned')
      await scrollSceneTo(page, 0.3)
      await expectTestOnPhone(scene)
    })
  })

  test.describe('test scene, motion setting changed', () => {
    test.use({ viewport: DESKTOP })

    // Turning reduced motion on and off tears the scene down twice (pinned, then frozen, then
    // pinned again) on the same elements: nothing a run wrote may survive into the next.
    test('/features/tests shows the test on her phone after reduced motion goes on and off', async ({ page }) => {
      await page.goto('/features/tests')
      const scene = page.locator('section.cs')
      await expect(scene).toHaveAttribute('data-pinned')
      await scrollSceneTo(page, 0.3)
      await expectTestOnPhone(scene)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await expect(scene).toHaveAttribute('data-frozen')
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await expect(scene).toHaveAttribute('data-pinned')
      await expect(scene).not.toHaveAttribute('data-frozen')
      await scrollSceneTo(page, 0.3)
      await expectTestOnPhone(scene)
      // No left-over offset on the runner: no 538 px, and every translate in it is zero.
      const transform = await scene.locator('[data-cs="test-app"]').evaluate((el) => (el as HTMLElement).style.transform)
      expect(transform).not.toContain('538')
      for (const [, args] of transform.matchAll(/translate(?:3d|X|Y)?\(([^)]*)\)/g)) {
        for (const n of args.split(',')) expect(Math.abs(parseFloat(n)), transform).toBe(0)
      }
    })
  })

  test.describe('reduced motion', () => {
    test.use({ viewport: DESKTOP, reducedMotion: 'reduce' })

    test('/features/ca shows a still frame of the CA card, nothing pinned', async ({ page }) => {
      await page.goto('/features/ca')
      const scene = page.locator('section.cs')
      await expect(scene).toHaveAttribute('data-frozen')
      await expect(scene).toHaveAttribute('data-staged')
      await expect(scene).not.toHaveAttribute('data-pinned')
      // The CA poster (32.7, FEATURES.ca.poster): her test mark has landed in her CA card
      // (site.scene.ca.card.tests.counted; written from 31.1, the card shows 30.3 to 33.8).
      const counted = scene.getByText('CA 1: 16 / 20, counted as 8 of 10', { exact: true })
      await expect(counted).toBeVisible()
      // The total has counted itself up (31.1 to 31.6) and the +1 is not in yet (33.22).
      const total = scene.locator('[data-cs="ca-total"]')
      await expect(total).toHaveText('23.5')
      // The frame sits below the page header: bring it up, then the card is on screen.
      await scene.evaluate((el) => el.scrollIntoView())
      await expect(total).toBeInViewport()
      await expect(counted).toBeInViewport()
    })

    test('/features/ca in French shows her CA total with a decimal comma', async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: 'NEXT_LOCALE', value: 'fr', url: baseURL! }])
      await page.goto('/features/ca')
      const scene = page.locator('section.cs')
      await expect(scene).toHaveAttribute('data-frozen')
      // The CA poster (32.7): 23.5 in French (site.scene.ca.card.value, {total, number, ::.0}).
      const total = scene.locator('[data-cs="ca-total"]')
      await expect(total).toHaveText('23,5')
      await scene.evaluate((el) => el.scrollIntoView())
      await expect(total).toBeInViewport()
    })

    test('/features/revision shows her notes card with the search typed and found', async ({ page }) => {
      await page.goto('/features/revision')
      const scene = page.locator('section.cs')
      await expect(scene).toHaveAttribute('data-frozen')
      await expect(scene).toHaveAttribute('data-staged')
      await expect(scene).not.toHaveAttribute('data-pinned')
      // The revision poster (44.2, FEATURES.revision.poster): her notes card is beside the phone
      // (its gate is live 42.3 to 45.02, in by 42.9), the search is fully typed (43.1 to 43.8) and
      // the words are found in the notes (43.85); the card is hidden in the still layout.
      await expect(scene.locator('[data-cs="notes-gate"]')).toHaveClass(/\blive\b/)
      const typed = scene.locator('[data-cs="search-typed"]')
      await expect(typed).toHaveText('partial dependency')
      const hit = scene.locator('[data-cs="search-hit"]')
      await expect(hit).toHaveText('partial dependency')
      await expect(hit).toHaveClass(/\bhit\b/)
      // The frame sits below the page header: bring it up, then the card is on screen.
      await scene.evaluate((el) => el.scrollIntoView())
      await expect(typed).toBeInViewport()
      await expect(hit).toBeInViewport()
    })

    test("/features/revision lists all of its chapter's captions under the frame", async ({ page }) => {
      await page.goto('/features/revision')
      const scene = page.locator('section.cs')
      await expect(scene).toHaveAttribute('data-frozen')
      const list = scene.locator('[data-caption-list]')
      for (const caption of REVISION_CAPTIONS) {
        await expect(list.getByText(caption, { exact: true })).toBeVisible()
      }
      // The caption on the stage (the poster's) is in the list: it is not read a second time.
      await expect(scene.locator('[data-cs="caps"]')).toHaveAttribute('aria-hidden', 'true')
    })

    test('/features/assistant shows the draft your assistant saved on its chat card', async ({ page }) => {
      await page.goto('/features/assistant')
      const scene = page.locator('section.cs')
      await expect(scene).toHaveAttribute('data-frozen')
      await expect(scene).toHaveAttribute('data-staged')
      await expect(scene).not.toHaveAttribute('data-pinned')
      // The assistant poster (52.25, FEATURES.assistant.poster): the chat is in front of the laptop
      // (its gate is live 46.8 to 52.95), the reply is typed (50.0 to 51.1) and the draft is shown
      // (51.5); the chat is hidden in the still layout, so this is the frozen frame.
      await expect(scene.locator('[data-cs="chat-gate"]')).toHaveClass(/\blive\b/)
      const draft = scene.locator('[data-cs="chat-draft"]')
      await expect(draft).toHaveClass(/\bon\b/)
      await expect(draft).toContainText('Catch-up: Normalisation quiz')
      await expect(draft).toContainText('waiting for you in Clasync')
      await expect(scene.locator('[data-cs="chat-reply-text"]')).toHaveText(
        'Mbarga Joel is at 6 of 30. He missed CA 1 and four check-ins. A catch-up test for him is saved as a draft. Nothing has gone to students.',
      )
      // The frame sits below the page header: bring it up, then the draft is on screen.
      await scene.evaluate((el) => el.scrollIntoView())
      await expect(draft).toBeInViewport()
    })

    test('/features/attendance shows the phone checked in and the count at 38, nothing pinned', async ({ page }) => {
      await page.goto('/features/attendance')
      const scene = page.locator('section.cs')
      await expect(scene).toHaveAttribute('data-frozen')
      await expect(scene).toHaveAttribute('data-staged')
      await expect(scene).not.toHaveAttribute('data-pinned')
      // The attendance poster (6.6, FEATURES.attendance.poster): the form has gone (5.4 to 5.7),
      // "Checked in" is up (5.6 to 6.0) and the count has rolled from 37 to 38 (5.7 to 6.2). The
      // still layout shows the form and 37, so this is the frozen frame.
      await expect(scene.getByText('Checked in', { exact: true })).toBeVisible()
      await expect(scene.locator('[data-cs="check-in-form"]')).toBeHidden()
      // The roll shows its second number, 38, fully inside its window (top edges level).
      const roll = scene.locator('[data-cs="count-roll"]')
      await expect(roll.locator('b').nth(1)).toHaveText('38')
      await expect
        .poll(() =>
          roll.evaluate((el) => {
            const box = (el.parentElement as HTMLElement).getBoundingClientRect()
            const here = (el.children[1] as HTMLElement).getBoundingClientRect()
            return Math.abs(here.top - box.top)
          }),
        )
        .toBeLessThan(1)
    })

    test('/features/tests shows question 4 answered and saved on her phone, nothing pinned', async ({ page }) => {
      await page.goto('/features/tests')
      const scene = page.locator('section.cs')
      await expect(scene).toHaveAttribute('data-frozen')
      await expect(scene).toHaveAttribute('data-staged')
      await expect(scene).not.toHaveAttribute('data-pinned')
      // The tests poster (13.55, FEATURES.tests.poster): the test runner is on question 4 (from
      // 12.15), she has picked "Second normal form" (13.15) and it is saved. The still layout
      // shows the check-in screen, so this is the frozen frame.
      await expect(scene.locator('[data-cs="test-app"]')).toHaveAttribute('data-view', 'q')
      const number = scene.locator('[data-cs="question-number"]')
      await expect(number).toHaveText('Question 4 of 10')
      await expect(number).toBeVisible()
      const picked = scene.locator('[data-cs="option"]').nth(1)
      await expect(picked).toHaveText('Second normal form')
      await expect(picked).toHaveClass(/\bsel\b/)
      await expect(scene.locator('[data-cs="sync"]')).toHaveClass(/\bshow\b/)
      await expect(scene.locator('[data-cs="sync-text"]')).toHaveText('Saved')
      // The frame sits below the page header: bring it up, then the question is on screen.
      await scene.evaluate((el) => el.scrollIntoView())
      await expectTestOnPhone(scene)
    })

    test('/features/marking shows her answer card with the suggested mark and your comment', async ({ page }) => {
      await page.goto('/features/marking')
      const scene = page.locator('section.cs')
      await expect(scene).toHaveAttribute('data-frozen')
      await expect(scene).toHaveAttribute('data-staged')
      await expect(scene).not.toHaveAttribute('data-pinned')
      // The marking poster (24.92, FEATURES.marking.poster): the answer card is in front of the
      // laptop (its gate is live 21.0 to 26.25), the suggested 2 / 3 is stamped on (23.1 to
      // 23.38) and the comment is fully typed (24.0 to 24.9); the card is hidden in the still
      // layout, so this is the frozen frame.
      await expect(scene.locator('[data-cs="answer-gate"]')).toHaveClass(/\blive\b/)
      const mark = scene.locator('[data-cs="suggestion"] b')
      await expect(mark).toHaveText('2 / 3')
      await expect(mark).toBeVisible()
      const comment = scene.locator('[data-cs="comment-typed"]')
      await expect(comment).toHaveText('Give an example next time you explain 2NF.')
      await expect(comment).toBeVisible()
      await expect(scene.locator('[data-cs="suggestion-chip"]')).toHaveText('Suggested')
    })
  })
})

/**
 * The home page's feature grid is under the sticky nav, where its scroll margin puts it: in view,
 * and its top in the band the nav covers (not thousands of px away in the pinned scene).
 */
async function expectGridUnderNav(page: Page) {
  const grid = page.locator('#features')
  await expect(grid.getByRole('heading', { level: 2, name: 'Everything a class needs.' })).toBeInViewport()
  await expect
    .poll(() => grid.evaluate((el) => Math.round(el.getBoundingClientRect().top)))
    .toBeGreaterThanOrEqual(0)
  await expect
    .poll(() => grid.evaluate((el) => Math.round(el.getBoundingClientRect().top)))
    .toBeLessThanOrEqual(150)
}

// The scene pins after the server's short still layout and grows the page by a few screens: the
// scroll position a hash or Back sets must land on the pinned page.
for (const viewport of [{ width: 1440, height: 900 }, PHONE]) {
  test.describe(`scroll position at ${viewport.width} px`, () => {
    test.use({ viewport })

    test('a full load of /#features shows the feature grid under the nav', async ({ page }) => {
      await page.goto('/#features')
      await expect(page.locator('section.cs')).toHaveAttribute('data-pinned')
      await expectGridUnderNav(page)
    })

    test('the Features breadcrumb on a feature page leads to the feature grid', async ({ page }) => {
      await page.goto('/features/ca')
      await expect(page.locator('section.cs')).toHaveAttribute('data-pinned')
      await page
        .getByRole('navigation', { name: 'Breadcrumb' })
        .getByRole('link', { name: 'Features', exact: true })
        .click()
      await expect(page).toHaveURL(/\/#features$/)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(HEADLINE.en)
      await expect(page.locator('section.cs')).toHaveAttribute('data-pinned')
      await expectGridUnderNav(page)
    })

    test('past the hero, the main heading stays for screen readers and the hidden links do not', async ({ page }) => {
      await page.goto('/')
      await expect(page.locator('section.cs')).toHaveAttribute('data-pinned')
      await page.evaluate(async () => {
        await document.fonts.ready
      })
      await page.locator('#features').evaluate((el) => el.scrollIntoView())
      await expectGridUnderNav(page)
      // The hero has faded out (visibility: hidden): its h1 opts back in, its links must not.
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(HEADLINE.en)
      await expect(page.getByRole('link', { name: 'Start as a lecturer' })).toHaveCount(0)
    })

    // The position is recorded by a click listener, at the moment the visitor leaves: Playwright
    // re-aligns a tile that is still rising into view before it clicks, which moves the page
    // after any earlier reading.
    test('Back from a feature page returns to where the visitor left the home page', async ({ page }) => {
      await page.goto('/')
      await expect(page.locator('section.cs')).toHaveAttribute('data-pinned')
      // Late fonts refresh the scene; let that happen before the position is read.
      await page.evaluate(async () => {
        await document.fonts.ready
      })
      await page.locator('#features').evaluate((el) => el.scrollIntoView())
      const tile = page.locator('#features a[href="/features/ca"]')
      await tile.scrollIntoViewIfNeeded()
      // Settled: on screen and past its reveal-on-scroll rise, so the click does not move the page.
      await expect(tile).toBeInViewport()
      await expect
        .poll(() => tile.evaluate((el) => el.closest('[data-reveal]')?.getAttribute('data-reveal') ?? null))
        .not.toBe('pending')
      await page.evaluate(() => {
        sessionStorage.removeItem('test-left-at')
        window.addEventListener('click', () => sessionStorage.setItem('test-left-at', String(window.scrollY)), {
          capture: true,
          once: true,
        })
      })

      await tile.click()
      await expect(page).toHaveURL(/\/features\/ca$/)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(FEATURE_PAGES.ca.title)
      await page.goBack()
      await expect(page).toHaveURL(/\/$/)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(HEADLINE.en)
      const leftAt = Number(await page.evaluate(() => sessionStorage.getItem('test-left-at')))
      expect(leftAt).toBeGreaterThan(viewport.height)
      await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - leftAt)).toBeLessThan(5)
    })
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

test.describe('questions, what is new and for schools', () => {
  test.use({ viewport: DESKTOP })

  const PAGES = [
    { path: '/questions', h1: 'Straight answers.' },
    { path: '/changelog', h1: "What's new" },
    { path: '/for-schools', h1: 'Bring your whole department.' },
  ]
  for (const { path, h1 } of PAGES) {
    test(`${path} has one main and its heading`, async ({ page }) => {
      await page.goto(path)
      await expect(page.locator('main')).toHaveCount(1)
      const heading = page.getByRole('heading', { level: 1 })
      await expect(heading).toHaveCount(1)
      await expect(heading).toHaveText(h1)
    })
  }

  test('/questions opens one answer at a time, the first at the start', async ({ page }) => {
    await page.goto('/questions')
    const marks = page.getByRole('button', { name: "Who can see my students' marks?" })
    const ai = page.getByRole('button', { name: 'Can the AI send anything to my students?' })
    await expect(marks).toHaveAttribute('aria-expanded', 'true')
    await expect(ai).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('#answer-marks p')).toBeVisible()
    await expect(page.locator('#answer-ai p')).toBeHidden()

    // Retries the click only if one before hydration was lost.
    await expect(async () => {
      if ((await ai.getAttribute('aria-expanded')) !== 'true') await ai.click()
      await expect(ai).toHaveAttribute('aria-expanded', 'true', { timeout: 1_000 })
    }).toPass({ timeout: 15_000 })
    await expect(marks).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('#answer-ai p')).toBeVisible()
    await expect(page.locator('#answer-marks p')).toBeHidden()

    // A click on the open one closes it.
    await ai.click()
    await expect(ai).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('#answer-ai p')).toBeHidden()
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('/questions shows all five answers', async ({ page }) => {
      await page.goto('/questions')
      for (const id of ['marks', 'ai', 'cheating', 'connection', 'install']) {
        await expect(page.locator(`#answer-${id} p`)).toBeVisible()
      }
    })
  })

  test('/changelog lists what shipped, with no roadmap', async ({ page }) => {
    await page.goto('/changelog')
    for (const title of ['Online classes', 'Catch-up tests', 'Timetable']) {
      await expect(page.getByRole('heading', { level: 2, name: title, exact: true })).toBeVisible()
    }
    await expect(page.locator('main')).not.toContainText(/Coming next|In testing|Planned/)
  })

  test('/for-schools has the email links', async ({ page }) => {
    await page.goto('/for-schools')
    await expect(page.locator('main a[href^="mailto:"]').first()).toBeVisible()
    await expect(page.locator('#contact a[href^="mailto:"]').first()).toBeVisible()
  })

  test.describe('phone, French', () => {
    test.use({ viewport: PHONE })

    for (const { path, h1 } of [
      { path: '/questions', h1: 'Réponses franches.' },
      { path: '/changelog', h1: 'Nouveautés' },
      { path: '/for-schools', h1: 'Équipez tout votre département.' },
    ]) {
      test(`${path} never scrolls sideways`, async ({ page, context, baseURL }) => {
        await context.addCookies([{ name: 'NEXT_LOCALE', value: 'fr', url: baseURL! }])
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1)
        await expectNoHorizontalScroll(page)
      })
    }
  })
})
