import { QUESTION_COUNT, QUESTIONS } from '../stage/data'

/** A message lookup under `site.scene` (next-intl's `t`, prefixed), with ICU values. */
export type Translate = (key: string, values?: Record<string, string | number>) => string

export type QuestionText = Readonly<{ number: string; text: string; options: readonly string[] }>

/**
 * Translated strings that `applyState` writes while the timeline plays (a string that changes with
 * the moment, or a number inside a sentence). Built once per locale in class-scene.tsx, so a
 * change of language restarts the engine with the new strings. Later chapters add their part.
 */
export type SceneText = Readonly<{
  test: Readonly<{
    /** Questions 4 and 5 on her phone (QUESTIONS). */
    questions: readonly QuestionText[]
    saved: string
    savedOffline: string
    next: string
    handIn: string
    status: Readonly<Record<'waiting' | 'working' | 'away' | 'handedIn', string>>
    /** "n / 10" for n = 0 to 10 answered, on the laptop's live view. */
    answers: readonly string[]
    net: Readonly<Record<'offline' | 'back' | 'exit', string>>
  }>
}>

const OPTION_KEYS = ['o1', 'o2', 'o3', 'o4'] as const

export function buildSceneText(tr: Translate): SceneText {
  const question = (n: number, key: string): QuestionText => ({
    number: tr('test.phone.question.number', { n, total: QUESTION_COUNT }),
    text: tr(`test.phone.question.${key}.text`),
    options: OPTION_KEYS.map((o) => tr(`test.phone.question.${key}.${o}`)),
  })
  return {
    test: {
      questions: QUESTIONS.map((q) => question(q.n, q.key)),
      saved: tr('test.phone.question.saved'),
      savedOffline: tr('test.phone.question.savedOffline'),
      next: tr('test.phone.question.next'),
      handIn: tr('test.phone.question.handIn'),
      status: {
        waiting: tr('test.laptop.status.waiting'),
        working: tr('test.laptop.status.working'),
        away: tr('test.laptop.status.away'),
        handedIn: tr('test.laptop.status.handedIn'),
      },
      answers: Array.from({ length: QUESTION_COUNT + 1 }, (_, answered) =>
        tr('test.laptop.answersOf', { answered, total: QUESTION_COUNT }),
      ),
      net: {
        offline: tr('test.phone.net.offline'),
        back: tr('test.phone.net.back'),
        exit: tr('test.phone.net.exit'),
      },
    },
  }
}
