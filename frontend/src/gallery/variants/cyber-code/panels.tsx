// Cyber code: the Map's five panels. Stats, Tokens and Now playing sit under the third box, Status and Log under the
// lower deck; each closes from its own head and comes back from Control or `panel <name>`.

import { Fragment, type ReactNode } from 'react'
import { tokenDates } from '../../kit/rules'
import { wait } from './ctx'
import { RANGES, byJob, dayJobs, dayValues, span, todays } from './helpers'
import { Shine } from './fx'
import { Bar, Cmd, KV, Seg, type Ctx } from './parts'
import { PANELS, type PanelId } from './settings'

function Panel({ ctx, id, head, children }: { ctx: Ctx; id: PanelId; head?: ReactNode; children: ReactNode }) {
  const title = PANELS.find((p) => p.id === id)?.label ?? id
  return (
    <section className="cc-panel" data-panel={id} aria-label={title}>
      <header>
        <h2>{title.toLowerCase()}</h2>
        {head}
        <button type="button" className="x" aria-label={`Close ${title}`} title={`panel ${id}`} onClick={() => ctx.run(`panel ${id}`)}>
          ✕
        </button>
      </header>
      <div>{children}</div>
    </section>
  )
}

/** Tokens per day as columns; pick a day to read it. */
export function TokenDays({ ctx, days: n }: { ctx: Ctx; days: number }) {
  const { v } = ctx.hub
  const all = dayValues(ctx.d.state.data.tokens30d, v.tokens14d)
  const kept = Math.min(n, all.length)
  const values = all.slice(all.length - kept)
  const max = Math.max(...values, 0.1)
  const days = tokenDates(v.now.iso, kept)
  return (
    <div className="cc-days" role="group" aria-label="Tokens per day">
      <Shine />
      {values.map((k, i) => {
        const ago = kept - 1 - i
        return (
          <button key={ago} type="button" aria-pressed={ago === ctx.ui.ago} aria-label={`${days[i].date}, ${k}K tokens`} title={`${days[i].date}, ${k}K`} onClick={() => ctx.run(`tokens ago ${ago}`)}>
            <i style={{ height: `${Math.max(4, (k / max) * 100)}%` }} />
          </button>
        )
      })}
    </div>
  )
}

