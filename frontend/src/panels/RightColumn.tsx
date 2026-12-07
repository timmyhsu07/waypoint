import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  createTask,
  getRuns,
  getStatus,
  getUsage,
  type NodeRow,
  type RunLogRow,
  type Status,
  type Task,
  type Today,
  type Usage,
  type WindowRow,
} from '../api'
import { isoDate } from '../calendar/week'
import { PANELS, type PanelId, type Panels } from '../control'
import type { View } from '../nav'
import { SectionHead } from '../pages/SectionHead'
import { post } from '../shell'
import { parseTask } from '../tasks/parse'
import { emit } from '../ui'
import { useNow } from '../useNow'
import { logRows } from './log'
import { NowPlaying } from './NowPlaying'
import { searchHits, type Hit } from './search'
import { statRows } from './stats'
import { spotifyMeta } from './spotify'
import { statusMeta, statusRows, type StatusRow } from './status'
import { useSpotify } from './useSpotify'
import { Tokens, type Range } from './TokensPanel'
import './panels.css'

/** Log and Status look again this often while the Map is shown. */
const REFRESH_MS = 30_000
const LEADER = ' ·'.repeat(60)

export type MapData = { nodes: NodeRow[]; windows: WindowRow[]; tasks: Task[]; today: Today | null }

type Props = {
  panels: Panels
  onHide: (id: PanelId) => void
  /** The Map is the page shown and the palette is closed. */
  active: boolean
  /** Changes on each show of Waypoint. */
  shown: number
  data: MapData | null
  onOpenBox: (view: View) => void
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/** Looks again on each show and every REFRESH_MS while the Map is shown. */
function useRefresh(active: boolean, shown: number, load: () => void): void {
  useEffect(() => {
    if (!active) return
    load()
    const t = window.setInterval(load, REFRESH_MS)
    return () => window.clearInterval(t)
  }, [active, shown, load])
}

function Head({ id, meta, onHide }: { id: PanelId; meta?: string; onHide: (id: PanelId) => void }) {
  const p = PANELS.find((x) => x.id === id)!
  return <SectionHead ix={p.ix} title={p.label} meta={meta} onClose={() => onHide(id)} />
}

function Stats({ data, tokensToday }: { data: MapData | null; tokensToday: number | null }) {
  const now = useNow()
  return (
    <div className="sb">
      {statRows(data?.today ?? null, tokensToday, now).map((s) => (
        <div key={s.k} className="stat-row">
          <span className="k" style={{ flex: 'none' }}>
            {s.k}
          </span>
          <span className="leader">{LEADER}</span>
          <span className="big">{s.v}</span>
          <span className="k stat-u">{s.u}</span>
        </div>
      ))}
    </div>
  )
}

function Search({ data, onOpenBox }: { data: MapData | null; onOpenBox: (view: View) => void }) {
  const [q, setQ] = useState('')
  const hits = useMemo(() => (data ? searchHits(q, data) : []), [q, data])

  const pick = (h: Hit) => {
    setQ('')
    if (h.kind === 'BOX') onOpenBox({ kind: 'node', node: h.node, title: h.label })
    else if (h.kind === 'TO DO') emit({ type: 'page', page: 'today' })
    else post({ type: 'focus', wid: h.wid, space: h.space })
  }

  const add = () => {
    const r = parseTask(q, data?.nodes ?? [], isoDate(new Date()))
    if (!r.ok) return emit({ type: 'status', text: r.error })
    createTask(r.task)
      .then(() => {
        setQ('')
        emit({ type: 'tasks' })
        emit({ type: 'status', text: 'Added to do' })
      })
      .catch((e: unknown) => emit({ type: 'status', text: errorText(e) }))
  }

  return (
    <div className="sb">
      <div className="srch">
        <label htmlFor="wp-q" className="v">
          &gt;
        </label>
        <input
          id="wp-q"
          autoComplete="off"
          spellCheck={false}
          value={q}
          placeholder="BOXES, TO DOS, WINDOWS_"
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && q !== '') {
              e.preventDefault()
              e.stopPropagation()
              setQ('')
            } else if (e.key === 'Enter' && q.trim() !== '') {
              e.preventDefault()
              if (hits.length > 0) pick(hits[0])
              else add()
            }
          }}
        />
      </div>
      {hits.length > 0 ? (
        <div className="hits">
          {hits.map((h, i) => (
            <button key={h.key} className={i === 0 ? 'hit first' : 'hit'} onClick={() => pick(h)}>
              <span className="k">{h.kind}</span>
              <span className="hit-l">{h.label}</span>
              <span className="k">{i === 0 ? '↵' : ''}</span>
            </button>
          ))}
        </div>
      ) : q.trim() !== '' ? (
        <div className="k" style={{ marginTop: 6 }}>
          No match · Enter adds it as a to do
        </div>
      ) : null}
    </div>
  )
}

