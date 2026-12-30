// What Spotify plays, in the popup, with previous, play or pause, and next. Cmd-[, Cmd-P and Cmd-] do the same.

import { useEffect, useState } from 'react'
import type { SpotifyState } from '../api'
import { mmss, positionNow } from '../panels/spotify'
import type { SpotifyAction } from '../panels/useSpotify'

export type SongControl = { st: SpotifyState | null; press: (a: SpotifyAction) => void }
/** The song keys: Cmd with [, P and ]. */
export function songKey(e: { key: string; metaKey: boolean; ctrlKey: boolean; altKey: boolean }): SpotifyAction | null {
  if (!e.metaKey || e.ctrlKey || e.altKey) return null
  return ({ '[': 'prev', p: 'toggle', P: 'toggle', ']': 'next' } as Record<string, SpotifyAction>)[e.key] ?? null
}

const SHAPES = { prev: 'M3 3h2v10H3zM13 3v10L6 8z', next: 'M11 3h2v10h-2zM3 3v10l7-5z', play: 'M4 2.5v11L13 8z', pause: 'M4 3h3v10H4zM9 3h3v10H9z' }

export function Song({ song: { st, press }, line }: { song: SongControl; line?: boolean }) {
  const playing = st?.state === 'playing'
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [playing])
  const title = st && st.state !== 'unknown' ? st.title : null
  const closed = st?.state === 'closed'
  const pos = st ? positionNow(st, Math.max(now, st.state === 'unknown' ? 0 : st.at_ms)) : 0
  const length = st && st.state !== 'unknown' ? (st.duration_s ?? 0) : 0
  const button = (a: SpotifyAction, shape: keyof typeof SHAPES, label: string, key: string) => (
    // The search field keeps the focus, so typing goes on after a click.
    <button type="button" tabIndex={-1} aria-label={label} title={`${label}, ⌘${key}`} disabled={!title} onMouseDown={(e) => e.preventDefault()} onClick={() => press(a)}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d={SHAPES[shape]} /></svg>
    </button>
  )
  return (
    <div className={line ? 'song song-line' : 'song'} role="group" aria-label="Now playing">
      <p className="song-what">
        <b>{title ?? (closed ? 'Spotify is closed' : 'Nothing playing')}</b>
        {title && st && st.state !== 'unknown' && st.artist ? <span>{st.artist}</span> : null}
      </p>
      {title && length > 0 ? (
        <p className="song-time">
          <span>{mmss(pos)}</span>
          <i aria-hidden="true"><i style={{ width: `${(100 * pos) / length}%` }} /></i>
          <span>{mmss(length)}</span>
        </p>
      ) : null}
      <div className="song-keys">
        {closed ? (
          <button type="button" className="song-open" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => press('open')}>Open Spotify</button>
        ) : (
          <>
            {button('prev', 'prev', 'Previous song', '[')}
            {button('toggle', playing ? 'pause' : 'play', playing ? 'Pause' : 'Play', 'P')}
            {button('next', 'next', 'Next song', ']')}
          </>
        )}
      </div>
    </div>
  )
}
