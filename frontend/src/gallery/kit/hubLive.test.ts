import { describe, expect, it, vi } from 'vitest'
import { FOCUS_S } from './timer'
import { sharedTimer } from './hubLive'

describe('the shared focus timer', () => {
  it('shows what the app says and asks the app to change it, so only one timer runs', () => {
    const act = { toggle: vi.fn(), reset: vi.fn() }
    const t = sharedTimer()
    const seen = vi.fn()
    t.subscribe(seen)
    expect(t.get()).toEqual({ running: false, leftS: FOCUS_S, what: null })
    t.set({ running: true, leftS: 90, what: 'x' }, act)
    expect(t.get()).toEqual({ running: true, leftS: 90, what: 'x' })
    t.set({ running: true, leftS: 90, what: 'x' }, act)
    expect(seen).toHaveBeenCalledTimes(1)
    t.start() // already running
    expect(act.toggle).not.toHaveBeenCalled()
    t.pause()
    expect(act.toggle).toHaveBeenCalledTimes(1)
    t.reset()
    expect(act.reset).toHaveBeenCalledTimes(1)
    // Nothing changed here until the app says so.
    expect(t.get().running).toBe(true)
  })
})
