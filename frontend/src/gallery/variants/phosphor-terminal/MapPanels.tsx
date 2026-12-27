// The Map's right panels as readings: each one's name leads to its number, and a click opens it in place. One is
// open at a time; the cross takes a panel away until Control brings it back.

import { useState, type ReactNode } from 'react'
import type { Hub } from '../../kit/hub'
import { tokenDates } from '../../kit/rules'
import type { Demo } from '../../useDemo'
import { post } from '../../../shell'
import { readings } from './levels'
import { read as whenReady, waiting } from './live'
import { IconBtn, Leader, Seg } from './parts'
import { PANELS, type Custom, type PanelId } from './settings'

export function TokenBars({ values, picked, onPick, dates }: { values: number[]; picked: number; onPick: (i: number) => void; dates: string[] }) {
  const max = Math.max(...values, 1)
  return (
    <div className="pt-tbars" role="group" aria-label="Tokens per day">
      {values.map((k, i) => (
        <button key={dates[i]} type="button" aria-pressed={i === picked} aria-label={`${dates[i]}, ${k}K tokens`} title={`${dates[i]}, ${k}K`} onClick={() => onPick(i)}>
          <span style={{ height: `${Math.max(3, (k / max) * 100)}%` }} />
        </button>
      ))}
    </div>
  )
}