/** The picked day in words: "Today: 3.1K", and how many days there are when more were asked for. */
export function DayLine({ ctx }: { ctx: Ctx }) {
  const { v } = ctx.hub
  const { ago, range } = ctx.ui
  const day = tokenDates(v.now.iso, ago + 1)[0]
  const all = dayValues(ctx.d.state.data.tokens30d, v.tokens14d)
  const none = wait(ctx, 'models') ?? (all.length ? null : '// no tokens yet')
  if (none) return <div className="com">{none}</div>
  return (
    <div className="cc-kv">
      <span className="k">{ago === 0 ? 'today' : day.date.toLowerCase()}</span>
      <span className="p">: </span>
      {all[all.length - 1 - ago]}K{range > all.length && <span className="com"> // {all.length} days kept</span>}
    </div>
  )
}

function Status({ ctx }: { ctx: Ctx }) {
  const by = Object.fromEntries(ctx.hub.v.status.map((s) => [s.name, s]))
  const google = by['Google sync']
  const rows = [
    { name: 'gmail', s: google, cmd: 'inbox' },
    { name: 'calendar', s: google, cmd: 'calendar' },
    { name: 'windows', s: by.Hammerspoon },
    { name: 'chrome', s: by['Chrome extension'], cmd: 'workspaces' },
    { name: 'model', s: ctx.d.live ? by.Model : by.Ollama && { ...by.Ollama, detail: `Ollama ${by.Ollama.detail.toLowerCase()}` }, cmd: 'models' },
  ].filter((r) => r.s)
  const line = (r: (typeof rows)[number]) => (
    <>
      <span className={r.s.ok ? 'osd' : 'com'}>{r.s.ok ? '✓' : '✗'} </span>
      <span className="k">{r.name.padEnd(9)}</span>
      {r.s.detail}
    </>
  )
  return (
    <>
      {!rows.length && <div className="com">{wait(ctx, 'status') ?? '// no status'}</div>}
      {rows.map((r) => (
        <Fragment key={r.name}>
          {r.cmd ? (
            <button type="button" className="cc-line" title={r.cmd} onClick={() => ctx.run(r.cmd)}>
              {line(r)}
            </button>
          ) : (
            // Only a line: refreshing flips the screen through every Space, so it has a button that says so.
            <div className="cc-line cc-stat">
              <span>{line(r)}</span>
              <button type="button" className="cc-key" title="Your screen flips through every Space" onClick={() => ctx.run('sweep')}>
                refresh
              </button>
            </div>
          )}
        </Fragment>
      ))}
    </>
  )
}

export function MapPanels({ ctx }: { ctx: Ctx }) {
  const { v } = ctx.hub
  const on = ctx.c.values
  const np = v.nowPlaying
  return (
    <>
      <div className="cc-rail" data-solid>
        {on.stats && (
          <Panel ctx={ctx} id="stats">
            {wait(ctx, 'week', 'todos', 'prep') && <div className="com">{wait(ctx, 'week', 'todos', 'prep')}</div>}
            <div className="two" hidden={!!wait(ctx, 'week', 'todos', 'prep')}>
              <KV k="free">{span(v.freeTime.freeMin)}</KV>
              <KV k="due today">{span(v.freeTime.dueMin)}</KV>
              <KV k="practice">{v.prep.hours} h</KV>
              <KV k="done">
                {ctx.todos.filter((t) => t.done).length} of {ctx.todos.length}
              </KV>
            </div>
          </Panel>
        )}
        {on.tokens && (
          <Panel ctx={ctx} id="tokens" head={<Seg label="Days" value={ctx.ui.range} of={RANGES} onPick={(n) => ctx.run(`tokens ${n}`)} />}>
            <TokenDays ctx={ctx} days={ctx.ui.range} />
            <DayLine ctx={ctx} />
            <div className="two">
              {(dayJobs(ctx.d.state.data.tokens30d, ctx.ui.ago) ?? byJob(ctx.d.live ? todays(v.runs) : v.runs)).map(([job, k]) => (
                <div key={job} className="cc-kv com">
                  {job.toLowerCase()} {k.toFixed(1)}K
                </div>
              ))}
            </div>
          </Panel>
        )}
        {on.playing && (
          <Panel ctx={ctx} id="playing">
            {ctx.d.live && !np.title ? (
              <div className="com">// nothing playing</div>
            ) : (
              <>
                <div className="cc-kv">
                  <span className="str">"{np.title}"</span> <span className="com">{np.artist}</span>
                </div>
                <div className="cc-kv">
                  {np.pos} <Bar share={np.progress} cells={26} /> {np.length}
                </div>
              </>
            )}
            <div className="cc-cmds">
              <Cmd ctx={ctx} cmd="prev" label="Previous track" />
              <Cmd ctx={ctx} cmd={np.playing ? 'pause' : 'play'} />
              <Cmd ctx={ctx} cmd="next" label="Next track" />
              <Cmd ctx={ctx} cmd="spotify" label="Open Spotify" />
            </div>
          </Panel>
        )}
      </div>
      <div className="cc-strip" data-solid>
        {on.status && (
          <Panel ctx={ctx} id="status">
            <Status ctx={ctx} />
          </Panel>
        )}
        {on.log && (
          <Panel ctx={ctx} id="log">
            {!ctx.d.state.log.length && <div className="com">// nothing yet</div>}
            {ctx.d.state.log.slice(0, 6).map((l, i) => (
              <div key={`${i}${l.what}`} className="cc-kv" title={`${l.verb} ${l.what}`}>
                <span className="com">{l.time.padStart(8)}</span> <span className="k">{l.verb.toLowerCase()}</span> {l.what}
              </div>
            ))}
          </Panel>
        )}
      </div>
    </>
  )
}
