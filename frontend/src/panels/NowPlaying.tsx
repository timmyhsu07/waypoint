import { useEffect, useState } from 'react'
import type { SpotifyState } from '../api'
import { mmss, positionNow, progress } from './spotify'
import type { SpotifyAction } from './useSpotify'

/** Ticks every second while a track plays, so the time and bar move between polls. */
function useSecond(running: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!running) return
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [running])
  return now
}

export function NowPlaying({ st, press }: { st: SpotifyState | null; press: (a: SpotifyAction) => void }) {
  const now = useSecond(st?.state === 'playing')
  if (st === null) return <div className="sb k">Loading</div>
  if (st.state === 'unknown') return <div className="sb k">No word from Hammerspoon yet</div>
  if (!st.installed) return <div className="sb k">Spotify not found</div>
  const open = (
    <button className="inv sp-open" onClick={() => press('open')}>
      Open Spotify ›
    </button>
  )
  if (st.state === 'closed') {
    return (
      <div className="sb">
        <div className="sp-btns" style={{ marginTop: 0 }}>
          <span className="k">Spotify is closed</span>
          {open}
        </div>
      </div>
    )
  }
  const dur = st.duration_s ?? 0
  const pos = positionNow(st, now)
  const playing = st.state === 'playing'
  const sub = [st.artist, st.album].filter(Boolean).join(' · ')
  return (
    <div className="sb">
      <div className="sp-title">{st.title ?? 'Nothing queued'}</div>
      {sub ? <div className="k sp-sub">{sub}</div> : null}
      {dur > 0 ? (
        <div className="sp-line">
          <span className="v">{mmss(pos)}</span>
          <span
            className="bar"
            role="progressbar"
            aria-label="Song progress"
            aria-valuemin={0}
            aria-valuemax={Math.round(dur)}
            aria-valuenow={Math.round(pos)}
            aria-valuetext={`${mmss(pos)} of ${mmss(dur)}`}
          >
            [{progress(pos, dur)}]
          </span>
          <span className="k">{mmss(dur)}</span>
        </div>
      ) : null}
      <div className="sp-btns">
        <button className="tbtn" aria-label="Previous track" onClick={() => press('prev')}>
          |◀
        </button>
        <button
          className="tbtn"
          aria-label={playing ? 'Pause' : 'Play'}
          style={{ minWidth: 36 }}
          onClick={() => press('toggle')}
        >
          {playing ? '❚❚' : '▶'}
        </button>
        <button className="tbtn" aria-label="Next track" onClick={() => press('next')}>
          ▶|
        </button>
        {open}
      </div>
    </div>
  )
}
