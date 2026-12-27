// Cyber mono: the Map's five panels. Tokens, Status and Log stack in the dock under the third column; Stats and Now
// playing run along the low row. Each closes from its own head and comes back from Control.

import { useState, type ReactNode } from 'react'
import type { Hub } from '../../kit/hub'
import { tokenDates } from '../../kit/rules'
import type { Demo } from '../../useDemo'
import { post } from '../../../shell'
import { loadOf } from '../../kit/hubLive'
import { Head, IconBtn, Lead, Meter, Seg, Waiting } from './parts'
import type { Custom, PanelId } from './settings'
import { Tear } from './tear'

type Props = { d: Demo; hub: Hub; c: Custom; n: string }

function Panel({ id, n, title, c, extra, children }: { id: PanelId; n: string; title: string; c: Custom; extra?: ReactNode; children: ReactNode }) {
  return (
    <section className="cm-panel" data-panel={id} aria-label={title}>
      <Head n={n} title={title}>
        {extra}
        <IconBtn icon="cross" label={`Close ${title}`} onClick={() => c.set(id, false)} />
      </Head>
      {children}
    </section>
  )
}

const RANGES = [7, 14, 30].map((id) => ({ id, label: `${id}D` }))

export function Tokens({ d, hub, c, n }: Props) {
  const { v } = hub
  const [range, setRange] = useState(14)
  // Live, 30 days with each day's jobs; the gallery has 14 days and the runs.
  const month = d.live ? d.state.data.tokens30d : undefined
  const all = month ? month.map((x) => x.k) : v.tokens14d
  const kept = all.length
  const shown = Math.min(range, kept)
  const values = all.slice(-shown)
  const days = tokenDates(v.now.iso, shown)
  const max = Math.max(0, ...values)
  const [pick, setPick] = useState<string | null>(null)
  const found = days.findIndex((x) => x.date === pick)
  const at = found < 0 ? values.indexOf(max) : found
  const name = (i: number) => (i === shown - 1 ? 'Today' : days[i].date)
  // Live, the run list reaches back past today: an older run shows its weekday, today's its time.
  const runs = d.live ? v.runs.filter((r) => /[AP]M$/.test(r.time)) : v.runs
  const jobs: [string, number][] = month ? (month[month.length - shown + at]?.jobs ?? []).map((j) => [j.job, j.k]) : Object.entries(runs.reduce<Record<string, number>>((m, r) => ({ ...m, [r.job]: (m[r.job] ?? 0) + parseFloat(r.tokens) }), {})).sort((a, b) => b[1] - a[1])
  if (loadOf(d, 'models') !== 'ready' || !shown)
    return (
      <Panel id="tokens" n={n} title="Tokens" c={c}>
        <Waiting d={d} group="models" what="tokens">
          <p className="cm-soft">No token counts yet</p>
        </Waiting>
      </Panel>
    )
  return (
    <Panel id="tokens" n={n} title="Tokens" c={c} extra={<Seg label="Days shown" options={RANGES} value={range} onPick={setRange} />}>
      <p className="cm-tokens-pick">
        <span className="cm-px cm-big">{values[at]}K</span> {name(at)}
        {values[at] === max && ', the highest'}
        {range > kept && `, ${kept} days kept so far`}
      </p>
      <div className="cm-cols" style={{ gridTemplateColumns: `repeat(${shown}, 1fr)` }}>
        {values.map((k, i) => (
          <button key={days[i].date} type="button" aria-pressed={i === at} aria-label={`${name(i)}: ${k}K tokens`} onClick={() => setPick(days[i].date)}>
            <i style={{ height: `${max ? (k / max) * 100 : 0}%` }} />
          </button>
        ))}
      </div>
      <div className="cm-cols-x">
        <span>{days[0].date.replace(/^\w+, /, '')}</span>
        <span>Today</span>
      </div>
      <ul className="cm-byjob" aria-label={month ? `${name(at)} by job` : 'Today by job'}>
        {jobs.map(([job, k]) => (
          <li key={job}>
            <span>{job}</span>
            <span className="cm-px">{k.toFixed(1)}K</span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

export function Status({ d, hub, c, n }: Props) {
  const by = Object.fromEntries(hub.v.status.map((s) => [s.name, s]))
  const google = by['Google sync']
  const rows = [
    { name: 'Gmail', s: google, go: () => d.go('inbox') },
    { name: 'Calendar', s: google, go: () => d.go('calendar') },
    // Only a line: refreshing flips the screen through every Space, so it has a button that says so.
    { name: 'Windows', s: by.Hammerspoon, refresh: () => (d.live ? (post({ type: 'sweep' }), d.doAct('Refreshing', 'the window list')) : d.doAct('Refreshed', 'the window list')) },
    { name: 'Chrome', s: by['Chrome extension'], go: () => d.go('workspaces') },
    { name: 'Model', s: d.live ? by.Model : by.Ollama && { ...by.Ollama, detail: `Ollama ${by.Ollama.detail.toLowerCase()}` }, go: () => d.go('models') },
  ].filter((r) => r.s)
  return (
    <Panel id="status" n={n} title="Status" c={c}>
      <Waiting d={d} group="status" what="status" />
      <ul className="cm-statlist">
        {rows.map((r) => (
          <li key={r.name}>
            {r.go ? (
              <button type="button" onClick={r.go}>
                <i className="cm-sq" data-on={r.s.ok || undefined} aria-hidden />
                <span>{r.name}</span>
                <Lead />
                <span className="cm-soft">{r.s.detail}</span>
              </button>
            ) : (
              <>
                <i className="cm-sq" data-on={r.s.ok || undefined} aria-hidden />
                <span>{r.name}</span>
                <button type="button" className="cm-btn cm-btn-low" title="Your screen flips through every Space" onClick={r.refresh}>
                  Refresh
                </button>
                <Lead />
                <span className="cm-soft">{r.s.detail}</span>
              </>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  )
}

export function Log({ d, c, n }: Props) {
  return (
    <Panel id="log" n={n} title="Log" c={c}>
      {!d.state.log.length && <p className="cm-soft">Nothing yet</p>}
      <ul className="cm-statlist">
        {d.state.log.slice(0, 6).map((x, i) => (
          <li key={`${x.time}${x.what}${i}`}>
            <span className="cm-clip">
              {x.verb} {x.what}
            </span>
            <Lead />
            <span className="cm-px">{x.time}</span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

export function Stats({ d, hub, c, n }: Props) {
  const { v } = hub
  const wins = hub.workspaces.flatMap((w) => w.windows)
  const events = hub.events.filter((e) => e.day === v.now.day).reduce((h, e) => h + e.end - e.start, 0)
  const known = (group: 'workspaces' | 'week' | 'prep', x: string) => (loadOf(d, group) === 'ready' ? x : '…')
  const rows: [string, string][] = [
    ['Windows open', known('workspaces', `${wins.filter((w) => w.status === 'open').length} of ${wins.length}`)],
    ['In events today', known('week', `${events.toFixed(1)} h`)],
    ['Practice, week', known('prep', `${v.prep.hours} h`)],
    ['Reviews waiting', known('prep', String(v.reviews.filter((r) => !r.reviewed).length))],
  ]
  return (
    <Panel id="stats" n={n} title="Stats" c={c}>
      <dl className="cm-stats">
        {rows.map(([k, x]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd aria-hidden className="cm-lead" />
            <dd className="cm-px">{x}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}

/** Five bars that jump while a track plays. */
const Eq = () => (
  <span className="cm-eq" aria-hidden>
    <i /><i /><i /><i /><i />
  </span>
)

export function Playing({ d, c, n }: Props) {
  const t = d.view.nowPlaying
  return (
    <Panel id="playing" n={n} title="Now playing" c={c}>
      <p className="cm-play-title">
        <Tear value={t.title}>{t.title || 'Nothing playing'}</Tear> <span className="cm-soft">{t.artist}</span>
        {t.playing && <Eq />}
      </p>
      <Meter share={t.progress} label="Track progress" />
      <div className="cm-play-row">
        <span className="cm-px">
          {t.pos} / {t.length}
        </span>
        <button type="button" className="cm-btn cm-btn-icon" aria-label="Previous track" onClick={d.prevTrack}>
          ◀◀
        </button>
        <button type="button" className="cm-btn cm-btn-icon" aria-label={t.playing ? 'Pause' : 'Play'} onClick={d.togglePlay}>
          {t.playing ? '❚❚' : '▶'}
        </button>
        <button type="button" className="cm-btn cm-btn-icon" aria-label="Next track" onClick={d.nextTrack}>
          ▶▶
        </button>
        <button type="button" className="cm-btn cm-btn-low" onClick={d.openSpotify}>
          Spotify
        </button>
      </div>
    </Panel>
  )
}
