// Cyber wave: the three pages. Map is the Now panel and a rack of workspace monitors, Today is the day as one
// trace over the to dos, week load and music, Notes shows a page's sections as bursts above its text.

import { useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import type { Demo } from '../../useDemo'
import { along, clock12, dayBursts, FROM, liveMem, nextEvent, sectionBursts, sections, sourceLines, splitLinks, TO, windowBursts } from './helpers'
import { Scope, Sun } from './Scope'
import { hash } from './signal'
import { Tear } from './tear'

/** A thin rounded outline with a vertical label in a hairline box on its left side. */
function Frame({ tag, focal, className, children, label }: { tag: string; focal?: boolean; className?: string; children: ReactNode; label: string }) {
  return (
    <section className={`cw-frame${focal ? ' cw-focal' : ''}${className ? ` ${className}` : ''}`} aria-label={label}>
      <span className="cw-tag" aria-hidden>
        {tag}
      </span>
      <div className="cw-body">{children}</div>
    </section>
  )
}

const todayEvents = (d: Demo) => (d.view.week.sample ? d.view.week.events.filter((e) => e.day === 0 && e.end > FROM && e.start < TO) : [])
type Todo = Demo['view']['todos'][number]

function StartButton({ d, t }: { d: Demo; t: Todo }) {
  const on = d.view.focus.running && d.view.focus.what === t.text
  return (
    <button
      type="button"
      className="cw-mini"
      disabled={t.done}
      aria-label={on ? `Stop focus timer on ${t.text}` : `Start focus timer on ${t.text}`}
      onClick={() => (on ? d.toggleFocus() : d.startTodo(t.id))}
    >
      {on ? '■' : '▶'}
    </button>
  )
}

function Check({ d, t }: { d: Demo; t: Todo }) {
  return (
    <button type="button" className="cw-check" role="checkbox" aria-checked={t.done} aria-label={`Done: ${t.text}`} onClick={() => d.toggleTodo(t.id)}>
      {t.done ? '✓' : ''}
    </button>
  )
}

// ---- Map

function NowPanel({ d }: { d: Demo }) {
  const now = d.view.now
  const events = todayEvents(d)
  const [pick, setPick] = useState<number | null>(null)
  const next = nextEvent(events, now.hour)
  const shown = events.find((e) => e.start === pick) ?? next
  const due = d.view.todos.filter((t) => t.when === 'Today' && !t.done)
  const dc = d.view.doneCount
  return (
    <Frame tag="NOW" focal className="cw-hub" label="Today">
      <div className="cw-hub-top">
        <span className="cw-clock cw-glow">{now.time}</span>
        <span className="cw-caps">{now.dateLong}</span>
      </div>
      <div className="cw-sunbox">
        {events.map((e) => (
          <button
            key={`${e.start}${e.title}`}
            type="button"
            className={`cw-sun-time${e === next ? ' cw-hot' : ''}`}
            style={{ top: `${along((e.start + e.end) / 2) * 100}%` }}
            aria-pressed={e === shown}
            aria-label={`${clock12(e.start)}, ${e.title}`}
            onClick={() => setPick(e.start)}
          >
            {clock12(e.start, true)}
          </button>
        ))}
        <Sun events={events} now={now.hour} picked={pick === null ? undefined : shown} />
      </div>
      {shown ? (
        <div className="cw-hub-event" aria-live="polite">
          <span className="cw-caps">{shown === next ? 'Next' : shown.end <= now.hour ? 'Earlier' : 'Later'}</span>
          <span className="cw-hub-title cw-glow">{shown.title}</span>
          <span className="cw-num">
            {clock12(shown.start)} to {clock12(shown.end)}
          </span>
        </div>
      ) : (
        <div className="cw-hub-event">
          <span className="cw-hub-title">Nothing else today</span>
        </div>
      )}
      <div className="cw-hub-due">
        <span>{d.view.freeTime.text}</span>
        {due.map((t) => (
          <div key={t.id} className="cw-hub-todo">
            <Check d={d} t={t} />
            <span>{t.text}</span>
            <StartButton d={d} t={t} />
          </div>
        ))}
      </div>
      <div className="cw-hub-end">
        <span>
          <Tear value={dc.done} className="cw-num">{dc.done}</Tear> of {dc.total} to dos done
        </span>
        <button type="button" className="cw-pill cw-strong" onClick={() => d.go('today')}>
          Open Today
        </button>
      </div>
    </Frame>
  )
}

function Monitor({ d, i, maxGb }: { d: Demo; i: number; maxGb: number }) {
  const ws = d.view.workspaces[i]
  const [hot, setHot] = useState<number | null>(null)
  const mem = liveMem(ws.windows)
  const asleep = ws.live < ws.windows.length
  const open = ws.todos.filter((t) => !t.done)
  const all = () => {
    d.selectWorkspace(i)
    if (asleep) d.openAll()
    else d.park()
  }
  return (
    <Frame tag={ws.short} focal={d.state.wsIndex === i} className="cw-ws" label={ws.name}>
      <div className="cw-ws-head">
        <button type="button" className="cw-ws-name" aria-pressed={d.state.wsIndex === i} onClick={() => d.selectWorkspace(i)}>
          <span className="cw-h2 cw-glow">{ws.name}</span>
          <span className="cw-sub">{ws.sub}</span>
        </button>
        <button type="button" className="cw-pill cw-small" aria-label={`${asleep ? 'Wake' : 'Sleep'} all ${ws.name} windows`} onClick={all}>
          {asleep ? 'Wake all' : 'Sleep all'}
        </button>
      </div>
      <div className="cw-screen cw-ws-screen">
        <div className="cw-screen-top">
          <Tear value={mem} className="cw-num">{mem.toFixed(2)} GB</Tear>
          <span>
            {ws.live} of {ws.windows.length} open
          </span>
        </div>
        <Scope bursts={windowBursts(ws.windows, maxGb)} />
        <div className="cw-slots" aria-hidden>
          {ws.windows.map((w) => (
            <span
              key={w.index}
              data-hot={hot === w.index || undefined}
              data-mode={w.mode}
              onPointerEnter={() => setHot(w.index)}
              onPointerLeave={() => setHot(null)}
              onClick={() => d.flipWindow(ws.id, w.index)}
            >
              {w.index + 1}
            </span>
          ))}
        </div>
      </div>
      <ul className="cw-wins">
        {ws.windows.map((w) => (
          <li key={w.index}>
            <button
              type="button"
              className="cw-win"
              data-mode={w.mode}
              data-hot={hot === w.index || undefined}
              aria-label={`${w.title}, ${w.app}: ${w.mode === 'live' ? `open, ${w.memGb.toFixed(2)} GB, click to sleep` : 'asleep, click to wake'}`}
              onPointerEnter={() => setHot(w.index)}
              onPointerLeave={() => setHot(null)}
              onFocus={() => setHot(w.index)}
              onBlur={() => setHot(null)}
              onClick={() => d.flipWindow(ws.id, w.index)}
            >
              <span className="cw-win-n">{w.index + 1}</span>
              <span className="cw-win-name">{w.title}</span>
              <span className="cw-win-app">{w.app}</span>
              <span className="cw-win-gb">{w.mode === 'live' ? w.memGb.toFixed(2) : 'asleep'}</span>
            </button>
          </li>
        ))}
      </ul>
      {open.length > 0 && (
        <ul className="cw-ws-todos" aria-label={`${ws.name} to dos`}>
          {open.map((t) => (
            <li key={t.id}>
              <span>{t.text}</span>
              <span className={t.urgent ? 'cw-num cw-due' : 'cw-num cw-when'}>{t.when}</span>
            </li>
          ))}
        </ul>
      )}
    </Frame>
  )
}

export function MapPage({ d }: { d: Demo }) {
  const maxGb = Math.max(...d.view.workspaces.flatMap((w) => w.windows.map((x) => x.memGb)))
  return (
    <div className="cw-map">
      <NowPanel d={d} />
      <div className="cw-decks">
        {d.view.workspaces.map((ws, i) => (
          <Monitor key={ws.id} d={d} i={i} maxGb={maxGb} />
        ))}
      </div>
    </div>
  )
}

// ---- Today

function DayTape({ d }: { d: Demo }) {
  const now = d.view.now
  const events = [...todayEvents(d)].sort((a, b) => a.start - b.start)
  const next = nextEvent(events, now.hour)
  const hours = Array.from({ length: (TO - FROM) / 2 + 1 }, (_, i) => FROM + i * 2)
  const pct = (h: number) => `${along(h) * 100}%`
  return (
    <div className="cw-screen cw-tape">
      <ul className="cw-tape-labels" aria-label="Today's events">
        {events.map((e, i) => (
          <li
            key={`${e.start}${e.title}`}
            data-past={e.end <= now.hour || undefined}
            data-next={e === next || undefined}
            style={{ left: pct(e.start), maxWidth: `${(along(events[i + 1]?.start ?? 24) - along(e.start)) * 100}%` } as CSSProperties}
          >
            <span className="cw-num">
              {clock12(e.start)} to {clock12(e.end)}
            </span>
            <span className="cw-ev-title">{e.title}</span>
          </li>
        ))}
      </ul>
      <div className="cw-tape-wave">
        <Scope bursts={dayBursts(events, now.hour)} />
        <i className="cw-playhead" style={{ left: pct(now.hour) }} />
      </div>
      <div className="cw-tape-scale" aria-hidden>
        {hours.map((h) => (
          <span key={h} style={{ left: pct(h) }}>
            {clock12(h, true)}
          </span>
        ))}
        <span className="cw-tape-now" style={{ left: pct(now.hour) }}>
          Now
        </span>
      </div>
    </div>
  )
}

function AddTodo({ d }: { d: Demo }) {
  const [text, setText] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    d.addTodo(text)
    setText('')
  }
  return (
    <form className="cw-add" onSubmit={submit}>
      <label htmlFor="cw-add-input">New to do</label>
      <input id="cw-add-input" className="cw-input" value={text} onChange={(e) => setText(e.target.value)} />
      <button type="submit" className="cw-pill" disabled={!text.trim()}>
        Add
      </button>
    </form>
  )
}

