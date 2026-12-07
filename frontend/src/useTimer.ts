import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getSettings, putSetting } from './api'
import { post } from './shell'
import { IDLE, pause, reset, start, tick, timerFrom, type Timer, type TimerTask } from './timer'

const KEY = 'timer'

/**
 * O10: the footer timer, saved in the settings key `timer` on each change. Hammerspoon gets the end time (or a
 * cancel) so it can notify when the timer ends, even with Waypoint closed; `onDone` runs when the page sees the
 * end itself.
 */
export function useTimer(onDone: () => void): {
  timer: Timer
  now: number
  toggle: () => void
  reset: () => void
  startTask: (task: TimerTask) => void
} {
  const [timer, setTimer] = useState<Timer>(IDLE)
  const [now, setNow] = useState(() => Date.now())
  // The timer as last set, so the actions below stay the same functions from render to render.
  const latest = useRef<Timer>(IDLE)

  const save = useCallback((t: Timer, tellShell: boolean) => {
    latest.current = t
    setTimer(t)
    putSetting(KEY, t).catch(() => {})
    if (tellShell) post({ type: 'timer', ends_ms: t.state === 'running' ? t.ends_ms : null })
  }, [])

  // The saved timer; a running one tells Hammerspoon its end again (a Hammerspoon reload forgets it).
  useEffect(() => {
    getSettings()
      .then((s) => {
        const t = timerFrom(s[KEY], Date.now())
        latest.current = t
        setTimer(t)
        if (t.state === 'running') post({ type: 'timer', ends_ms: t.ends_ms })
      })
      .catch(() => {})
  }, [])

  // Each second while running. At the end Hammerspoon notifies on its own, so the shell hears no cancel.
  useEffect(() => {
    if (timer.state !== 'running') return
    const id = window.setInterval(() => {
      const n = Date.now()
      setNow(n)
      const next = tick(timer, n)
      if (next !== timer) {
        save(next, false)
        onDone()
      }
    }, 1000)
    return () => window.clearInterval(id)
  }, [timer, save, onDone])

  const actions = useMemo(
    () => ({
      toggle: () => {
        const t = latest.current
        save(t.state === 'running' ? pause(t, Date.now()) : start(t, Date.now()), true)
      },
      reset: () => save(reset(latest.current), true),
      startTask: (task: TimerTask) => save(start(latest.current, Date.now(), task), true),
    }),
    [save],
  )
  return { timer, now, ...actions }
}
