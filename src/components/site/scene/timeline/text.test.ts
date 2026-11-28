import { describe, expect, it } from 'vitest'
import en from '../../../../../messages/en.json'
import fr from '../../../../../messages/fr.json'
import { buildSceneText, type Translate } from './text'

/** Either message file: only the shape the stand-in walks. */
type Messages = { site: { scene: object } }

/** A stand-in for next-intl: looks the key up under site.scene and fills {placeholders}. */
function translator(messages: Messages): Translate {
  return (key, values = {}) => {
    const found = key.split('.').reduce<unknown>(
      (node, part) => (node as Record<string, unknown> | undefined)?.[part],
      messages.site.scene,
    )
    if (typeof found !== 'string') throw new Error(`missing message site.scene.${key}`)
    // {name}, {name, number} and {name, number, ::.0} (one decimal place), without the locale.
    return found.replace(/\{(\w+)(, number(, ::\.0)?)?\}/g, (_, name: string, _number, oneDecimal) =>
      oneDecimal ? Number(values[name]).toFixed(1) : String(values[name]),
    )
  }
}

describe('buildSceneText', () => {
  it('finds every string the test chapter writes, in English', () => {
    const { test } = buildSceneText(translator(en))
    expect(test.questions.map((q) => q.number)).toEqual(['Question 4 of 10', 'Question 5 of 10'])
    expect(test.questions[0].options).toHaveLength(4)
    expect(test.questions[0].options[1]).toBe('Second normal form')
    expect(test.questions[1].options[2]).toBe('Primary key')
    expect(test.saved).toBe('Saved')
    expect(test.handIn).toBe('Hand in')
    expect(test.status.away).toBe('Away')
    expect(test.answers).toHaveLength(11)
    expect(test.answers[0]).toBe('0 / 10')
    expect(test.answers[10]).toBe('10 / 10')
    expect(test.net.back).toBe('Back online. Everything is saved.')
  })

  it('finds every string the marking chapter writes, in English', () => {
    const { marking } = buildSceneText(translator(en))
    expect(marking.progress).toEqual(['9 of 38 confirmed', '10 of 38 confirmed'])
    expect(marking.confirm).toBe('Confirm 2')
    expect(marking.cardConfirm).toBe('Confirm 2')
    expect(marking.student).toBe('Student 12')
    expect(marking.comment).toBe('Give an example next time you explain 2NF.')
    expect(marking.confirmedByYou).toBe('Confirmed by you')
    expect(marking.release.told).toBe('38 students told by email, WhatsApp and notification.')
    expect(marking.notification).toBe('Clasync: your result for Normalisation quiz is out. Tap to see it.')
  })

  it('finds every string the CA chapter writes, in English', () => {
    const { ca } = buildSceneText(translator(en))
    // Every half mark from 15.5 to 24.5.
    expect(ca.totals).toHaveLength(19)
    expect(ca.totals[0]).toBe('15.5')
    expect(ca.totals[1]).toBe('16.0')
    expect(ca.totals[16]).toBe('23.5')
    expect(ca.totals[18]).toBe('24.5')
    expect(ca.tests).toEqual(['0 / 10', '8 / 10'])
    expect(ca.participation).toEqual(['3 / 5', '4 / 5'])
    expect(ca.pending).toBe('CA 1 not released yet')
    expect(ca.counted).toBe('CA 1: 16 / 20, counted as 8 of 10')
    expect(ca.export).toBe('Export to Excel')
    expect(ca.exported).toBe('Exported')
  })

  it('finds every string the revision chapter writes, in English', () => {
    const { revision } = buildSceneText(translator(en))
    expect(revision.turn).toBe('Turn into practice')
    expect(revision.turned).toBe('In revision: 10 questions')
    expect(revision.search).toBe('partial dependency')
  })

  it('finds every string the assistant chapter writes, in English', () => {
    const { assistant } = buildSceneText(translator(en))
    expect(assistant.prompt).toBe('Who is slipping in Database Systems? Draft a catch-up test for them.')
    expect(assistant.reply.startsWith('Mbarga Joel is at 6 of 30.')).toBe(true)
    expect(assistant.start).toBe('Start catch-up')
    expect(assistant.started).toBe('Started')
    expect(assistant.draftNote).toBe('Draft from your assistant · 10 questions · only Mbarga Joel')
    expect(assistant.startedNote).toBe('Started by you · 10 questions · only Mbarga Joel sees it')
  })

  it('finds them in French too', () => {
    const { test } = buildSceneText(translator(fr))
    expect(test.questions[0].number).toBe('Question 4 sur 10')
    expect(test.next).toBe('Suivante')
    expect(test.status.working).toBe('Compose')
    const { marking } = buildSceneText(translator(fr))
    expect(marking.student).toBe('Étudiant 12')
    expect(marking.comment).toBe('Donnez un exemple la prochaine fois que vous expliquez la 2FN.')
    const { ca } = buildSceneText(translator(fr))
    expect(ca.counted).toBe('CC 1 : 16 / 20, compté 8 sur 10')
    expect(ca.export).toBe('Exporter vers Excel')
    const { revision } = buildSceneText(translator(fr))
    expect(revision.search).toBe('dépendance partielle')
    const { assistant } = buildSceneText(translator(fr))
    expect(assistant.prompt).toBe('Qui décroche en Bases de données ? Rédigez un test de rattrapage pour eux.')
    expect(assistant.started).toBe('Lancé')
  })
})