function Audio({ d }: { d: Demo }) {
  const np = d.view.nowPlaying
  return (
    <Frame tag="AUDIO" className="cw-audio" label="Now playing">
      <div className="cw-audio-head">
        <div>
          <div className="cw-play-title">{np.title}</div>
          <div className="cw-sub">
            {np.artist}, {np.album}
          </div>
        </div>
        <span className="cw-row">
          <button type="button" className="cw-mini" aria-label="Previous track" onClick={d.prevTrack}>
            ◀◀
          </button>
          <button type="button" className="cw-mini cw-osd" aria-label={np.playing ? 'Pause' : 'Play'} onClick={d.togglePlay}>
            {np.playing ? '❚❚' : '▶'}
          </button>
          <button type="button" className="cw-mini" aria-label="Next track" onClick={d.nextTrack}>
            ▶▶
          </button>
        </span>
      </div>
      <div className="cw-screen cw-audio-screen">
        <Scope bursts={[{ from: 0, to: 1, amp: 0.92, seed: hash(np.title) }]} quietAfter={np.progress} running={np.playing} />
        <i className="cw-playhead" style={{ left: `${np.progress * 100}%` }} />
      </div>
      <div className="cw-audio-time cw-num">
        <span>{np.pos}</span>
        <span>{np.length}</span>
      </div>
    </Frame>
  )
}

