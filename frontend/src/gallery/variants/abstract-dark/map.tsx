// Abstract, white on black: the Map. The five workspaces sit on a ring around the Today hub on a canvas you pan
// and zoom; boxes and the hub move by their header and keep their place. Right panels are Stats, Tokens, Now
// playing, Status and Log, each hideable from its own head.

import { useState } from 'react'
import { asciiBar } from '../../demo'
import type { Demo } from '../../useDemo'
import { Canvas, dragProps, useZoom, wasDragged } from './canvas'
import { TOKENS_BEFORE, UNREAD, JOB_SHARE, windowRows, type WinRow } from './data'
import { nowOf, mapLayout } from './helpers'
import { Head, Seg, TodoList } from './parts'
import { useLocal, type Place } from './store'


export function MapScreen({ d }: { d: Demo }) {
  const v = d.view
  const { s } = useLocal()
  const layout = mapLayout(v.workspaces)
  const p = d.state.panels
  const any = Object.values(p).some(Boolean)
  const wins = windowRows(v.workspaces, s.closed, d.live)
  return (
    <div className={`ad-screen${any ? '' : ' is-wide-left'}`}>
      <section className="ad-side" aria-labelledby="ad-map-todo">
        <div>
          <Head id="ad-map-todo" aside={`${v.doneCount.done} of ${v.doneCount.total} done`}>
            To do
          </Head>
          <TodoList todos={v.todos} d={d} />
        </div>
      </section>

      <section className="ad-center is-canvas" aria-label="The workspaces on the map">
        <Canvas id="map" extent={layout.extent} label="Map canvas">
          <Hub d={d} center={layout.center} />
          {v.workspaces.map((w, i) => (
            <Box key={w.id} d={d} index={i} def={layout.place(i)} wins={wins.filter((x) => (s.boxOf[x.key] ?? x.ws) === w.id)} />
          ))}
        </Canvas>
      </section>

      {any ? (
        <section className="ad-side is-end" aria-label="Panels">
          {p.stats ? <StatsPanel d={d} /> : null}
          {p.tokens ? <TokensPanel d={d} /> : null}
          {p.playing ? <PlayingPanel d={d} /> : null}
          {p.status ? <StatusPanel d={d} /> : null}
          {p.log ? <LogPanel d={d} /> : null}
        </section>
      ) : null}
    </div>
  )
}

function Hub({ d, center }: { d: Demo; center: { x: number; y: number } }) {
  const { s, up } = useLocal()
  const z = useZoom()
  const pos = s.places['map:hub'] ?? { x: center.x - 120, y: center.y - 90, w: 240, h: 0 }
  const left = d.view.todos.filter((t) => !t.done).length
  const NOW = nowOf(d.state.data.now)
  const eventsLeft = d.state.data.events.filter((e) => e.end > NOW.hour).length
  const unread = d.state.data.mail.filter((m) => UNREAD[m.id]).length
  const drag = dragProps(
    () => pos,
    (x, y) => up((c) => ({ places: { ...c.places, 'map:hub': { ...pos, x, y } } })),
    z,
  )
  return (
    <div className="ad-box ad-hub-box" style={{ left: pos.x, top: pos.y, width: pos.w }}>
      <button
        type="button"
        className="ad-box-head"
        {...drag}
        onClick={() => {
          if (!wasDragged()) d.go('today')
        }}
        aria-label="Today hub. Drag to move, click to open Today"
      >
        <span className="ad-display ad-hub-title">Today</span>
        <span className="ad-meta">{NOW.dateShort}</span>
      </button>
      <ul className="ad-rows ad-box-rows">
        <li className="ad-kv">
          <span>To dos left</span>
          <span>{left}</span>
        </li>
        <li className="ad-kv">
          <span>Events left</span>
          <span>{eventsLeft}</span>
        </li>
        <li className="ad-kv">
          <span>{d.live ? 'Inbox' : 'Unread'}</span>
          <span>{d.live ? d.state.data.mail.length : unread}</span>
        </li>
      </ul>
    </div>
  )
}

