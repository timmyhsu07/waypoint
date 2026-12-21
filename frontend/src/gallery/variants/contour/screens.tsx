// Contour: the screens. Map and Today here; Workspaces and Notes in screens-ws.tsx; Inbox, Calendar, Prep and
// Models in screens-more.tsx. Each centers one thing; lists sit to the sides; the contour language appears
// where it carries meaning (the land, the day's profile) and steps aside where reading matters.

import { useRef, useState } from 'react'
import { asciiBar } from '../../demo'
import { EVENTS, FREE, NOW, STATS, STATUS, TOKENS_14D, WEEK, hourLabel12 } from '../../sample'
import type { Demo } from '../../useDemo'
import { PANEL_ORDER, liveGb, ordinalWord } from './helpers'
import { useKeyFocus, useTween } from './hooks'
import { LAKE_NARROW, LAKE_WIDE, bearing, gbLabel, places, summits } from './layout'
import { WS_COLOR, type Look } from './looks'
import { Label, TodoRow } from './parts'
import { DayProfile, TokenProfile } from './profiles'
import { durationLabel, nextEvent } from './profile'
import { CalendarScreen, InboxScreen, ModelsScreen, PrepScreen } from './screens-more'
import { NotesScreen, WorkspacesScreen } from './screens-ws'
import { TerrainCanvas, type Reading } from './TerrainCanvas'

export type Opts = {
  look: Look
  /** Contour interval in GB. */
  interval: number
  labels: 'full' | 'names'
  motion: boolean
  narrow: boolean
  embed: boolean
  panels: Set<string>
  togglePanel: (id: string) => void
}

export type ScreenProps = { d: Demo; o: Opts }

export function ScreenView({ d, o }: ScreenProps) {
  switch (d.state.screen) {
    case 'map':
      return <MapScreen d={d} o={o} />
    case 'today':
      return <TodayScreen d={d} o={o} />
    case 'workspaces':
      return <WorkspacesScreen d={d} o={o} />
    case 'notes':
      return <NotesScreen d={d} o={o} />
    case 'inbox':
      return <InboxScreen d={d} o={o} />
    case 'calendar':
      return <CalendarScreen d={d} o={o} />
    case 'prep':
      return <PrepScreen d={d} o={o} />
    case 'models':
      return <ModelsScreen d={d} o={o} />
  }
}

// ---- Map: the five summits around Today's lake

const PANEL_LABEL: Record<string, string> = { stats: 'Stats', tokens: 'Tokens', playing: 'Playing', status: 'Status', log: 'Log' }