export function TodayPage({ d }: { d: Demo }) {
  const now = d.view.now
  const dc = d.view.doneCount
  const load = d.view.weekLoad
  const maxH = Math.max(1, ...load.map((x) => x.hours))
  return (
    <div className="cw-today">
      <Frame tag="TODAY" focal className="cw-day" label="The day">
        <div className="cw-day-head">
          <h1 className="cw-h1 cw-x">{now.dateLong}</h1>
          <span className="cw-sub">{d.view.freeTime.text}</span>
          <span className="cw-clock cw-glow">{now.time}</span>
        </div>
        <DayTape d={d} />
      </Frame>
      <Frame tag="TO DO" className="cw-todos" label="To dos">
        <div className="cw-todos-head">
          <h2 className="cw-h2 cw-glow">To dos</h2>
          <span className="cw-sub">
            <Tear value={dc.done}>{dc.done}</Tear> of {dc.total} done
          </span>
          <AddTodo d={d} />
        </div>
        <ul className="cw-list">
          {d.view.todos.map((t) => (
            <li key={t.id} className={`cw-todo${t.done ? ' cw-done' : ''}`}>
              <Check d={d} t={t} />
              <span className="cw-todo-text">{t.text}</span>
              <span className="cw-sub">{t.wsName}</span>
              <span className="cw-num cw-when">{t.length}</span>
              <span className={t.urgent && !t.done ? 'cw-num cw-due' : 'cw-num cw-when'}>{t.when}</span>
              <StartButton d={d} t={t} />
            </li>
          ))}
        </ul>
      </Frame>
      <div className="cw-side">
        <Frame tag="WEEK" className="cw-load" label="Week load">
          <h2 className="cw-h2 cw-glow">Week load</h2>
          <div className="cw-screen cw-load-screen">
            <Scope bursts={load.map((x, i) => ({ from: (i + 0.08) / 7, to: (i + 0.92) / 7, amp: x.hours / maxH, seed: hash(x.label) }))} />
            <ul>
              {load.map((x, i) => (
                <li key={x.label} data-today={i === 0 || undefined}>
                  <span>{x.label}</span>
                  <Tear value={x.text} className="cw-num">{x.text}</Tear>
                </li>
              ))}
            </ul>
          </div>
        </Frame>
        <Audio d={d} />
      </div>
    </div>
  )
}

