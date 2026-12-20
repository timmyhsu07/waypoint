// Topographic: small shared pieces (to do rows, the urgent marker, a section heading, now playing).

import type { ReactNode } from 'react'
import { asciiBar } from '../../demo'
import type { Demo } from '../../useDemo'

export type Todo = Demo['view']['todos'][number]

/** Urgent is a diamond (shape) plus a spoken label, never color alone. */
export function Urgent() {
  return <span className="tp-urg" role="img" aria-label="Urgent" />
}

export function TodoRow({ t, onToggle, showWs = true }: { t: Todo; onToggle: (id: string) => void; showWs?: boolean }) {
  return (
    <li className={`tp-todo${t.done ? ' is-done' : ''}`}>
      <button type="button" className="tp-check" aria-pressed={t.done} onClick={() => onToggle(t.id)}>
        <span className="tp-box" aria-hidden="true" />
        <span className="tp-todo-text">{t.text}</span>
        <span className="tp-sr">{t.done ? ', done' : ''}</span>
      </button>
      {t.urgent && !t.done && <Urgent />}
      {showWs && <span className="tp-todo-ws">{t.wsName}</span>}
      <span className="tp-todo-when">{t.when}</span>
    </li>
  )
}

export function Section({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`tp-panel ${className ?? ''}`} aria-label={title}>
      <header className="tp-panel-head">
        <h2>{title}</h2>
        {aside !== undefined && <div className="tp-panel-aside">{aside}</div>}
      </header>
      {children}
    </section>
  )
}

export function NowPlaying({ d, className }: { d: Demo; className?: string }) {
  const np = d.view.nowPlaying
  return (
    <section className={`tp-panel tp-np ${className ?? ''}`} aria-label="Now playing">
      <header className="tp-panel-head">
        <h2>Now playing</h2>
        <div className="tp-panel-aside">{np.playing ? 'Playing' : 'Paused'}</div>
      </header>
      <p className="tp-np-title">
        {np.title} <span className="tp-ink3">{np.artist}</span>
      </p>
      <p className="tp-mono tp-np-bar" aria-label={`${np.pos} of ${np.length}`}>
        {asciiBar(np.progress, 26)}
      </p>
      <div className="tp-np-row">
        <button type="button" className="tp-icon-btn" onClick={d.prevTrack} aria-label="Previous track">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 3v10M13 3 6 8l7 5z" />
          </svg>
        </button>
        <button type="button" className="tp-icon-btn" onClick={d.togglePlay} aria-label={np.playing ? 'Pause' : 'Play'}>
          {np.playing ? (
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M5 3v10M11 3v10" />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M5 3l8 5-8 5z" />
            </svg>
          )}
        </button>
        <button type="button" className="tp-icon-btn" onClick={d.nextTrack} aria-label="Next track">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M12 3v10M3 3l7 5-7 5z" />
          </svg>
        </button>
        <span className="tp-mono tp-ink3 tp-np-time">
          {np.pos} / {np.length}
        </span>
        <button type="button" className="tp-btn tp-btn-quiet" onClick={d.openSpotify}>
          Open Spotify
        </button>
      </div>
    </section>
  )
}
