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
    return found.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name]))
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

  it('finds them in French too', () => {
    const { test } = buildSceneText(translator(fr))
    expect(test.questions[0].number).toBe('Question 4 sur 10')
    expect(test.next).toBe('Suivante')
    expect(test.status.working).toBe('Compose')
    const { marking } = buildSceneText(translator(fr))
    expect(marking.student).toBe('Étudiant 12')
    expect(marking.comment).toBe('Donnez un exemple la prochaine fois que vous expliquez la 2FN.')
  })
})