function Box({ d, index, wins, def }: { d: Demo; index: number; wins: WinRow[]; def: Place }) {
  const { s, up } = useLocal()
  const z = useZoom()
  const w = d.view.workspaces[index]
  const pos = s.places[`map:${w.id}`] ?? def
  const closed = wins.filter((x) => x.state === 'CLOSED').length
  const open = d.view.todos.filter((t) => t.ws === w.id && !t.done).length
  const [over, setOver] = useState(false)
  const shown = d.live ? wins : wins.slice(0, 5)
  const drag = dragProps(
    () => pos,
    (x, y) => up((c) => ({ places: { ...c.places, [`map:${w.id}`]: { ...pos, x, y } } })),
    z,
  )
  const jump = (r: WinRow) => {
    if (d.live && r.index !== null) return d.flipWindow(r.ws, r.index)
    if (r.state === 'CLOSED') {
      up({ closed: { ...s.closed, [r.key]: false } })
      d.doAct('Reopened', r.title)
    } else d.doAct('Jumped to', r.title)
  }
  return (
    <div
      className={`ad-box${over ? ' is-over' : ''}`}
      style={{ left: pos.x, top: pos.y, width: pos.w }}
      onDragOver={(e) => {
        e.preventDefault()
        if (!d.live) setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        if (d.live) return
        const key = e.dataTransfer.getData('text/plain')
        const row = windowRows(d.view.workspaces, s.closed, d.live).find((x) => x.key === key)
        if (!row) return
        up({ boxOf: { ...s.boxOf, [key]: w.id } })
        d.doAct('Filed', `${row.title} to ${w.name}`)
      }}
    >
      <button
        type="button"
        className="ad-box-head"
        {...drag}
        onClick={() => {
          if (wasDragged()) return
          up({ paletteBox: w.id })
          d.openSwitcher()
        }}
        aria-label={`${w.name}. Drag to move, click to search inside it`}
      >
        <span className="ad-box-name">{w.name}</span>
        <span className="ad-meta">
          {wins.length} windows, {closed} closed, {open} to dos
        </span>
      </button>
      <ul className="ad-rows ad-box-rows">
        {shown.map((r) => (
          <li key={r.key}>
            <button
              type="button"
              className={`ad-winrow is-${r.state.toLowerCase()}`}
              draggable={!d.live}
              onDragStart={(e) => e.dataTransfer.setData('text/plain', r.key)}
              onClick={() => jump(r)}
              title={d.live ? r.state === 'OPEN' ? 'Hide window' : 'Show window' : `${r.app}, ${r.title}`}
            >
              <span className="ad-winrow-t">
                {r.app}, {r.title}
              </span>
              <span className="ad-meta">
                {r.state}{!d.live && ` · S${r.space}`}
              </span>
            </button>
          </li>
        ))}
        {!d.live && wins.length > 5 ? <li className="ad-meta ad-more">+{wins.length - 5} more</li> : null}
        {wins.length === 0 ? <li className="ad-meta ad-more">No windows.{!d.live && ' Drop one here.'}</li> : null}
      </ul>
    </div>
  )
}

// ---- right panels

function Panel({ d, id, title, aside, children }: { d: Demo; id: 'stats' | 'tokens' | 'playing' | 'status' | 'log'; title: string; aside?: string; children: React.ReactNode }) {
  return (
    <div className="ad-panel">
      <Head aside={aside} onClose={() => d.setPanel(id, false)}>
        {title}
      </Head>
      {children}
    </div>
  )
}

function StatsPanel({ d }: { d: Demo }) {
  const dc = d.view.doneCount
  const { stats: STATS, memBudgetGb } = d.state.data
  return (
    <Panel d={d} id="stats" title="Stats">
      <ul className="ad-rows">
        <li className="ad-kv"><span>Free time</span><span>{STATS.freeHours.toFixed(1)} h</span></li>
        <li className="ad-kv"><span>To dos done</span><span>{dc.done} of {dc.total}</span></li>
        <li className="ad-kv"><span>Replies waiting</span><span>{STATS.repliesWaiting}</span></li>
        <li className="ad-kv"><span>Tokens today</span><span>{STATS.tokensToday}</span></li>
        <li className="ad-kv"><span>Window memory</span><span>{STATS.memoryGb.toFixed(1)} of {memBudgetGb * 5} GB</span></li>
      </ul>
    </Panel>
  )
}

