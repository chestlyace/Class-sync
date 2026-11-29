import {
  CA_PARTS,
  CA_TOTAL,
  CONFIRMED_AFTER,
  CONFIRMED_BEFORE,
  HERE,
  QUESTION_COUNT,
  QUESTIONS,
  STUDENT_NUMBER,
  SUGGESTED_MARK,
} from '../stage/data'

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
  marking: Readonly<{
    /** "9 of 38 confirmed", then "10 of 38 confirmed" once hers is. */
    progress: readonly [before: string, after: string]
    /** The laptop's marking view: "Confirm 2", then "Confirmed". */
    confirm: string
    confirmed: string
    /** The answer card: whose answer ("Your answer" on her phone, "Student 12" on the laptop). */
    yourAnswer: string
    student: string
    /** The lecturer's comment, typed into the card. */
    comment: string
    cardConfirm: string
    cardConfirmed: string
    suggested: string
    confirmedByYou: string
    release: Readonly<Record<'button' | 'released' | 'waiting' | 'told', string>>
    /** The notification on her phone when the results are out. */
    notification: string
  }>
  ca: Readonly<{
    /** Her CA total, every half mark from CA_TOTAL.before to CA_TOTAL.plus ("15.5" ... "24.5"). */
    totals: readonly string[]
    /** Her Tests line: "0 / 10", then "8 / 10" once her mark lands; its note, before and after. */
    tests: readonly [before: string, after: string]
    pending: string
    counted: string
    /** Her Participation line: "3 / 5", then "4 / 5" after the tap. */
    participation: readonly [before: string, after: string]
    /** The laptop's export button: "Export to Excel", then "Exported". */
    export: string
    exported: string
  }>
  revision: Readonly<{
    /** The laptop's button: "Turn into practice", then "In revision: 10 questions". */
    turn: string
    turned: string
    /** What the student types into the search on her notes (the words it finds in them). */
    search: string
  }>
  assistant: Readonly<{
    /** What the lecturer asks, and the assistant's reply, typed into the chat. */
    prompt: string
    reply: string
    /** The draft on the laptop: "Start catch-up", then "Started", and its note before and after. */
    start: string
    started: string
    draftNote: string
    startedNote: string
  }>
}>

/** The options of a question on her phone (keys under each question in the message files). */
export const OPTION_KEYS = ['o1', 'o2', 'o3', 'o4'] as const

/** Her CA totals, every half mark from CA_TOTAL.before to CA_TOTAL.plus (SceneText `ca.totals`). */
export function caTotalSteps(): number[] {
  const count = Math.round((CA_TOTAL.plus - CA_TOTAL.before) * 2) + 1
  return Array.from({ length: count }, (_, i) => CA_TOTAL.before + i / 2)
}

export function buildSceneText(tr: Translate): SceneText {
  const score = (value: number, max: number) => tr('shared.score', { value, max })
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
    marking: {
      progress: [
        tr('marking.laptop.mark.progress', { count: CONFIRMED_BEFORE, total: HERE }),
        tr('marking.laptop.mark.progress', { count: CONFIRMED_AFTER, total: HERE }),
      ],
      confirm: tr('marking.laptop.mark.confirm', { mark: SUGGESTED_MARK }),
      confirmed: tr('marking.laptop.mark.confirmed'),
      yourAnswer: tr('marking.laptop.card.yourAnswer'),
      student: tr('marking.laptop.card.student', { n: STUDENT_NUMBER }),
      comment: tr('marking.laptop.card.comment'),
      cardConfirm: tr('marking.laptop.card.confirm', { mark: SUGGESTED_MARK }),
      cardConfirmed: tr('marking.laptop.card.confirmed'),
      suggested: tr('marking.laptop.card.suggested'),
      confirmedByYou: tr('marking.laptop.card.confirmedByYou'),
      release: {
        button: tr('marking.laptop.release.button'),
        released: tr('marking.laptop.release.released'),
        waiting: tr('marking.laptop.release.waiting'),
        told: tr('marking.laptop.release.told'),
      },
      notification: tr('marking.phone.notification'),
    },
    ca: {
      totals: caTotalSteps().map((total) => tr('ca.card.value', { total })),
      tests: [score(CA_PARTS.tests.before, CA_PARTS.tests.max), score(CA_PARTS.tests.after, CA_PARTS.tests.max)],
      pending: tr('ca.card.tests.pending'),
      counted: tr('ca.card.tests.counted'),
      participation: [
        score(CA_PARTS.participation.before, CA_PARTS.participation.max),
        score(CA_PARTS.participation.after, CA_PARTS.participation.max),
      ],
      export: tr('ca.laptop.export'),
      exported: tr('ca.laptop.exported'),
    },
    revision: {
      turn: tr('revision.laptop.turn'),
      turned: tr('revision.laptop.done'),
      search: tr('revision.notes.excerptHit'),
    },
    assistant: {
      prompt: tr('assistant.chat.prompt'),
      reply: tr('assistant.chat.reply'),
      start: tr('assistant.laptop.catchUp.start'),
      started: tr('assistant.laptop.catchUp.started'),
      draftNote: tr('assistant.laptop.catchUp.draftNote'),
      startedNote: tr('assistant.laptop.catchUp.startedNote'),
    },
  }
}
