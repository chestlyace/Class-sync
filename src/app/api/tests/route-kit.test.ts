import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/server/core/errors'
import { handleJson, readJson } from './route-kit'

const URL_ = 'https://clasync.test/api/tests/attempts/a1/sync'

function post(body: BodyInit | null): Request {
  return new Request(URL_, {
    method: 'POST',
    headers: { origin: 'https://clasync.test', 'content-type': 'application/json' },
    body,
    // Needed by Node for a stream body.
    ...(body instanceof ReadableStream ? { duplex: 'half' } : {}),
  } as RequestInit)
}

/** A body the client stopped sending part-way, as Node reports it when the phone hangs up. */
function cutOffBody(): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"deviceId":"d1","answ'))
      controller.error(Object.assign(new Error('aborted'), { code: 'ECONNRESET' }))
    },
  })
}

afterEach(() => vi.restoreAllMocks())

describe('readJson', () => {
  it('reads a JSON body, and blank as undefined', async () => {
    await expect(readJson(post('{"a":1}'))).resolves.toEqual({ a: 1 })
    await expect(readJson(post('  '))).resolves.toBeUndefined()
  })

  it('refuses a body that is not JSON', async () => {
    await expect(readJson(post('{nope'))).rejects.toMatchObject({ code: 'VALIDATION', details: { fields: ['body'] } })
  })

  it('treats a body cut off by the client as invalid input, not a server failure (CLASYNC-1D)', async () => {
    await expect(readJson(post(cutOffBody()))).rejects.toBeInstanceOf(AppError)
    await expect(readJson(post(cutOffBody()))).rejects.toMatchObject({ code: 'VALIDATION', details: { fields: ['body'] } })
  })
})

describe('handleJson', () => {
  it('answers a cut-off body with a quiet 400 and logs nothing', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const request = post(cutOffBody())
    const res = await handleJson(request, 'tests/sync', async () => readJson(request))
    expect(res.status).toBe(400)
    await expect(res.json()).resolves.toMatchObject({ ok: false, code: 'VALIDATION' })
    expect(log).not.toHaveBeenCalled()
  })

  it("logs an unexpected error's name and code, never its message", async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const failure = Object.assign(new Error('insert failed: answer "Paris is the capital"'), { code: '23505' })
    const res = await handleJson(post('{}'), 'tests/hand-in', async () => {
      throw failure
    })
    expect(res.status).toBe(500)
    await expect(res.json()).resolves.toEqual({ ok: false, code: 'INTERNAL' })
    expect(log).toHaveBeenCalledWith('[tests/hand-in] unexpected error', 'Error', '23505')
    expect(JSON.stringify(log.mock.calls)).not.toContain('Paris')
  })

  it('says when an unexpected error has no usable code', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    await handleJson(post('{}'), 'tests/sync', async () => {
      throw new TypeError('x')
    })
    expect(log).toHaveBeenCalledWith('[tests/sync] unexpected error', 'TypeError', 'no code')
  })

  it('refuses a request from another site before reading anything', async () => {
    const request = new Request(URL_, { method: 'POST', headers: { origin: 'https://evil.test' }, body: '{}' })
    const fn = vi.fn()
    const res = await handleJson(request, 'tests/sync', fn)
    expect(res.status).toBe(403)
    expect(fn).not.toHaveBeenCalled()
  })
})
