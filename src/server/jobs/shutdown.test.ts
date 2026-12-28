import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { exitOnSigterm } from './shutdown'

describe('exitOnSigterm', () => {
  const exit = vi.fn()
  let onSigterm: () => void

  function start(stop: () => Promise<void>) {
    vi.spyOn(process, 'on').mockImplementation(((_signal: string, listener: () => void) => {
      onSigterm = listener
      return process
    }) as typeof process.on)
    exitOnSigterm({ stop })
  }

  beforeEach(() => {
    vi.useFakeTimers()
    exit.mockReset()
    vi.spyOn(process, 'exit').mockImplementation(exit as unknown as typeof process.exit)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('waits for running jobs before exiting', async () => {
    start(() => new Promise((resolve) => setTimeout(resolve, 15_000)))
    onSigterm()
    await vi.advanceTimersByTimeAsync(14_999)
    expect(exit).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(exit).toHaveBeenCalledWith(143)
  })

  it('gives page requests 10 seconds when no job is running', async () => {
    start(async () => {})
    onSigterm()
    await vi.advanceTimersByTimeAsync(9_999)
    expect(exit).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(exit).toHaveBeenCalledWith(143)
  })

  it('still exits when pg-boss cannot stop', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    start(async () => {
      throw new Error('database unreachable')
    })
    onSigterm()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(logged).toHaveBeenCalledOnce()
    expect(exit).toHaveBeenCalledWith(143)
  })
})
