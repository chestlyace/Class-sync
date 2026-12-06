import { describe, expect, it } from 'vitest'
import { WHATSAPP_TOPIC } from '@/server/whatsapp/events'
import { asError, jobIdFor, QUEUES } from './boss'

describe('asError', () => {
  it("rebuilds pg-boss's plain copy of a worker error as a real Error with its message and stack (CLASYNC-1H)", () => {
    const copy = {
      message: 'Connection terminated due to connection timeout (Queue: whatsapp, Worker: w1)',
      stack: 'Error: Connection terminated due to connection timeout\n    at /app/node_modules/pg-pool/index.js:43:11',
      queue: 'whatsapp',
      worker: 'w1',
    }
    const error = asError(copy)
    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe(copy.message)
    expect(error.stack).toBe(copy.stack)
    expect(String(error)).not.toContain('[object Object]')
  })

  it('keeps a real Error as it is, and makes something readable of anything else', () => {
    const real = new Error('boom')
    expect(asError(real)).toBe(real)
    expect(asError('plain text').message).toBe('plain text')
    expect(asError(null).message).toBe('null')
  })
})

describe('jobIdFor', () => {
  it('gives the same UUID for the same queue and key, a different one otherwise', () => {
    const a = jobIdFor('class-notices', 'k1')
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(jobIdFor('class-notices', 'k1')).toBe(a)
    expect(jobIdFor('class-notices', 'k2')).not.toBe(a)
    expect(jobIdFor('assignment-marking', 'k1')).not.toBe(a)
  })
})

describe('QUEUES', () => {
  it('holds a retrying queue for WhatsApp events, kept no more than an hour past their time', () => {
    expect(QUEUES[WHATSAPP_TOPIC]).toMatchObject({ retryLimit: 5, retentionSeconds: 3600 })
  })
})