function MapScreen({ d, o }: ScreenProps) {
  const v = d.view
  const ws = v.workspaces
  const live = ws.map((w) => liveGb(w.windows))
  const heights = useTween(live, o.motion)
  const sm = summits(
    ws.map((w, i) => ({ id: w.id, liveGb: heights[i], totalGb: w.memGb })),
    o.narrow,
  )
  const at = places(o.narrow)
  const lake = o.narrow ? LAKE_NARROW : LAKE_WIDE
  const [reading, setReading] = useState<Reading | null>(null)
  const done = v.doneCount
  const full = o.labels === 'full' && !o.narrow
  const ownerName = reading && reading.owner !== 255 ? ws[reading.owner]?.name : null

  const hub = (
    <div className="ct-hub">
      <button type="button" className="ct-hub-title" onClick={() => d.go('today')}>
        Today
      </button>
      <p className="ct-serif">
        {NOW.weekday}, the {ordinalWord(14)}
      </p>
      <dl className="ct-hub-stats">
        <div>
          <dt>Free time</dt>
          <dd className="ct-stat">{STATS.freeHours.toFixed(1)} h</dd>
        </div>
        <div>
          <dt>Done</dt>
          <dd className="ct-stat">
            {done.done}/{done.total}
          </dd>
        </div>
        <div>
          <dt>Replies waiting</dt>
          <dd className="ct-stat">{STATS.repliesWaiting}</dd>
        </div>
        <div>
          <dt>Tokens</dt>
          <dd className="ct-stat">{STATS.tokensToday}</dd>
        </div>
      </dl>
    </div>
  )

  return (
    <div className="ct-cols ct-map">
      <aside className="ct-side ct-left" aria-labelledby="ct-map-todo">
        <Label id="ct-map-todo" aside={`${done.done} of ${done.total} done`}>
          To do
        </Label>
        <ul className="ct-todos">
          {v.todos.map((t) => (
            <TodoRow key={t.id} t={t} d={d} />
          ))}
        </ul>
      </aside>

      <section className="ct-center ct-mapwrap" aria-label="Map of the workspaces">
        {o.narrow ? hub : null}
        <div className="ct-mapbox">
          <TerrainCanvas
            summits={sm}
            lake={lake}
            interval={o.interval}
            look={o.look}
            colors={o.look === 'orbital' ? ws.map((w) => WS_COLOR[w.id]) : null}
            label="Contour map: the five workspaces as summits around a lake. Each summit is as tall as its live windows' memory."
            onReading={setReading}
          />
          <p className="ct-legend" aria-live="off">
            {reading ? (
              <>
                <span className="ct-num">{reading.gb < 0 ? 'Water' : gbLabel(Math.max(0, reading.gb))}</span>
                {ownerName ? <span>{ownerName}</span> : null}
                <span className="ct-num">
                  Bearing {String(bearing(lake.x * reading.w, lake.y * reading.h, reading.px, reading.py)).padStart(3, '0')}°
                </span>
              </>
            ) : (
              <span>
                One line per {gbLabel(o.interval)} of live memory, heavier every {gbLabel(o.interval * 5)}
              </span>
            )}
          </p>
          {o.narrow ? null : hub}
          {ws.map((w, i) => {
            const p = at.find((x) => x.id === w.id) ?? at[i]
            return (
              <div key={w.id} className="ct-sl" data-anchor={p.anchor} data-asleep={w.live === 0 || undefined} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}>
                <span className="ct-peak" aria-hidden="true" />
                <div className="ct-sl-box" data-ws={w.id}>
                  <div className="ct-sl-head">
                    <button type="button" className="ct-sl-name" onClick={() => d.openWorkspace(i)}>
                      {w.name}
                    </button>
                    {w.urgent ? <b className="ct-urgent">Urgent</b> : null}
                  </div>
                  <div className="ct-sl-meta ct-num">
                    {o.narrow ? `${w.live} of ${w.windows.length} live` : w.live === 0 ? `Asleep, 0 of ${w.windows.length} windows` : `${live[i].toFixed(2)} GB live, ${w.live} of ${w.windows.length} windows`}
                  </div>
                  {full && w.next ? <div className="ct-sl-next">Next: {w.next}</div> : null}
                  {full ? (
                    <ul className="ct-sl-wins" aria-label={`${w.name} windows`}>
                      {w.windows.map((win) => (
                        <li key={win.title}>
                          <button
                            type="button"
                            className="ct-win"
                            aria-pressed={win.mode === 'live'}
                            onClick={() => d.flipWindow(w.id, win.index)}
                            title={`${win.app}, ${win.memGb.toFixed(2)} GB. ${win.mode === 'live' ? 'Live: click to sleep it.' : 'Asleep: click to wake it.'}`}
                          >
                            <span className="ct-dot" aria-hidden="true" />
                            {win.title}
                            <span className="ct-sr">{win.mode === 'live' ? ', live' : ', asleep'}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
        {o.narrow ? <MobileWindows d={d} /> : null}
      </section>

      <aside className="ct-side ct-right" aria-label="Panels">
        <div className="ct-panel-toggles" role="group" aria-label="Show panels">
          {PANEL_ORDER.map((id) => (
            <button key={id} type="button" aria-pressed={o.panels.has(id)} onClick={() => o.togglePanel(id)}>
              <span className="ct-tog" aria-hidden="true" />
              {PANEL_LABEL[id]}
            </button>
          ))}
        </div>
        {o.panels.size === 0 ? <p className="ct-quiet">No panels. Turn one on above.</p> : null}
        {o.panels.has('stats') ? <StatsPanel d={d} /> : null}
        {o.panels.has('tokens') ? (
          <section className="ct-panel" aria-label="Tokens">
            <Label as="h3" aside={`cap ${d.state.capK}K`}>
              Tokens, 14 days
            </Label>
            <p className="ct-panel-big">
              <span className="ct-stat">{STATS.tokensToday}</span> <span className="ct-t3">today</span>
            </p>
            <TokenProfile values={TOKENS_14D} height={36} />
          </section>
        ) : null}
        {o.panels.has('playing') ? <PlayingPanel d={d} /> : null}
        {o.panels.has('status') ? (
          <section className="ct-panel" aria-label="Status">
            <Label as="h3" aside={`${STATUS.filter((s) => s.ok).length} of ${STATUS.length} up`}>
              Status
            </Label>
            <ul className="ct-rows ct-rows-tight">
              {STATUS.map((s) => (
                <li key={s.name} className="ct-row" data-bad={!s.ok || undefined}>
                  <span className="ct-okmark" aria-hidden="true" />
                  <span className="ct-row-main">{s.name}</span>
                  <span className="ct-row-meta">{s.detail}</span>
                  <span className="ct-sr">{s.ok ? ', up' : ', down'}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {o.panels.has('log') ? (
          <section className="ct-panel" aria-label="Log">
            <Label as="h3">Log</Label>
            <ul className="ct-rows ct-rows-tight">
              {d.state.log.slice(0, 4).map((l, i) => (
                <li key={`${l.time}-${i}`} className="ct-row ct-log">
                  <span className="ct-row-time ct-num">{l.time}</span>
                  <span className="ct-row-main">
                    {l.verb} {l.what}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </aside>
    </div>
  )
}

/** On a phone the map keeps only names; the windows are listed under it. */
function MobileWindows({ d }: { d: Demo }) {
  return (
    <div className="ct-mwins">
      {d.view.workspaces.map((w, i) => (
        <div key={w.id} className="ct-mws">
          <div className="ct-mws-head">
            <button type="button" className="ct-sl-name" onClick={() => d.openWorkspace(i)}>
              {w.name}
            </button>
            {w.urgent ? <b className="ct-urgent">Urgent</b> : null}
            <span className="ct-meta ct-num">{w.live === 0 ? 'Asleep' : `${liveGb(w.windows).toFixed(2)} GB live`}</span>
          </div>
          {w.next ? <div className="ct-sl-next">Next: {w.next}</div> : null}
          <ul className="ct-sl-wins" aria-label={`${w.name} windows`}>
            {w.windows.map((win) => (
              <li key={win.title}>
                <button type="button" className="ct-win" aria-pressed={win.mode === 'live'} onClick={() => d.flipWindow(w.id, win.index)}>
                  <span className="ct-dot" aria-hidden="true" />
                  {win.title}
                  <span className="ct-sr">{win.mode === 'live' ? ', live' : ', asleep'}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

function StatsPanel({ d }: { d: Demo }) {
  const ws = d.view.workspaces
  const wins = ws.flatMap((w) => w.windows)
  const liveWins = wins.filter((w) => w.mode === 'live')
  const mem = ws.reduce((s, w) => s + w.memGb, 0)
  const liveMem = liveWins.reduce((s, w) => s + w.memGb, 0)
  const open = d.view.todos.filter((t) => !t.done).length
  return (
    <section className="ct-panel" aria-label="Stats">
      <Label as="h3">Stats</Label>
      <dl className="ct-kv">
        <div>
          <dt>Live windows</dt>
          <dd className="ct-num">
            {liveWins.length} of {wins.length}
          </dd>
        </div>
        <div>
          <dt>Memory</dt>
          <dd className="ct-num">
            {mem.toFixed(1)} GB, {liveMem.toFixed(2)} live
          </dd>
        </div>
        <div>
          <dt>Open to dos</dt>
          <dd className="ct-num">{open}</dd>
        </div>
        <div>
          <dt>Free time</dt>
          <dd className="ct-num">{STATS.freeHours.toFixed(1)} h</dd>
        </div>
      </dl>
    </section>
  )
}

function PlayingPanel({ d }: { d: Demo }) {
  const np = d.view.nowPlaying
  return (
    <section className="ct-panel ct-playing" aria-label="Now playing">
      <Label as="h3" aside={np.playing ? 'Playing' : 'Paused'}>
        Now playing
      </Label>
      <p className="ct-np-title">{np.title}</p>
      <p className="ct-t2">
        {np.artist}, {np.album}
      </p>
      <p className="ct-np-bar ct-num" aria-label={`${np.pos} of ${np.length}`}>
        <span aria-hidden="true">{asciiBar(np.progress, 18)}</span>
        <span className="ct-t3">
          {' '}
          {np.pos} of {np.length}
        </span>
      </p>
      <div className="ct-np-ctrls">
        <button type="button" className="ct-btn" onClick={d.prevTrack}>
          Prev
        </button>
        <button type="button" className="ct-btn is-primary" aria-pressed={np.playing} onClick={d.togglePlay}>
          {np.playing ? 'Pause' : 'Play'}
        </button>
        <button type="button" className="ct-btn" onClick={d.nextTrack}>
          Next
        </button>
        <button type="button" className="ct-link" onClick={d.openSpotify}>
          Open Spotify
        </button>
      </div>
    </section>
  )
}

// ---- Today: the clock, the next event, the day in section; to dos to the left, deadlines to the right

function TodayScreen({ d, o }: ScreenProps) {
  const v = d.view
  const [text, setText] = useState('')
  const input = useRef<HTMLInputElement | null>(null)
  useKeyFocus('a', input, !o.embed)
  const next = nextEvent(EVENTS, NOW.hour)
  const deadlines = WEEK.filter((e) => e.kind === 'deadline').sort((a, b) => a.day - b.day || a.start - b.start)
  const rows = [
    ...EVENTS.map((e) => ({ start: e.start, end: e.end, title: e.title, free: false })),
    ...FREE.map((f) => ({ start: f.start, end: f.end, title: `Free, ${durationLabel(f.end - f.start)}`, free: true })),
  ].sort((a, b) => a.start - b.start)
  const done = v.doneCount

  const submit = () => {
    if (!text.trim()) return
    d.addTodo(text)
    setText('')
  }

  return (
    <div className="ct-cols ct-today">
      <aside className="ct-side ct-left" aria-labelledby="ct-today-todo">
        <Label id="ct-today-todo" aside="by priority">
          To do
        </Label>
        <form
          className="ct-add"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <label className="ct-add-row">
            <span className="ct-sr">Add a to do</span>
            <span className="ct-add-prompt" aria-hidden="true">
              +
            </span>
            <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder="Title #research fri 90m !" autoComplete="off" spellCheck={false} aria-describedby="ct-add-hint" />
            <kbd aria-hidden="true">A</kbd>
          </label>
          <p id="ct-add-hint" className="ct-hint">
            A <code>#workspace</code>, a day, a length, <code>!</code> for urgent or <code>~</code> for low. Enter adds it.
          </p>
        </form>
        <ul className="ct-todos">
          {v.todos.map((t) => (
            <TodoRow key={t.id} t={t} d={d} />
          ))}
        </ul>
      </aside>

      <section className="ct-center ct-day-center" aria-label="The day">
        <div className="ct-clock">
          <p className="ct-display ct-clock-time">{NOW.time}</p>
          <p className="ct-serif">{NOW.dateLong}</p>
        </div>
        {next ? (
          <div className="ct-next">
            <p className="ct-meta">Next event, in {durationLabel(next.start - NOW.hour)}</p>
            <p className="ct-next-title">{next.title}</p>
            <p className="ct-t2 ct-num">
              {hourLabel12(next.start)} to {hourLabel12(next.end)}
            </p>
          </div>
        ) : null}
        <DayProfile events={EVENTS} free={FREE} nowH={NOW.hour} narrow={o.narrow} />
        <p className="ct-legend-line ct-meta">Events stand as ridges, free time lies as water, now is the line.</p>
        <ol className="ct-agenda" aria-label="The day in order">
          {rows.map((r) => {
            const when = r.end <= NOW.hour ? 'past' : r.start <= NOW.hour ? 'now' : next && r.start === next.start ? 'next' : 'later'
            return (
              <li key={`${r.start}-${r.title}`} data-when={when} data-free={r.free || undefined}>
                <span className="ct-num ct-agenda-time">
                  {hourLabel12(r.start)} to {hourLabel12(r.end)}
                </span>
                <span className={r.free ? 'ct-agenda-title ct-serif-inline' : 'ct-agenda-title'}>{r.title}</span>
                {when === 'now' || when === 'next' ? <span className="ct-tag">{when === 'now' ? 'Now' : 'Next'}</span> : null}
              </li>
            )
          })}
        </ol>
      </section>

      <aside className="ct-side ct-right" aria-label="This week">
        <Label as="h2">Deadlines this week</Label>
        <ul className="ct-rows ct-deadlines">
          {deadlines.map((e) => (
            <li key={e.title} className="ct-row">
              <span className="ct-dl-mark" aria-hidden="true" />
              <span className="ct-row-main">{e.title}</span>
              <span className="ct-row-meta ct-num">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][e.day]} {14 + e.day}, {hourLabel12(e.start)}
              </span>
            </li>
          ))}
        </ul>
        <Label as="h2">The day</Label>
        <dl className="ct-kv">
          <div>
            <dt>Free time</dt>
            <dd className="ct-stat">{STATS.freeHours.toFixed(1)} h</dd>
          </div>
          <div>
            <dt>Done</dt>
            <dd className="ct-stat">
              {done.done} of {done.total}
            </dd>
          </div>
          <div>
            <dt>Replies waiting</dt>
            <dd>
              <button type="button" className="ct-link" onClick={() => d.go('inbox')}>
                {STATS.repliesWaiting} in Inbox
              </button>
            </dd>
          </div>
          <div>
            <dt>Focus</dt>
            <dd className="ct-num">{v.focus.running ? `${v.focus.left}${v.focus.what ? `, ${v.focus.what}` : ''}` : 'Not running'}</dd>
          </div>
        </dl>
      </aside>
    </div>
  )
}