function StatusRows({ rows }: { rows: StatusRow[] | null }) {
  if (rows === null) return <div className="sb k">Loading</div>
  const open = (r: StatusRow) => {
    if (r.id === 'gmail') emit({ type: 'page', page: 'inbox' })
    else if (r.id === 'calendar') emit({ type: 'page', page: 'calendar' })
    else if (r.id === 'windows') post({ type: 'sweep' })
    else if (r.id === 'model') emit({ type: 'page', page: 'models' })
  }
  return (
    <div className="sb">
      {rows.map((r) => (
        <button
          key={r.id}
          className={r.down ? 'tr st-row down' : 'tr st-row'}
          disabled={r.id === 'chrome'}
          title={r.id === 'windows' ? 'Sweep all Spaces' : undefined}
          onClick={() => open(r)}
        >
          <span>{r.label}</span>
          <span className="v">{r.val}</span>
        </button>
      ))}
    </div>
  )
}

function Log({ runs, failed }: { runs: RunLogRow[] | null; failed: boolean }) {
  if (failed) return <div className="sb k">Couldn't read the run log</div>
  if (runs === null) return <div className="sb k">Loading</div>
  if (runs.length === 0) return <div className="sb k">Nothing has run yet</div>
  return (
    <div className="sb log" aria-live="polite">
      {logRows(runs).map((g, i) => (
        <div key={i} className={g.down ? 'log-row down' : 'log-row'}>
          <span>{g.t}</span>
          <b>{g.a}</b>
          <span className="log-m">{g.m}</span>
        </div>
      ))}
    </div>
  )
}

/**
 * O12: the Map's right column (310 px), the panels Control [+] has on, in the draft's order: 06 Stats, 07 Tokens,
 * 08 Search, 09 Now playing, 10 Status, 11 Log. Each ✕ turns its panel off.
 */
export function RightColumn({ panels, onHide, active, shown, data, onOpenBox }: Props) {
  const [runs, setRuns] = useState<RunLogRow[] | null>(null)
  const [runsFailed, setRunsFailed] = useState(false)
  const loadRuns = useMemo(
    () => () => {
      if (!panels.log) return
      getRuns(6)
        .then((r) => {
          setRuns(r)
          setRunsFailed(false)
        })
        .catch(() => setRunsFailed(true))
    },
    [panels.log],
  )
  useRefresh(active, shown, loadRuns)

  // K11: tokens per day for Tokens, and today's for Stats.
  const [range, setRange] = useState<Range>(14)
  const [usage, setUsage] = useState<Usage | null>(null)
  const loadUsage = useMemo(
    () => () => {
      if (!panels.tokens && !panels.stats) return
      getUsage(range)
        .then(setUsage)
        .catch(() => {})
    },
    [panels.tokens, panels.stats, range],
  )
  useRefresh(active, shown, loadUsage)

  // O6: Gmail, Calendar, windows, Chrome and the model.
  const [status, setStatus] = useState<Status | null>(null)
  const loadStatus = useMemo(
    () => () => {
      if (!panels.status) return
      getStatus()
        .then(setStatus)
        .catch(() => {})
    },
    [panels.status],
  )
  useRefresh(active, shown, loadStatus)
  const now = useNow().getTime()
  const rows = status ? statusRows(status, now) : null

  // O14: what Spotify plays.
  const spotify = useSpotify(active && panels.music)

  const sections: Record<PanelId, ReactNode> = {
    stats: (
      <>
        <Head id="stats" meta="today" onHide={onHide} />
        <Stats data={data} tokensToday={usage?.cap.tokens_today ?? null} />
      </>
    ),
    tokens: (
      <>
        <Head id="tokens" meta="per day" onHide={onHide} />
        <Tokens usage={usage} range={range} onRange={setRange} />
      </>
    ),
    search: (
      <>
        <Head id="search" meta="⌘K" onHide={onHide} />
        <Search data={data} onOpenBox={onOpenBox} />
      </>
    ),
    music: (
      <>
        <Head id="music" meta={spotify.st ? spotifyMeta(spotify.st) : undefined} onHide={onHide} />
        <NowPlaying st={spotify.st} press={spotify.press} />
      </>
    ),
    status: (
      <>
        <Head id="status" meta={rows ? statusMeta(rows) : undefined} onHide={onHide} />
        <StatusRows rows={rows} />
      </>
    ),
    log: (
      <>
        <Head id="log" meta="last 6" onHide={onHide} />
        <Log runs={runs} failed={runsFailed} />
      </>
    ),
  }

  return (
    <div className="pane rcol">
      {PANELS.filter((p) => panels[p.id]).map((p) => (
        <section key={p.id} aria-label={p.label}>
          {sections[p.id]}
        </section>
      ))}
    </div>
  )
}
