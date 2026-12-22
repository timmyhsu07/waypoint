// Topographic: small shared pieces (to do rows, the urgent marker, section headings, now playing, the A key).

import { useState, type ReactNode } from 'react'
import { asciiBar } from '../../demo'
import type { Demo } from '../../useDemo'
import { ICON } from './icons'

export type Todo = Demo['view']['todos'][number]

/** Urgent is a diamond (shape) plus a spoken label, never color alone. */
export function Urgent() {
  return <span className="tp-urg" role="img" aria-label="Urgent" />
}

export function Icon({ d, className }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={`tp-ico ${className ?? ''}`}>
      <path d={d} />
    </svg>
  )
}


type RowOpts = {
  showWs?: boolean
  showLength?: boolean
  /** Shows Start timer on the row (Today). */
  start?: boolean
  /** Adds the Today row's edit and delete controls. */
  manage?: boolean
}

export function TodoRow({ t, d, showWs = true, showLength = false, start = false, manage = false }: { t: Todo; d: Demo } & RowOpts) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(t.text)
  const [hidden, setHidden] = useState(false)
  const focused = d.view.focus.running && d.view.focus.what === t.text
  if (hidden) return null
  return (
    <li className={`tp-todo${t.done ? ' is-done' : ''}${start ? ' has-start' : ''}${focused ? ' is-focus' : ''}`}>
      <button type="button" className="tp-check" aria-pressed={t.done} onClick={() => d.toggleTodo(t.id)}>
        <span className="tp-box" aria-hidden="true" />
        <span className="tp-todo-text">{d.live ? t.text : text}</span>
        <span className="tp-sr">{t.done ? ', done' : ''}</span>
      </button>
      <span className="tp-todo-urg">{t.urgent && !t.done && <Urgent />}</span>
      {showWs && <span className="tp-todo-ws">{t.wsName}</span>}
      <span className="tp-todo-when">{t.when}</span>
      {showLength && <span className="tp-todo-len">{t.length}</span>}
      {start &&
        (focused ? (
          <span className="tp-todo-on tp-mono">{d.view.focus.left}</span>
        ) : (
          <button type="button" className="tp-start" disabled={t.done} onClick={() => d.startTodo(t.id)} aria-label={`Start timer on ${t.text}`}>
            <Icon d={ICON.play} />
            <span className="tp-start-label">Start timer</span>
          </button>
        ))}
      {!d.live && manage && (editing ? (
        <span className="tp-inline-edit">
          <input autoFocus value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => {
            if (e.key === 'Enter') { setEditing(false); d.doAct('Edited', text) }
            if (e.key === 'Escape') { setText(t.text); setEditing(false) }
          }} aria-label={`Edit ${t.text}`} />
          <button type="button" onClick={() => { setEditing(false); d.doAct('Edited', text) }}>Save</button>
        </span>
      ) : (
        <span className="tp-row-manage">
          <button type="button" onClick={() => setEditing(true)}>Edit</button>
          <button type="button" onClick={() => { setHidden(true); d.doAct('Deleted', text) }}>Delete</button>
        </span>
      ))}
    </li>
  )
}

/** A panel over the land (the Map's and Workspaces' plates). */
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

/** A section on the ground: no card, a heading and its content. */
export function Sec({ title, aside, children, className, id }: { title: string; aside?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section className={`tp-sec ${className ?? ''}`} aria-labelledby={id}>
      <header className="tp-sec-head">
        <h2 id={id}>{title}</h2>
        {aside !== undefined && <div className="tp-sec-aside">{aside}</div>}
      </header>
      {children}
    </section>
  )
}

export function NowPlaying({ d, className, bare, onClose }: { d: Demo; className?: string; bare?: boolean; onClose?: () => void }) {
  const np = d.view.nowPlaying
  const body = (
    <>
      <p className="tp-np-title">
        {np.title} <span className="tp-ink3">{np.artist}</span>
      </p>
      <p className="tp-mono tp-np-bar" aria-label={`${np.pos} of ${np.length}`}>
        {asciiBar(np.progress, 24)}
      </p>
      <div className="tp-np-row">
        <button type="button" className="tp-icon-btn" onClick={d.prevTrack} aria-label="Previous track">
          <Icon d={ICON.prev} />
        </button>
        <button type="button" className="tp-icon-btn" onClick={d.togglePlay} aria-label={np.playing ? 'Pause' : 'Play'}>
          <Icon d={np.playing ? ICON.pause : ICON.play} />
        </button>
        <button type="button" className="tp-icon-btn" onClick={d.nextTrack} aria-label="Next track">
          <Icon d={ICON.next} />
        </button>
        <span className="tp-mono tp-ink3 tp-np-time">
          {np.pos} / {np.length}
        </span>
        <button type="button" className="tp-btn tp-btn-quiet tp-btn-sm" onClick={d.openSpotify}>
          Open Spotify
        </button>
      </div>
    </>
  )
  if (bare) return body
  return (
    <Section title="Now playing" aside={<>{np.playing ? 'Playing' : 'Paused'}{onClose && <button type="button" className="tp-panel-close" onClick={onClose} aria-label="Close Now playing">×</button>}</>} className={`tp-np ${className ?? ''}`}>
      {body}
    </Section>
  )
}
