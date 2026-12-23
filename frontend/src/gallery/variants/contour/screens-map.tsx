// Contour: the Map. A contour map of workspaces around Today's lake, on the shared canvas (drag empty
// space to pan, zoom, fit); each box moves by its header and keeps its place. Right panels: Stats, Tokens,
// Now playing, Status, Log, each closed from its own head.

import { useRef, useState } from 'react'
import { asciiBar } from '../../demo'
import type { Demo } from '../../useDemo'
import { PanZoom, startDrag } from './canvas'
import { liveGb, ordinalWord } from './helpers'
import { useTween } from './hooks'
import { LAKE_NARROW, LAKE_WIDE, bearing, gbLabel, placesFor, summits } from './layout'
import { wsColor } from './looks'
import { nowOf } from './now'
import { Label, TodoRow } from './parts'
import { TokenProfile } from './profiles'
import type { Opts } from './screens'
import { PANEL_NAMES } from './shell'
import { TerrainCanvas, type Reading } from './TerrainCanvas'
import { jumpTo, windowsByBox, useX, type TabId } from './xstate'

const PANEL_ORDER = ['stats', 'tokens', 'playing', 'status', 'log'] as const

type Props = { d: Demo; o: Opts }

export function MapScreen({ d, o }: Props) {
  const xa = useX()
  const { x, set } = xa
  const v = d.view
  const ws = v.workspaces
  const live = ws.map((w) => liveGb(w.windows))
  const heights = useTween(live, o.motion)
  const sm = summits(
    ws.map((w, i) => ({ id: w.id, liveGb: d.live ? w.memGb : heights[i] ?? live[i], totalGb: w.memGb })),
    o.narrow,
  )
  const at = placesFor(ws.map((w) => w.id), o.narrow)
  const data = d.state.data
  const NOW = nowOf(data.now)
  const lake = o.narrow ? LAKE_NARROW : LAKE_WIDE
  const [reading, setReading] = useState<Reading | null>(null)
  const done = v.doneCount
  const full = o.labels === 'full' && !o.narrow
  const ownerName = reading && reading.owner !== 255 ? ws[reading.owner]?.name : null
  const byBox = windowsByBox(d, x)
  const open = v.todos.filter((t) => !t.done && !x.todoGone[t.id])
  const eventsLeft = data.events.filter((e) => e.end > NOW.hour).length
  const unread = d.live ? v.mailCounts.priority : data.mail.filter((m) => m.needsReply || m.age.endsWith('h')).length
  const dragged = useRef(false)
  const zoom = x.mapView.z

  const drag = (id: string) => (e: React.PointerEvent) =>
    startDrag(
      e,
      zoom,
      (dx, dy) => set((c) => ({ boxPos: { ...c.boxPos, [id]: { x: (c.boxPos[id]?.x ?? 0) + dx, y: (c.boxPos[id]?.y ?? 0) + dy } } })),
      (moved) => {
        dragged.current = moved
        window.setTimeout(() => (dragged.current = false), 0)
      },
    )
  const shift = (id: string) => {
    const p = x.boxPos[id]
    return p ? { translate: `${p.x}px ${p.y}px` } : undefined
  }
  const openBox = (id: string, tab: TabId = 'workspaces') => {
    if (dragged.current) return
    set({ ask: { tab, box: id } })
    d.openSwitcher()
  }

  const hub = (
    <div className="ct-hub" data-nopan style={shift('hub')}>
      <div className="ct-hub-head" onPointerDown={drag('hub')}>
        <button type="button" className="ct-hub-title" onClick={() => !dragged.current && d.go('today')}>
          Today
        </button>
      </div>
      <p className="ct-serif">
        {NOW.weekday}, the {ordinalWord(NOW.date)}
      </p>
      <dl className="ct-hub-stats">
        <div>
          <dt>To dos left</dt>
          <dd className="ct-stat">{open.length}</dd>
        </div>
        <div>
          <dt>Events left</dt>
          <dd className="ct-stat">{eventsLeft}</dd>
        </div>
        <div>
          <dt>{d.live ? 'Priority' : 'Unread'}</dt>
          <dd className="ct-stat">{unread}</dd>
        </div>
        <div>
          <dt>Free time</dt>
          <dd className="ct-stat">{data.stats.freeHours.toFixed(1)} h</dd>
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
          {v.todos.filter((t) => !x.todoGone[t.id]).map((t) => (
            <TodoRow key={t.id} t={t} d={d} />
          ))}
        </ul>
      </aside>

      <section className="ct-center ct-mapwrap" aria-label="Map of the workspaces">
        {o.narrow ? hub : null}
        <div className="ct-mapbox" data-many={ws.length > 5 || undefined}>
          <PanZoom view={x.mapView} onView={(mapView) => set({ mapView })} label="Map canvas" keys={!o.embed} className="ct-mappz">
            <TerrainCanvas
              summits={sm}
              lake={lake}
              interval={o.interval}
              look={o.look}
              colors={o.look === 'orbital' ? ws.map((w, i) => wsColor(w.id, i)) : null}
              label={d.live ? "Contour map: summit heights show workspace memory." : "Contour map: summit heights show live window memory."}
              onReading={setReading}
            />
            {o.narrow ? null : hub}
            {ws.map((w, i) => {
              const p = at[i]
              const rows = byBox[w.id] ?? []
              const closed = rows.filter((r) => r.status === 'CLOSED').length
              const todos = w.todos.filter((t) => !t.done && !x.todoGone[t.id]).length
              return (
                <div key={w.id} className="ct-sl" data-anchor={p.anchor} data-asleep={w.live === 0 || undefined} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, ...shift(w.id) }}>
                  <span className="ct-peak" aria-hidden="true" />
                  <div
                    className="ct-sl-box"
                    data-ws={w.id}
                    data-nopan
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      const key = e.dataTransfer.getData('text/plain')
                      if (!key || d.live) return
                      set((c) => ({ moved: { ...c.moved, [key]: w.id } }))
                      d.doAct('Filed', `window to ${w.name}`)
                    }}
                  >
                    <div className="ct-sl-head" onPointerDown={drag(w.id)}>
                      <button type="button" className="ct-sl-name" onClick={() => openBox(w.id)}>
                        {w.name}
                      </button>
                      {w.urgent ? <b className="ct-urgent">Urgent</b> : null}
                    </div>
                    <div className="ct-sl-meta ct-num">
                      {o.narrow ? `${rows.length} windows` : `${rows.length} windows, ${closed} closed, ${todos} to dos`}
                    </div>
                    {!o.narrow ? (
                      <div className="ct-sl-meta ct-num">{w.live === 0 ? 'Asleep' : `${live[i].toFixed(2)} GB live`}</div>
                    ) : null}
                    {full && w.next ? <div className="ct-sl-next">Next: {w.next}</div> : null}
                    {full ? (
                      <ul className="ct-sl-wins" aria-label={`${w.name} windows`}>
                        {rows.map((win) => (
                          <li key={win.key}>
                            <button
                              type="button"
                              className="ct-win"
                              data-status={win.status}
                              draggable={!d.live}
                              onDragStart={(e) => e.dataTransfer.setData('text/plain', win.key)}
                              onClick={() => d.live ? d.flipWindow(win.origWs, win.index) : jumpTo(d, xa, win)}
                              title={d.live ? win.app : `${win.app}, ${win.memGb.toFixed(2)} GB, Space ${win.space}`}
                            >
                              <span className="ct-dot" aria-hidden="true" />
                              <span className="ct-win-t">
                                {win.app}: {win.title}
                              </span>
                              <span className="ct-win-st">{d.live ? (win.mode === 'live' ? 'Hide' : 'Focus') : win.status}</span>
                              {!d.live && <span className="ct-win-sp ct-num">S{win.space}</span>}
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </PanZoom>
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
                One line per {gbLabel(o.interval)} of {d.live ? 'workspace' : 'live'} memory, heavier every {gbLabel(o.interval * 5)}
              </span>
            )}
          </p>
        </div>
        {o.narrow ? <MobileWindows d={d} /> : null}
      </section>

      <aside className="ct-side ct-right" aria-label="Panels">
        {o.panels.size === 0 ? (
          <p className="ct-quiet">No panels. Turn them on in Control.</p>
        ) : null}
        {PANEL_ORDER.filter((id) => o.panels.has(id)).map((id) => {
          const close = (
            <button type="button" className="ct-x" aria-label={`Close ${PANEL_NAMES[id]}`} onClick={() => o.togglePanel(id)}>
              ✕
            </button>
          )
          switch (id) {
            case 'stats':
              return <StatsPanel key={id} d={d} close={close} />
            case 'tokens':
              return <TokensPanel key={id} d={d} close={close} />
            case 'playing':
              return <PlayingPanel key={id} d={d} close={close} />
            case 'status':
              return <StatusPanel key={id} d={d} close={close} />
            default:
              return <LogPanel key={id} d={d} close={close} />
          }
        })}
      </aside>
    </div>
  )
}

/** On a phone the map keeps only names; the windows are listed under it. */
function MobileWindows({ d }: { d: Demo }) {
  const xa = useX()
  const by = windowsByBox(d, xa.x)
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
            {(by[w.id] ?? []).map((win) => (
              <li key={win.key}>
                <button type="button" className="ct-win" data-status={win.status} onClick={() => d.live ? d.flipWindow(win.origWs, win.index) : jumpTo(d, xa, win)}>
                  <span className="ct-dot" aria-hidden="true" />
                  <span className="ct-win-t">{win.title}</span>
                  <span className="ct-win-st">{d.live ? (win.mode === 'live' ? 'Hide' : 'Focus') : win.status}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

type PanelProps = { d: Demo; close: React.ReactNode }

function StatsPanel({ d, close }: PanelProps) {
  const ws = d.view.workspaces
  const wins = ws.flatMap((w) => w.windows)
  const liveWins = wins.filter((w) => w.mode === 'live')
  const mem = ws.reduce((s, w) => s + w.memGb, 0)
  const liveMem = liveWins.reduce((s, w) => s + w.memGb, 0)
  const open = d.view.todos.filter((t) => !t.done).length
  return (
    <section className="ct-panel" aria-label="Stats">
      <Label as="h3" aside={close}>
        Stats
      </Label>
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
          <dd className="ct-num">{d.state.data.stats.freeHours.toFixed(1)} h</dd>
        </div>
        <div>
          <dt>Replies waiting</dt>
          <dd className="ct-num">{d.state.data.stats.repliesWaiting}</dd>
        </div>
        <div>
          <dt>Tokens today</dt>
          <dd className="ct-num">{d.state.data.stats.tokensToday}</dd>
        </div>
      </dl>
    </section>
  )
}

/** Thirty days of tokens in thousands: the sample fortnight and the sixteen days before it. */
const TOKENS_BEFORE = [1.9, 2.6, 0.8, 3.2, 4.1, 2.2, 0.5, 1.7, 3.8, 2.9, 1.4, 3.3, 4.6, 2.0, 0.9, 2.4]
const JOB_SHARE = [0.38, 0.3, 0.22, 0.1]

function TokensPanel({ d, close }: PanelProps) {
  const [range, setRange] = useState<7 | 14 | 30>(14)
  const TOKENS_14D = d.state.data.tokens14d
  const all = range === 30 ? [...TOKENS_BEFORE, ...TOKENS_14D] : TOKENS_14D
  const values = all.slice(-range)
  const [pick, setPick] = useState<number | null>(null)
  const i = pick !== null && pick < values.length ? pick : values.length - 1
  const at = new Date(d.state.data.now)
  const when = new Date(at.getFullYear(), at.getMonth(), at.getDate() - (values.length - 1 - i))
  const label = `${when.getDate()} ${when.toLocaleString('en-US', { month: 'short' })}`
  return (
    <section className="ct-panel" aria-label="Tokens">
      <Label as="h3" aside={close}>
        Tokens
      </Label>
      <div className="ct-choice" role="group" aria-label="Range">
        {([7, 14, 30] as const).filter((n) => !d.live || n !== 30).map((n) => (
          <button key={n} type="button" aria-pressed={range === n} onClick={() => { setRange(n); setPick(null) }}>
            {n}D
          </button>
        ))}
      </div>
      <p className="ct-panel-big">
        <span className="ct-stat">{values[i] ?? 0}K</span> <span className="ct-t3">on {label}, cap {d.state.capK}K</span>
      </p>
      <TokenProfile values={values} now={d.state.data.now} height={36} />
      <label className="ct-day-pick">
        <span className="ct-sr">Pick a day</span>
        <input type="range" min={0} max={Math.max(0, values.length - 1)} value={i} onChange={(e) => setPick(Number(e.target.value))} aria-valuetext={label} />
      </label>
      {!d.live && <ul className="ct-rows ct-rows-tight" aria-label={`By job on ${label}`}>
        {d.state.data.jobs.map((j, k) => (
          <li key={j.job} className="ct-row">
            <span className="ct-row-main">{j.job}</span>
            <span className="ct-row-meta ct-num">{((values[i] ?? 0) * (JOB_SHARE[k] ?? 0.05)).toFixed(1)}K</span>
          </li>
        ))}
      </ul>}
    </section>
  )
}

function PlayingPanel({ d, close }: PanelProps) {
  const { x, set } = useX()
  const np = d.view.nowPlaying
  const next = x.spotify === 'on' ? 'idle' : x.spotify === 'idle' ? 'closed' : 'on'
  return (
    <section className="ct-panel ct-playing" aria-label="Now playing">
      <Label
        as="h3"
        aside={
          <>
            {!d.live && <button type="button" className="ct-link ct-state-link" title="Show the next state" onClick={() => set({ spotify: next })}>
              {x.spotify === 'on' ? (np.playing ? 'Playing' : 'Paused') : x.spotify === 'idle' ? 'Idle' : 'Closed'}
            </button>}
            {close}
          </>
        }
      >
        Now playing
      </Label>
      {x.spotify === 'on' ? (
        <>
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
        </>
      ) : (
        <>
          <p className="ct-quiet">{x.spotify === 'idle' ? 'Nothing is playing.' : 'Spotify is not running.'}</p>
          <button type="button" className="ct-link" onClick={d.openSpotify}>
            Open Spotify
          </button>
        </>
      )}
    </section>
  )
}

const STATUS_ROWS: { name: string; from: string; page: 'inbox' | 'calendar' | 'workspaces' | 'models' | null }[] = [
  { name: 'Gmail', from: 'Google sync', page: 'inbox' },
  { name: 'Calendar', from: 'Google sync', page: 'calendar' },
  { name: 'Windows', from: 'Hammerspoon', page: null },
  { name: 'Chrome', from: 'Chrome extension', page: 'workspaces' },
  { name: 'Model', from: 'Ollama', page: 'models' },
]

function StatusPanel({ d, close }: PanelProps) {
  const { x } = useX()
  const rows = d.live ? d.state.data.status.map((s) => ({ ...s, page: STATUS_ROWS.find((r) => r.from === s.name)?.page ?? null })) : STATUS_ROWS.map((r) => {
    const s = d.state.data.status.find((z) => z.name === r.from)
    return { ...r, ok: r.name === 'Model' ? true : (s?.ok ?? true) && !x.backendDown, detail: r.name === 'Model' ? 'Claude Pro up, Ollama off' : (s?.detail ?? '') }
  })
  return (
    <section className="ct-panel" aria-label="Status">
      <Label as="h3" aside={close}>
        Status
      </Label>
      <ul className="ct-rows ct-rows-tight">
        {rows.map((s) => (
          <li key={s.name}>
            <button type="button" disabled={d.live && !s.page} className="ct-row ct-row-btn" data-bad={!s.ok || undefined} onClick={() => (s.page ? d.go(s.page) : d.doAct('Swept', 'all Spaces'))}>
              <span className="ct-okmark" aria-hidden="true" />
              <span className="ct-row-main">{s.name}</span>
              <span className="ct-row-meta">{s.name === 'Windows' ? `${s.detail}, sweep` : s.detail}</span>
              <span className="ct-sr">{s.ok ? ', up' : ', down'}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function LogPanel({ d, close }: PanelProps) {
  return (
    <section className="ct-panel" aria-label="Log">
      <Label as="h3" aside={close}>
        Log
      </Label>
      <ul className="ct-rows ct-rows-tight">
        {d.state.log.slice(0, 6).map((l, i) => (
          <li key={`${l.time}-${i}`} className="ct-row ct-log">
            <span className="ct-row-time ct-num">{l.time}</span>
            <span className="ct-row-main">
              {l.verb} {l.what}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
