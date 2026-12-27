import { afterEach, describe, expect, it, vi } from 'vitest'
import { WHATSAPP_TOPIC } from '@/server/whatsapp/events'
import { asError, bossErrorReporter, isDroppedConnection, jobIdFor, OUTAGE_THRESHOLD, OUTAGE_WINDOW_MS, QUEUES } from './boss'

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

describe('isDroppedConnection', () => {
  it('recognises a connection the database closed or refused (CLASYNC-1J, CLASYNC-1K)', () => {
    expect(isDroppedConnection(new Error('Connection terminated unexpectedly'))).toBe(true)
    expect(isDroppedConnection({ message: 'Connection terminated due to connection timeout (Queue: whatsapp, Worker: w1)' })).toBe(true)
    expect(isDroppedConnection(Object.assign(new Error('connect ECONNREFUSED 10.0.0.1:5432'), { code: 'ECONNREFUSED' }))).toBe(true)
    expect(isDroppedConnection(Object.assign(new Error('terminating connection due to administrator command'), { code: '57P01' }))).toBe(true)
  })

  it("recognises pg-pool's connection timeout, bare or as pg-boss's copy (CLASYNC-1Y, CLASYNC-1Z, CLASYNC-20)", () => {
    expect(isDroppedConnection(new Error('timeout exceeded when trying to connect'))).toBe(true)
    expect(isDroppedConnection({ message: 'timeout exceeded when trying to connect (Queue: assignment-marking, Worker: w1)' })).toBe(true)
  })

  it('leaves any other error alone', () => {
    expect(isDroppedConnection(new Error('relation "pgboss.job" does not exist'))).toBe(false)
    expect(isDroppedConnection(Object.assign(new Error('duplicate key'), { code: '23505' }))).toBe(false)
    expect(isDroppedConnection('Connection terminated unexpectedly')).toBe(false)
    expect(isDroppedConnection(null)).toBe(false)
  })
})

describe('bossErrorReporter', () => {
  afterEach(() => vi.restoreAllMocks())

  function spies() {
    return {
      error: vi.spyOn(console, 'error').mockImplementation(() => {}),
      warn: vi.spyOn(console, 'warn').mockImplementation(() => {}),
    }
  }

  it('only warns when the database drops a connection, so a restart stays out of Sentry', () => {
    const { error, warn } = spies()
    bossErrorReporter(() => 0)(new Error('Connection terminated unexpectedly'))
    expect(error).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledOnce()
  })

  it('reports any other pg-boss error at once', () => {
    const { error, warn } = spies()
    bossErrorReporter(() => 0)({ message: 'relation "pgboss.job" does not exist', stack: 'Error: relation' })
    expect(warn).not.toHaveBeenCalled()
    expect(error).toHaveBeenCalledWith('[jobs] pg-boss error', expect.any(Error))
  })

  it('reports once when dropped connections keep coming, then counts afresh', () => {
    const { error } = spies()
    let time = 0
    const report = bossErrorReporter(() => time)
    const drop = () => report(new Error('Connection terminated unexpectedly'))
    for (let i = 1; i < OUTAGE_THRESHOLD; i++, time += 1000) drop()
    expect(error).not.toHaveBeenCalled()
    drop()
    expect(error).toHaveBeenCalledOnce()
    expect(error.mock.calls[0][1]).toBeInstanceOf(Error)
    for (let i = 1; i < OUTAGE_THRESHOLD; i++, time += 1000) drop()
    expect(error).toHaveBeenCalledOnce()
  })

  it('counts connection timeouts towards an outage, so a lasting one is still reported', () => {
    const { error, warn } = spies()
    const report = bossErrorReporter(() => 0)
    const timeout = { message: 'timeout exceeded when trying to connect (Queue: whatsapp, Worker: w1)' }
    for (let i = 1; i < OUTAGE_THRESHOLD; i++) report(timeout)
    expect(error).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledTimes(OUTAGE_THRESHOLD - 1)
    report(timeout)
    expect(error).toHaveBeenCalledOnce()
    expect(error.mock.calls[0][0]).toContain('has stayed unreachable')
  })

  it('forgets dropped connections older than the window', () => {
    const { error } = spies()
    let time = 0
    const report = bossErrorReporter(() => time)
    for (let i = 0; i < OUTAGE_THRESHOLD * 3; i++) {
      report(new Error('Connection terminated unexpectedly'))
      time += OUTAGE_WINDOW_MS / (OUTAGE_THRESHOLD - 2)
    }
    expect(error).not.toHaveBeenCalled()
  })
})