function Tokens({ d, hub }: { d: Demo; hub: Hub }) {
  const { v } = hub
  const [range, setRange] = useState(14)
  const [pick, setPick] = useState<string | null>(null)
  // Live, 30 days with each day's jobs; the gallery has 14 days and the runs.
  const month = d.live ? d.state.data.tokens30d : undefined
  const all = month ? month.map((x) => x.k) : v.tokens14d
  const kept = all.length
  const n = Math.min(range, kept)
  const values = all.slice(-n)
  const dates = tokenDates(v.now.iso, n).map((x) => x.date)
  const found = pick ? dates.indexOf(pick) : -1
  const at = found < 0 ? n - 1 : found
  const byJob: [string, number][] = month ? (month[month.length - n + at]?.jobs ?? []).map((j) => [j.job, j.k]) : Object.entries(v.runs.filter((r) => !d.live || /\d/.test(r.time)).reduce<Record<string, number>>((m, r) => ({ ...m, [r.job]: (m[r.job] ?? 0) + parseFloat(r.tokens) }), {})).sort((a, b) => b[1] - a[1])
  const wait = waiting(d, 'models')
  if (wait || !kept) return <p className="pt-quiet">{wait ?? 'No tokens yet.'}</p>
  return (
    <>
      <div className="pt-pair">
        <Seg label="Range" value={range} options={[7, 14, 30].map((r) => ({ id: r, label: `${r}D` }))} onPick={setRange} />
        <span className="pt-mono">
          {at === n - 1 ? 'Today' : dates[at]}, {values[at]}K
        </span>
      </div>
      <TokenBars values={values} dates={dates} picked={at} onPick={(i) => setPick(dates[i])} />
      {range > kept && <p className="pt-dim">{kept} days kept so far</p>}
      {(month || at === n - 1) && (
        <ul className="pt-jobs2">
          {byJob.map(([job, k]) => (
            <li key={job} className="pt-pair">
              <span>{job}</span>
              <span className="pt-mono">{k.toFixed(1)}K</span>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function Playing({ d }: { d: Demo }) {
  const t = d.view.nowPlaying
  if (d.live && !t.title)
    return (
      <>
        <p className="pt-quiet">Nothing playing.</p>
        <button type="button" className="pt-btn" onClick={d.openSpotify}>
          Open Spotify
        </button>
      </>
    )
  return (
    <>
      <p>
        {t.title} <span className="pt-dim">{t.artist}, {t.album}</span>
      </p>
      <div className="pt-pair pt-track">
        <span className="pt-mono">{t.pos}</span>
        <div className="pt-bar" role="progressbar" aria-label="Track progress" aria-valuenow={Math.round(t.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${t.progress * 100}%` }} />
        </div>
        <span className="pt-mono">{t.length}</span>
      </div>
      <div className="pt-btns">
        <button type="button" className="pt-btn" onClick={d.prevTrack}>
          Prev
        </button>
        <button type="button" className="pt-btn" onClick={d.togglePlay}>
          {t.playing ? 'Pause' : 'Play'}
        </button>
        <button type="button" className="pt-btn" onClick={d.nextTrack}>
          Next
        </button>
        <button type="button" className="pt-btn" onClick={d.openSpotify}>
          Open Spotify
        </button>
      </div>
    </>
  )
}

function statusRows(d: Demo, hub: Hub) {
  const by = Object.fromEntries(hub.v.status.map((s) => [s.name, s]))
  const google = by['Google sync']
  return [
    { name: 'Gmail', s: google, go: () => d.go('inbox') },
    { name: 'Calendar', s: google, go: () => d.go('calendar') },
    // Only a line: refreshing flips the screen through every Space, so it has a button that says so.
    { name: 'Windows', s: by.Hammerspoon, refresh: () => (d.live ? post({ type: 'sweep' }) : d.doAct('Refreshed', 'the window list')) },
    { name: 'Chrome', s: by['Chrome extension'], go: () => d.go('workspaces') },
    { name: 'Notes', s: by['Notes git'], go: () => d.go('notes') },
    { name: 'Model', s: by.Ollama ? { ...by.Ollama, detail: `Ollama ${by.Ollama.detail.toLowerCase()}` } : by.Model, go: () => d.go('models') },
  ].filter((r) => r.s)
}

export function MapPanels({ d, hub, c }: { d: Demo; hub: Hub; c: Custom }) {
  const [open, setOpen] = useState<PanelId | null>('stats')
  const read = readings(hub, d.state.capK, d.live)
  const rows = statusRows(d, hub)
  const log = d.state.log.slice(0, 6)
  const t = hub.v.nowPlaying
  const value: Record<PanelId, string> = {
    stats: 'Today',
    tokens: whenReady(d, read.tokens, 'models').value,
    playing: t.title || 'Nothing',
    status: waiting(d, 'status') ?? `${rows.filter((r) => r.s.ok).length} of ${rows.length} up`,
    log: log[0]?.time ?? 'Empty',
  }
  const body: Record<PanelId, () => ReactNode> = {
    stats: () => (
      <dl className="pt-reads pt-reads-sm">
        {[whenReady(d, read.memory, 'workspaces'), whenReady(d, read.load, 'week', 'todos'), whenReady(d, read.done, 'todos'), whenReady(d, read.replies, 'mail')].map((r) => (
          <Leader key={r.id} r={r} />
        ))}
      </dl>
    ),
    tokens: () => <Tokens d={d} hub={hub} />,
    playing: () => <Playing d={d} />,
    status: () => (
      <ul className="pt-lines">
        {waiting(d, 'status') && <li className="pt-quiet">{waiting(d, 'status')}</li>}
        {rows.map((r) => (
          <li key={r.name}>
            {r.go ? (
              <button type="button" onClick={r.go}>
                <span>{r.name}</span>
                <i aria-hidden />
                <span className={r.s.ok ? undefined : 'pt-warn'}>{r.s.detail}</span>
              </button>
            ) : (
              <div className="pt-line">
                <span>{r.name}</span>
                <button type="button" className="pt-tb pt-refresh" title="Your screen flips through every Space" onClick={r.refresh}>
                  Refresh
                </button>
                <i aria-hidden />
                <span className={r.s.ok ? undefined : 'pt-warn'}>{r.s.detail}</span>
              </div>
            )}
          </li>
        ))}
      </ul>
    ),
    log: () => (
      <ul className="pt-log">
        {log.map((x, i) => (
          <li key={`${x.time}${x.what}${i}`}>
            <span>{x.time}</span> {x.verb} {x.what}
          </li>
        ))}
      </ul>
    ),
  }
  return (
    <div className="pt-panels">
      {PANELS.filter((p) => c.values[p.id]).map((p) => (
        <section key={p.id} aria-label={p.label} data-open={open === p.id || undefined}>
          <header>
            <button type="button" className="pt-panel-head" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>
              <span>{p.label}</span>
              <span>{value[p.id]}</span>
            </button>
            <IconBtn icon="close" label={`Close ${p.label}`} onClick={() => c.set(p.id, false)} />
          </header>
          {open === p.id && <div className="pt-panel-body">{body[p.id]()}</div>}
        </section>
      ))}
    </div>
  )
}
