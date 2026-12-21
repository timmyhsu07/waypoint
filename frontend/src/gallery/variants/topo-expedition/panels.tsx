// Topo expedition: the flat cut-outs that sit on the land. Today's camp log with the trail's stops, the field
// notebook for Notes, and a region's card on the Map.

import { useState } from 'react'
import { hourLabel12 } from '../../sample'
import type { WorkspaceView } from '../../demo'
import type { Demo } from '../../useDemo'
import { parseMarkdown, splitLinks, toMarkdown } from './notebook'
import type { Stop } from './world'

const fmtH = (h: number) => `${Number(h.toFixed(2))} h`

function Check({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" className={`tx-check${on ? ' is-on' : ''}`} aria-pressed={on} aria-label={label} onClick={onClick}>
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
        {on && <path d="M2 6.5l2.5 2.5L10 3" />}
      </svg>
    </button>
  )
}

export function TodayPanel({ d, stops, onStop }: { d: Demo; stops: Stop[]; onStop: (s: Stop) => void }) {
  const [text, setText] = useState('')
  const NOW = d.view.now
  const wsName = (id: string | null) => d.view.workspaces.find((w) => w.id === id)?.name ?? ''
  const further = d.view.todos.filter((t) => !t.done && t.when !== 'Today')
  const next = stops.find((s) => s.next)
  return (
    <aside className="tx-panel tx-side tx-today" aria-label="Base camp">
      <div className="tx-side-head">
        <span className="tx-mono tx-label">Base camp · {NOW.weekLabel}</span>
        <h1 className="tx-h1">{NOW.dateLong}</h1>
        <p className="tx-sub">{d.view.freeTime.text}</p>
        {next && (
          <p className="tx-next">
            <span className="tx-mono tx-label tx-accent">Next stop</span>
            <span className="tx-next-title">{next.title}</span>
            <span className="tx-mono tx-num">{next.start !== null ? hourLabel12(next.start) : next.length || 'Any time'}</span>
          </p>
        )}
      </div>

      <section aria-labelledby="tx-trail-h">
        <h2 className="tx-mono tx-label tx-sec" id="tx-trail-h">
          Trail · {stops.filter((s) => s.kind !== 'now').length} stops
        </h2>
        <ol className="tx-trail-list">
          {stops.map((s) =>
            s.kind === 'now' ? (
              <li key="now" className="tx-trail-now">
                <span className="tx-mono">Now</span>
                <span className="tx-mono tx-num">{NOW.time}</span>
              </li>
            ) : (
              <li key={s.key} className={`tx-trail-row${s.next ? ' is-next' : ''}${s.past ? ' is-past' : ''}${s.done ? ' is-done' : ''}`}>
                <Check
                  on={s.done}
                  label={`${s.title} done`}
                  onClick={() => (s.kind === 'event' ? d.toggleEventDone(s.key) : d.toggleTodo(s.key))}
                />
                <span className="tx-mono tx-num tx-when">{s.start !== null ? hourLabel12(s.start) : s.length || 'Any time'}</span>
                <button type="button" className="tx-row-title" onClick={() => onStop(s)}>
                  {s.title}
                </button>
                <span className="tx-mono tx-where">{wsName(s.ws)}</span>
              </li>
            ),
          )}
        </ol>
      </section>

      <form
        className="tx-add"
        onSubmit={(e) => {
          e.preventDefault()
          if (!text.trim()) return
          d.addTodo(text)
          setText('')
        }}
      >
        <label className="tx-mono tx-label" htmlFor="tx-add">
          Add a to do
        </label>
        <div className="tx-add-row">
          <input id="tx-add" className="tx-input" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
          <button type="submit" className="tx-btn" disabled={!text.trim()}>
            Add
          </button>
        </div>
      </form>

      <section aria-labelledby="tx-further-h" className="tx-further">
        <h2 className="tx-mono tx-label tx-sec" id="tx-further-h">
          Further out · {further.length}
        </h2>
        <ul className="tx-list">
          {further.map((t) => (
            <li key={t.id} className={`tx-list-row${t.urgent ? ' is-urgent' : ''}`}>
              <Check on={false} label={`${t.text} done`} onClick={() => d.toggleTodo(t.id)} />
              <span className="tx-list-title">{t.text}</span>
              <span className="tx-mono tx-where">
                {t.when} · {t.wsName}
              </span>
            </li>
          ))}
        </ul>
        <p className="tx-mono tx-foot">
          {d.view.doneCount.done} of {d.view.doneCount.total} to dos done
        </p>
      </section>
    </aside>
  )
}

type Linked = { name: string; missing: boolean; id: string | null }