function TokensPanel({ d }: { d: Demo }) {
  const [range, setRange] = useState<7 | 14 | 30>(14)
  const { tokens14d, jobs: JOBS, now } = d.state.data
  const series = (range === 30 ? [...TOKENS_BEFORE, ...tokens14d] : tokens14d).slice(-range)
  const [pick, setPick] = useState<number | null>(null)
  const at = Math.max(0, Math.min(pick ?? series.length - 1, series.length - 1))
  const max = Math.max(1, ...series)
  const shown = series[at] ?? 0
  const today = new Date(now)
  const dayLabel = (i: number) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() - (series.length - 1 - i)).toLocaleString('en-US', { day: 'numeric', month: 'short' })
  return (
    <Panel d={d} id="tokens" title="Tokens" aside={series.length ? `${shown}K, ${dayLabel(at)}` : 'No days yet'}>
      <Seg label="Range" value={range} options={d.live ? [[7, '7D'], [14, '14D']] : [[7, '7D'], [14, '14D'], [30, '30D']]} onPick={(r) => { setRange(r); setPick(null) }} />
      <div className="ad-bars ad-bars-pick" role="group" aria-label="Tokens per day">
        {series.map((k, i) => (
          <button key={i} type="button" className={i === at ? 'is-today' : undefined} style={{ height: `${(k / max) * 100}%` }} onClick={() => setPick(i)} aria-label={`${dayLabel(i)}, ${k}K`} aria-pressed={i === at} />
        ))}
      </div>
      {!d.live && <><p className="ad-meta">By job{series.length ? `, ${dayLabel(at)}` : ''}</p>
      <ul className="ad-rows">
        {JOBS.map((j, i) => (
          <li key={j.job} className="ad-kv">
            <span>{j.job}</span>
            <span>{(shown * (JOB_SHARE[i] ?? 0)).toFixed(1)}K</span>
          </li>
        ))}
      </ul></>}
    </Panel>
  )
}

function PlayingPanel({ d }: { d: Demo }) {
  const np = d.view.nowPlaying
  const idle = !np.playing && np.posS === 0
  return (
    <Panel d={d} id="playing" title="Now playing" aside={np.playing ? 'Playing' : 'Paused'}>
      {idle ? (
        <p className="ad-t2">Nothing playing. Spotify is idle.</p>
      ) : (
        <>
          <p className="ad-np-title">{np.title}</p>
          <p className="ad-t2">
            {np.artist}, {np.album}
          </p>
          <p className="ad-np-bar" role="img" aria-label={`${np.pos} of ${np.length}`}>
            {asciiBar(np.progress, 18)}
          </p>
          <p className="ad-meta">
            {np.pos} of {np.length}
          </p>
        </>
      )}
      <div className="ad-np-ctl">
        <button type="button" className="ad-btn" onClick={d.prevTrack} aria-label="Previous track">
          Prev
        </button>
        <button type="button" className="ad-btn is-primary" onClick={d.togglePlay}>
          {np.playing ? 'Pause' : 'Play'}
        </button>
        <button type="button" className="ad-btn" onClick={d.nextTrack} aria-label="Next track">
          Next
        </button>
      </div>
      <p>
        <button type="button" className="ad-link" onClick={d.openSpotify}>
          Open Spotify
        </button>
      </p>
    </Panel>
  )
}

function StatusPanel({ d }: { d: Demo }) {
  const by = (n: string) => d.state.data.status.find((x) => x.name === n)
  const rows: { name: string; src: string; go: () => void; extra?: React.ReactNode }[] = [
    { name: 'Gmail', src: 'Google sync', go: () => d.go('inbox') },
    { name: 'Calendar', src: 'Google sync', go: () => d.go('calendar') },
    { name: 'Windows', src: 'Hammerspoon', go: () => d.go('workspaces') },
    { name: 'Chrome', src: 'Chrome extension', go: () => d.go('workspaces') },
    { name: 'Model', src: 'Ollama', go: () => d.go('models') },
  ]
  return (
    <Panel d={d} id="status" title="Status">
      <ul className="ad-rows">
        {rows.map((r) => {
          const x = by(r.src)
          return (
            <li key={r.name} className="ad-statusrow">
              <button type="button" className="ad-pick" onClick={r.go} style={{ paddingLeft: 0 }}>
                <span>
                  <i className={`ad-dot ${x?.ok ? 'is-on' : 'is-off'}`} aria-hidden="true" />
                  {r.name}
                </span>
                <span className="ad-meta">{x?.detail}</span>
              </button>
              {!d.live && r.name === 'Windows' ? (
                <button type="button" className="ad-link" onClick={() => d.doAct('Swept', 'all Spaces')}>
                  Sweep
                </button>
              ) : null}
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

function LogPanel({ d }: { d: Demo }) {
  return (
    <Panel d={d} id="log" title="Log" aside="last 6">
      <ul className="ad-rows">
        {d.state.log.slice(0, 6).map((l, i) => (
          <li key={i} className="ad-kv">
            <span>
              {l.verb} {l.what}
            </span>
            <span>{l.time}</span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
