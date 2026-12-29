// Terminal: the bar under the Map with tokens, status and log. It opens and closes; each part is also turned on or off in
// Control, or with `panel <name>`.

import { Fragment, useMemo } from 'react'
import { tokenDates } from '../../kit/rules'
import { wait } from './ctx'
import { columns } from './dots'
import { RANGES, byJob, dayJobs, dayValues, todays } from './helpers'
import { Pic, Seg, type Ctx } from './parts'

/** Tokens per day as columns; pick a day to read it. */
export function TokenDays({ ctx, days: n }: { ctx: Ctx; days: number }) {
  const { v } = ctx.hub
  const all = dayValues(ctx.d.state.data.tokens30d, v.tokens14d)
  const kept = Math.min(n, all.length)
  const values = all.slice(all.length - kept)
  const picked = kept - 1 - ctx.ui.ago
  const key = values.join()
  const draw = useMemo(() => columns(key ? key.split(',').map(Number) : [], picked), [key, picked])
  const days = tokenDates(v.now.iso, kept)
  return (
    <div className="ex-days" role="group" aria-label="Tokens per day">
      <Pic draw={draw} ms={60_000} />
      {values.map((k, i) => (
        <button key={kept - 1 - i} type="button" aria-pressed={i === picked} aria-label={`${days[i].date}, ${k}K tokens`} title={`${days[i].date}, ${k}K`} onClick={() => ctx.run(`tokens ago ${kept - 1 - i}`)} />
      ))}
    </div>
  )
}

/** The picked day in words: "Today 3.1K", and by job. */
export function DayLine({ ctx }: { ctx: Ctx }) {
  const { v } = ctx.hub
  const { ago, range } = ctx.ui
  const day = tokenDates(v.now.iso, ago + 1)[0]
  const { tokens30d } = ctx.d.state.data
  const all = dayValues(tokens30d, v.tokens14d)
  const none = wait(ctx, 'models') ?? (all.length ? null : 'No tokens yet')
  if (none) return <p className="dim">{none}</p>
  const jobs = dayJobs(tokens30d, ago) ?? (ago ? [] : byJob(ctx.d.live ? todays(v.runs) : v.runs))
  return (
    <p className="dim">
      <b>
        {ago === 0 ? 'Today' : day.date} {all[all.length - 1 - ago]}K
      </b>
      {jobs.map(([j, k]) => `, ${j.toLowerCase()} ${k.toFixed(1)}K`).join('')}
      {range > all.length && `, ${all.length} days kept`}
    </p>
  )
}

function Status({ ctx }: { ctx: Ctx }) {
  const list = ctx.hub.v.status
  const page: Record<string, string> = { 'Google sync': 'inbox', 'Chrome extension': 'workspaces', Model: 'models', Ollama: 'models' }
  if (!list.length) return <p className="dim">{wait(ctx, 'status') ?? 'No status'}</p>
  return (
    <ul className="ex-stat">
      {list.map((s) => (
        <li key={s.name} data-bad={!s.ok || undefined}>
          {page[s.name] ? (
            <button type="button" title={page[s.name]} onClick={() => ctx.run(page[s.name])}>
              {s.name}
            </button>
          ) : (
            <b>{s.name}</b>
          )}
          <span>{s.detail}</span>
          {s.name === 'Hammerspoon' && (
            // Refreshing flips the screen through every Space, so it has a button that says so.
            <button type="button" className="ex-lk" title="Your screen flips through every Space" onClick={() => ctx.run('sweep')}>
              refresh windows
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}

export function SystemBar({ ctx }: { ctx: Ctx }) {
  const { v } = ctx.hub
  const { values: on, set } = ctx.c
  if (!on.tokens && !on.status && !on.log) return null
  const open = on.system
  const bad = v.status.filter((s) => !s.ok)
  const { log } = ctx.d.state
  const parts: [boolean, string, React.ReactNode, React.ReactNode][] = [
    [on.tokens, 'Tokens', wait(ctx, 'models') ?? `${v.tokensTodayK}K of ${ctx.d.state.capK}K today`, (
      <>
        <TokenDays ctx={ctx} days={ctx.ui.range} />
        <div className="ex-split">
          <DayLine ctx={ctx} />
          <Seg label="Days" value={ctx.ui.range} of={RANGES} onPick={(n) => ctx.run(`tokens ${n}`)} />
        </div>
      </>
    )],
    [on.status, 'Status', wait(ctx, 'status') ?? (bad.length ? `${bad.map((s) => s.name).join(', ')}: ${bad[0].detail.toLowerCase()}` : `${v.status.length} of ${v.status.length} fine`), <Status ctx={ctx} />],
    [on.log, 'Log', log[0] ? `${log[0].time}, ${log[0].verb.toLowerCase()} ${log[0].what}` : 'nothing yet', (
      <ul className="ex-log">
        {!log.length && <li className="dim">Nothing yet</li>}
        {log.slice(0, 5).map((l, i) => (
          <li key={i}>
            <span>{l.time}</span>
            {l.verb} {l.what}
          </li>
        ))}
      </ul>
    )],
  ]
  const shown = parts.filter(([is]) => is)
  return (
    <section className="ex-sys" aria-label="System">
      <button type="button" className="toggle" aria-expanded={open} onClick={() => set('system', !open)}>
        <b>System</b>
        {!open &&
          shown.map(([, name, line]) => (
            <span key={name}>
              <i>{name}</i> {line}
            </span>
          ))}
        <em>{open ? 'Close' : 'Open'}</em>
      </button>
      {open && (
        <div className="parts" style={{ '--of': shown.length } as React.CSSProperties}>
          {shown.map(([, name, line, body]) => (
            <Fragment key={name}>
              <div>
                <h3>
                  {name} <span>{name === 'Log' ? '' : line}</span>
                </h3>
                {body}
              </div>
            </Fragment>
          ))}
        </div>
      )}
    </section>
  )
}