// ---- Notes

export function NotesPage({ d }: { d: Demo }) {
  const n = d.view.note
  const p = d.view.notePanels
  const notes = d.view.notes
  const folders = [...new Set(notes.map((x) => x.folder))]
  const parts = sections(n.blocks)
  const maxAll = Math.max(1, ...notes.flatMap((x) => sections(x.blocks).map((s) => s.words)))
  const text = useRef<HTMLDivElement>(null)
  const [lit, setLit] = useState<{ note: string; i: number } | null>(null)
  const litPart = lit?.note === n.id ? lit.i : -1
  const inLit = (block: number | null) => litPart >= 0 && block !== null && block >= parts[litPart].block && block < (parts[litPart + 1]?.block ?? Infinity)
  const jump = (i: number) => {
    setLit(litPart === i ? null : { note: n.id, i })
    text.current?.querySelector(`[data-block="${parts[i].block}"]`)?.scrollIntoView({ block: 'nearest' })
  }
  const open = (title: string) => {
    const t = notes.find((x) => x.title === title)
    if (t) d.selectNote(t.id)
  }
  const ws = d.view.workspaces.find((w) => w.name === n.folder)
  const todos = d.view.todos.filter((t) => !t.done && (!ws || t.ws === ws.id))
  return (
    <div className="cw-notes">
      <Frame tag="LIBRARY" className="cw-tree" label="Pages">
        {folders.map((f) => (
          <div key={f} className="cw-folder">
            <div className="cw-caps">{f}</div>
            <ul>
              {notes
                .filter((x) => x.folder === f)
                .map((x) => (
                  <li key={x.id}>
                    <button type="button" className="cw-tree-row" aria-current={x.id === n.id ? 'page' : undefined} onClick={() => d.selectNote(x.id)}>
                      <span>{x.title}</span>
                      <span className="cw-sub">{x.edited}</span>
                      <Scope bursts={sectionBursts(sections(x.blocks), maxAll)} />
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </Frame>
      <Frame tag={n.folder.toUpperCase()} focal className="cw-page" label={n.title}>
        <div className="cw-page-head">
          <h1 className="cw-h1 cw-x">{n.title}</h1>
          <span className="cw-sub">
            Edited {n.edited}. {p.stats.words} words, {p.stats.open} open, {p.stats.done} done
          </span>
          <div className="cw-seg" role="radiogroup" aria-label="Mode">
            {(['edit', 'preview'] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={d.state.noteMode === m} onClick={() => d.setNoteMode(m)}>
                {m === 'edit' ? 'Source' : 'Preview'}
              </button>
            ))}
          </div>
        </div>
        <div className="cw-screen cw-reel">
          <Scope bursts={sectionBursts(parts, Math.max(1, ...parts.map((s) => s.words)))} />
          <ul style={{ gridTemplateColumns: `repeat(${parts.length}, 1fr)` }}>
            {parts.map((s, i) => (
              <li key={`${s.title}${s.block}`}>
                <button type="button" aria-pressed={litPart === i} onClick={() => jump(i)}>
                  <span>{s.title}</span>
                  <span className="cw-num">{s.words} words</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div ref={text} className="cw-text" tabIndex={0} role="region" aria-label={d.state.noteMode === 'edit' ? 'Markdown source' : 'Preview'}>
          {d.state.noteMode === 'edit' ? (
            <div className="cw-src">
              {sourceLines(n.title, n.blocks).map((l, i) => (
                <div key={i} data-block={l.block ?? undefined} data-kind={l.kind} data-lit={inLit(l.block) || undefined}>
                  {l.text || '\u00a0'}
                </div>
              ))}
            </div>
          ) : (
            <div className="cw-prose">
              {n.blocks.map((b, i) => (
                <div key={i} data-block={i} data-lit={inLit(i) || undefined}>
                  {b.kind === 'h' ? (
                    <h2 className="cw-h2 cw-glow">{b.text}</h2>
                  ) : b.kind === 'check' ? (
                    <span className={b.done ? 'cw-done' : undefined}>
                      <span aria-hidden className="cw-pbox">
                        {b.done ? '✓' : ''}
                      </span>
                      <span className="cw-todo-text">{b.text}</span>
                      {b.done && <span className="cw-sr"> (done)</span>}
                    </span>
                  ) : (
                    splitLinks(b.text).map((part, j) =>
                      part.link && notes.some((x) => x.title === part.text) ? (
                        <button key={j} type="button" className="cw-link" onClick={() => open(part.text)}>
                          {part.text}
                        </button>
                      ) : (
                        <span key={j}>{part.text}</span>
                      ),
                    )
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </Frame>
      <div className="cw-side">
        <Frame tag="LINKS" label="Links">
          <div className="cw-caps">Links to</div>
          <ul className="cw-links">
            {p.linksOut.map((l) => (
              <li key={l.name}>
                {l.missing ? (
                  <span className="cw-sub">{l.name}, no page yet</span>
                ) : (
                  <button type="button" className="cw-link" onClick={() => open(l.name)}>
                    {l.name}
                  </button>
                )}
              </li>
            ))}
            {p.linksOut.length === 0 && <li className="cw-sub">None</li>}
          </ul>
          <div className="cw-caps">Linked from</div>
          <ul className="cw-links">
            {p.backlinks.map((b) => (
              <li key={b}>
                <button type="button" className="cw-link" onClick={() => open(b)}>
                  {b}
                </button>
              </li>
            ))}
            {p.backlinks.length === 0 && <li className="cw-sub">None</li>}
          </ul>
          <div className="cw-caps">Websites</div>
          <ul className="cw-links">
            {p.links.map((l) => (
              <li key={l.url}>
                <a className="cw-link" href={`https://${l.url}`} target="_blank" rel="noreferrer">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </Frame>
        <Frame tag="TO DO" className="cw-note-todos" label={ws ? `${ws.name} to dos` : 'Open to dos'}>
          <div className="cw-caps">{ws ? `${ws.name} to dos` : 'Open to dos'}</div>
          <ul className="cw-list">
            {todos.map((t) => (
              <li key={t.id}>
                <Check d={d} t={t} />
                <span>{t.text}</span>
                <span className={t.urgent ? 'cw-num cw-due' : 'cw-num cw-when'}>{t.when}</span>
              </li>
            ))}
            {todos.length === 0 && <li className="cw-sub">None open</li>}
          </ul>
        </Frame>
        <Frame tag="SAVED" label="Saved versions">
          <ul className="cw-hist">
            {p.history.map((h) => (
              <li key={`${h.time}${h.note}`}>
                <span className="cw-num cw-when">{h.time}</span>
                <button type="button" className="cw-link" onClick={() => open(h.note)}>
                  {h.note}
                </button>
              </li>
            ))}
          </ul>
        </Frame>
      </div>
    </div>
  )
}
