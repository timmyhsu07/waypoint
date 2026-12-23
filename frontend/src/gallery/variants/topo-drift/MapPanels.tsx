// Topo drift: the Map's right margin, where a survey sheet keeps its notes: Stats, Tokens, Now playing, Status and
// Log. Each closes from its own head and comes back from Control.

import { useState, type ReactNode } from 'react'
import type { Demo } from '../../useDemo'
import type { Hub } from '../../kit/hub'
import { gb, liveGb, span } from './model'
import { tokenDates } from './rules'
import type { Custom, PanelId } from './settings'

function Panel({ id, title, c, children }: { id: PanelId; title: string; c: Custom; children: ReactNode }) {
  return (
    <section className="td-panel" aria-label={title}>
      <header>
        <h2 className="td-h2">{title}</h2>
        <button type="button" className="td-x" aria-label={`Close ${title}`} onClick={() => c.set(id, false)}>
          ×
        </button>
      </header>
      {children}
    </section>
  )
}

const kTokens = (t: string) => parseFloat(t)

/** Tokens per day as a skyline; pick a day to read it. */
export function TokenDays({ values, days, height = 72, picked, onPick }: { values: number[]; days: { label: string; date: string }[]; height?: number; picked: number; onPick: (i: number) => void }) {
  const max = Math.max(...values, 1)
  return (
    <div className="td-days" style={{ height }} role="group" aria-label="Tokens per day">
      {values.map((k, i) => (
        <button key={days[i].date} type="button" aria-pressed={i === picked} aria-label={`${days[i].date}, ${k}K tokens`} onClick={() => onPick(i)}>
          <span style={{ height: `${Math.max(2, (k / max) * 100)}%` }} />
        </button>
      ))}
    </div>
  )
}

function Tokens({ hub }: { hub: Hub }) {
  const { v } = hub
  const [range, setRange] = useState(14)
  const kept = v.tokens14d.length
  const n = Math.min(range, kept)
  const values = v.tokens14d.slice(-n)
  const days = tokenDates(v.now.iso, n)
  const [pick, setPick] = useState<string | null>(null)
  const i = Math.max(0, pick ? days.findIndex((x) => x.date === pick) : n - 1)
  const at = pick && days.some((x) => x.date === pick) ? i : n - 1
  const byJob = Object.entries(v.runs.reduce<Record<string, number>>((m, r) => ({ ...m, [r.job]: (m[r.job] ?? 0) + kTokens(r.tokens) }), {})).sort((a, b) => b[1] - a[1])
  return (
    <>
      <div className="td-segs" role="group" aria-label="Range">
        {[7, 14, 30].map((r) => (
          <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>
            {r}D
          </button>
        ))}
      </div>
      <TokenDays values={values} days={days} picked={at} onPick={(k) => setPick(days[k].date)} />
      <p className="td-pair">
        <span>{at === n - 1 ? 'Today' : days[at].date}</span>
        <b className="td-num">{values[at]}K</b>
      </p>
      {range > kept && <p className="td-small">{kept} days kept so far</p>}
      {at === n - 1 && (
        <ul className="td-pairs">
          {byJob.map(([job, k]) => (
            <li key={job} className="td-pair">
              <span>{job}</span>
              <span className="td-num">{k.toFixed(1)}K</span>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export function Playing({ d }: { d: Demo }) {
  const t = d.view.nowPlaying
  return (
    <>
      <p className="td-track">
        <b>{t.title}</b>
        <span>
          {t.artist}, {t.album}
        </span>
      </p>
      <div className="td-meter" role="progressbar" aria-label="Track progress" aria-valuenow={Math.round(t.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${t.progress * 100}%` }} />
      </div>
      <p className="td-pair td-small">
        <span className="td-num">{t.pos}</span>
        <span>{t.playing ? 'Playing' : 'Paused'}</span>
        <span className="td-num">{t.length}</span>
      </p>
      <div className="td-row-btns">
        <button type="button" className="td-btn" onClick={d.prevTrack}>
          Prev
        </button>
        <button type="button" className="td-btn" onClick={d.togglePlay}>
          {t.playing ? 'Pause' : 'Play'}
        </button>
        <button type="button" className="td-btn" onClick={d.nextTrack}>
          Next
        </button>
        <button type="button" className="td-btn td-btn-quiet" onClick={d.openSpotify}>
          Spotify
        </button>
      </div>
    </>
  )
}

function Status({ d, hub }: { d: Demo; hub: Hub }) {
  const by = Object.fromEntries(hub.v.status.map((s) => [s.name, s]))
  const google = by['Google sync']
  const rows = [
    { name: 'Gmail', s: google, go: () => d.go('inbox') },
    { name: 'Calendar', s: google, go: () => d.go('calendar') },
    { name: 'Windows', s: by.Hammerspoon, go: () => d.doAct('Swept', 'every Space for windows') },
    { name: 'Chrome', s: by['Chrome extension'], go: () => d.go('workspaces') },
    { name: 'Notes', s: by['Notes git'], go: () => d.go('notes') },
    { name: 'Model', s: by.Ollama && { ...by.Ollama, detail: `Ollama ${by.Ollama.detail.toLowerCase()}` }, go: () => d.go('models') },
  ].filter((r) => r.s)
  return (
    <ul className="td-pairs">
      {rows.map((r) => (
        <li key={r.name}>
          <button type="button" className="td-pair td-statrow" onClick={r.go}>
            <span>
              <i className={`td-dot${r.s.ok ? ' is-on' : ''}`} aria-hidden="true" /> {r.name}
            </span>
            <span className="td-small">{r.s.detail}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

export function MapPanels({ d, hub, c }: { d: Demo; hub: Hub; c: Custom }) {
  const { v } = hub
  const on = c.values
  const done = hub.todos.filter((t) => t.done).length
  const stats: [string, string][] = [
    ['Free time left', span(v.freeTime.freeMin)],
    ['To dos done', `${done} of ${hub.todos.length}`],
    ['Memory live', gb(hub.workspaces.reduce((n, w) => n + liveGb(w), 0))],
    ['Practice this week', `${v.prep.hours} h`],
  ]
  return (
    <aside className="td-rail" aria-label="Panels">
      {on.stats && (
        <Panel id="stats" title="Stats" c={c}>
          <ul className="td-pairs">
            {stats.map(([k, x]) => (
              <li key={k} className="td-pair">
                <span>{k}</span>
                <b className="td-num">{x}</b>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {on.tokens && (
        <Panel id="tokens" title="Tokens" c={c}>
          <Tokens hub={hub} />
        </Panel>
      )}
      {on.playing && (
        <Panel id="playing" title="Now playing" c={c}>
          <Playing d={d} />
        </Panel>
      )}
      {on.status && (
        <Panel id="status" title="Status" c={c}>
          <Status d={d} hub={hub} />
        </Panel>
      )}
      {on.log && (
        <Panel id="log" title="Log" c={c}>
          <ul className="td-pairs">
            {d.state.log.slice(0, 6).map((x, i) => (
              <li key={`${x.time}${x.what}${i}`} className="td-pair">
                <span>
                  {x.verb} {x.what}
                </span>
                <span className="td-small td-num">{x.time}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </aside>
  )
}