export function NotesPanel({ d, linked, onNote }: { d: Demo; linked: Linked[]; onNote: (id: string) => void }) {
  const n = d.view.note
  const NOTES = d.view.notes
  const p = d.view.notePanels
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const md = drafts[n.id] ?? toMarkdown(n)
  const lines = parseMarkdown(md)
  const edit = d.state.noteMode === 'edit'
  const idOf = (title: string) => NOTES.find((x) => x.title === title)?.id ?? null
  const words = md.split(/\s+/).filter(Boolean).length

  const inline = (text: string) =>
    splitLinks(text).map((part, i) => {
      if (typeof part === 'string') return <span key={i}>{part}</span>
      const id = idOf(part.link)
      return id ? (
        <button key={i} type="button" className="tx-wikilink" onClick={() => onNote(id)}>
          {part.link}
        </button>
      ) : (
        <span key={i} className="tx-wikilink is-missing">
          {part.link}
        </span>
      )
    })

  return (
    <aside className="tx-panel tx-side tx-notebook" aria-label="Field notebook">
      <nav className="tx-pages" aria-label="Notes">
        {NOTES.map((x) => (
          <button key={x.id} type="button" className="tx-page-tab" aria-current={x.id === n.id ? 'page' : undefined} onClick={() => onNote(x.id)}>
            {x.title}
          </button>
        ))}
      </nav>
      <div className="tx-sheet">
        <div className="tx-sheet-head">
          <div>
            <span className="tx-mono tx-label">Field notes · {n.folder}</span>
            <h1 className="tx-h1">{n.title}</h1>
            <span className="tx-mono tx-meta">
              Edited {n.edited} · {words} words · {p.stats.open} open, {p.stats.done} done
            </span>
          </div>
          <div className="tx-seg" role="group" aria-label="Mode">
            <button type="button" className="tx-btn" aria-pressed={edit} onClick={() => d.setNoteMode('edit')}>
              Edit
            </button>
            <button type="button" className="tx-btn" aria-pressed={!edit} onClick={() => d.setNoteMode('preview')}>
              Preview
            </button>
          </div>
        </div>
        {edit ? (
          <textarea
            className="tx-input tx-editor"
            aria-label={`${n.title}, markdown`}
            value={md}
            spellCheck={false}
            onChange={(e) => setDrafts((x) => ({ ...x, [n.id]: e.target.value }))}
          />
        ) : (
          <div className="tx-preview">
            {lines.map((l, i) =>
              l.kind === 'h1' ? null : l.kind === 'h' ? (
                <h2 key={i} className="tx-mono tx-label tx-sec">
                  {l.text}
                </h2>
              ) : l.kind === 'check' ? (
                <p key={i} className={`tx-pcheck${l.done ? ' is-done' : ''}`}>
                  <span className="tx-box" aria-hidden="true">
                    {l.done ? '×' : ''}
                  </span>
                  <span>{inline(l.text)}</span>
                </p>
              ) : (
                <p key={i} className="tx-p">
                  {inline(l.text)}
                </p>
              ),
            )}
          </div>
        )}
      </div>
      <div className="tx-paths">
        <section>
          <h2 className="tx-mono tx-label tx-sec">Paths out · {linked.length}</h2>
          <ul className="tx-list">
            {linked.length === 0 && <li className="tx-empty">None</li>}
            {linked.map((l) => (
              <li key={l.name}>
                {l.id ? (
                  <button type="button" className="tx-row-title" onClick={() => onNote(l.id as string)}>
                    {l.name}
                  </button>
                ) : (
                  <span className="tx-empty">{l.name}, not written yet</span>
                )}
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="tx-mono tx-label tx-sec">Paths in · {p.backlinks.length}</h2>
          <ul className="tx-list">
            {p.backlinks.length === 0 && <li className="tx-empty">None</li>}
            {p.backlinks.map((t) => {
              const id = idOf(t)
              return (
                <li key={t}>
                  {id ? (
                    <button type="button" className="tx-row-title" onClick={() => onNote(id)}>
                      {t}
                    </button>
                  ) : (
                    t
                  )}
                </li>
              )
            })}
          </ul>
        </section>
        <section>
          <h2 className="tx-mono tx-label tx-sec">Links</h2>
          <ul className="tx-list">
            {p.links.map((l) => (
              <li key={l.url}>
                <a className="tx-row-title" href={`https://${l.url}`} target="_blank" rel="noreferrer">
                  {l.label}
                </a>
                <span className="tx-mono tx-where tx-site">{l.site}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </aside>
  )
}

export function RegionCard({ d, ws, load, onClose }: { d: Demo; ws: WorkspaceView; load: number; onClose: () => void }) {
  const open = ws.todos.filter((t) => !t.done)
  return (
    <aside className="tx-panel tx-card" aria-label={ws.name}>
      <div className="tx-card-head">
        <div>
          <span className="tx-mono tx-label">Region · {ws.state}</span>
          <h2 className="tx-h2">{ws.name}</h2>
          <span className="tx-sub">{ws.sub}</span>
        </div>
        <button type="button" className="tx-btn tx-btn-sq" onClick={onClose} aria-label="Close region">
          ×
        </button>
      </div>
      <p className="tx-mono tx-meta">
        {fmtH(load)} load · {ws.live} of {ws.windows.length} live
      </p>
      <h3 className="tx-mono tx-label tx-sec">Windows</h3>
      <ul className="tx-list">
        {ws.windows.map((w) => (
          <li key={w.index} className="tx-list-row">
            <span className="tx-list-title">
              {w.app} · {w.title}
            </span>
            <button type="button" className={`tx-btn tx-mode${w.mode === 'live' ? ' is-live' : ''}`} onClick={() => d.flipWindow(ws.id, w.index)}>
              {w.mode === 'live' ? 'Live' : 'Asleep'}
            </button>
          </li>
        ))}
      </ul>
      <h3 className="tx-mono tx-label tx-sec">Open to dos · {open.length}</h3>
      <ul className="tx-list">
        {open.length === 0 && <li className="tx-empty">None</li>}
        {open.map((t) => (
          <li key={t.id} className={`tx-list-row${t.urgent ? ' is-urgent' : ''}`}>
            <Check on={false} label={`${t.text} done`} onClick={() => d.toggleTodo(t.id)} />
            <span className="tx-list-title">{t.text}</span>
            <span className="tx-mono tx-where">
              {t.when} · {t.length}
            </span>
          </li>
        ))}
      </ul>
      <div className="tx-card-actions">
        <button type="button" className="tx-btn" onClick={d.openAll}>
          Open all
        </button>
        <button type="button" className="tx-btn" onClick={d.park}>
          Park
        </button>
      </div>
    </aside>
  )
}
