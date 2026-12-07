import { useEffect, useRef, useState } from 'react'
import { getSpotify, type SpotifyState } from '../api'
import { post, type ShellMessage } from '../shell'
import { askRefresh } from './spotify'

/** Looks again this often while the panel is shown; Hammerspoon pushes each change as it happens. */
const POLL_MS = 3_000
/** After a button, look sooner than the next poll. */
const AFTER_PRESS_MS = 700

export type SpotifyAction = Extract<ShellMessage, { type: 'spotify' }>['action']

/**
 * O14: what Spotify plays, from GET /api/spotify, while `on` (the Map is shown and the panel is on). When the
 * backend knows nothing (before Hammerspoon's first push, or after a restart) it asks for a refresh, once each time.
 */
export function useSpotify(on: boolean): { st: SpotifyState | null; press: (a: SpotifyAction) => void } {
  const [st, setSt] = useState<SpotifyState | null>(null)
  const asked = useRef(false)
  const soon = useRef<number | undefined>(undefined)

  const load = () => {
    getSpotify()
      .then((s) => {
        setSt(s)
        const r = askRefresh(s, asked.current)
        asked.current = r.asked
        if (r.refresh) post({ type: 'spotify', action: 'refresh' })
      })
      .catch(() => {})
  }

  useEffect(() => {
    if (!on) return
    load()
    const t = window.setInterval(load, POLL_MS)
    return () => {
      window.clearInterval(t)
      window.clearTimeout(soon.current)
    }
  }, [on])

  const press = (action: SpotifyAction) => {
    post({ type: 'spotify', action })
    window.clearTimeout(soon.current)
    soon.current = window.setTimeout(load, AFTER_PRESS_MS)
  }
  return { st, press }
}
