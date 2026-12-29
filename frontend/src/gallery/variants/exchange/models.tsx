// Cyber: Models, opened from Settings. Every job with its models in the order they are tried; the accounts and the API
// key; today's tokens against the cap; cooldowns and the run log.

import { useId, useState } from 'react'
import { accountOf } from '../../kit/accounts'
import { PickModel } from '../../kit/PickModel'
import { count } from '../../kit/rules'
import { Tip } from '../../kit/Tip'
import { wait } from './ctx'
import { RANGES, slug } from './helpers'
import { DayLine, TokenDays } from './panels'
import { Cmd, Meter, Panel, Seg, Sure, type Ctx } from './parts'

const failed = (what: string) => /not running|failed|cooling down/i.test(what)
const resultOf = (ctx: Ctx, name: string) => ctx.d.state.log.find((x) => x.verb === 'Tested' && x.what.startsWith(`${name}: `))?.what.slice(name.length + 2)

function Routes({ ctx }: { ctx: Ctx }) {
  const { v } = ctx.hub
  return (
    <Panel name="Models" label="Models per job" focal className="ex-routes" right={<Tip>Each job tries its models from left to right</Tip>}>
      <ul>
        {!v.jobs.length && <li className="dim">{wait(ctx, 'models') ?? 'No jobs'}</li>}
        {v.jobs.map((j) => {
          const s = slug(j.job)
          const open = ctx.ui.fold === j.job
          const last = v.runs.find((r) => r.job === j.job)
          return (
            <li key={j.job}>
              <div className="ex-split">
                <button type="button" className="job" aria-expanded={open} title={`show ${s}`} onClick={() => ctx.run(`show ${s}`)}>
                  {j.job}
                </button>
                <span className="ex-bs">
                  <Cmd ctx={ctx} cmd={`model ${s} backup`} text="Add a model" label={`Add a model to ${j.job}`} disabled={j.models.length > 4} />
                  <Cmd ctx={ctx} cmd={`model ${s} reset`} text="Back to default" label={`${j.job}, back to default`} />
                </span>
              </div>
              <ol>
                {j.models.map((m, i) => (
                  <li key={m}>
                    {i === 0 ? (
                      <PickModel className="node" job={j.job} model={m} choices={ctx.d.state.data.modelChoices} onPick={(x) => ctx.d.pickModel(j.job, x)} />
                    ) : (
                      <span className="node">{m}</span>
                    )}
                    {i > 0 && <Cmd ctx={ctx} cmd={`model ${s} up ${i + 1}`} text="Up" label={`Move ${m} up for ${j.job}`} />}
                    {j.models.length > 1 && <Sure ctx={ctx} cmd={`model ${s} rm ${i + 1}`} text="Remove" yes={false} label={`Remove ${m} from ${j.job}`} />}
                  </li>
                ))}
                {j.fallback && <li className="dim">then {j.fallback}</li>}
              </ol>
              {open && <p className="dim">{last ? `Last run ${last.time} on ${accountOf(last.via)}, ${last.tokens} tokens` : ctx.d.live ? 'No recent run' : 'Not run today'}</p>}
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

function Accounts({ ctx }: { ctx: Ctx }) {
  const { hub, d } = ctx
  const { v } = hub
  const id = useId()
  const [key, setKey] = useState('')
  return (
    <Panel name="Accounts" className="ex-accts" right={!d.live || v.accounts.some((a) => a.today) ? 'today' : undefined}>
      {!v.accounts.length && <p className="dim">{wait(ctx, 'models') ?? 'No accounts'}</p>}
      {v.accounts.map((a) => {
        const mine = v.runs.filter((r) => accountOf(r.via) === a.name)
        const res = resultOf(ctx, a.name)
        const cool = v.cooldowns.some((x) => accountOf(x.via) === a.name)
        const s = slug(a.name)
        const open = ctx.ui.fold === a.name
        return (
          <div key={a.name} className="acct">
            <button type="button" className="job" aria-expanded={open} title={`show ${s}`} onClick={() => ctx.run(`show ${s}`)}>
              {a.name}
            </button>
            <span className={a.connected && !cool ? 'good' : 'dim'}>{a.connected ? (cool ? 'cooling down' : 'connected') : 'not running'}</span>
            {/* Live, the server's own count: the run list is only the latest runs. */}
            <span>
              {d.live
                ? a.today && (a.today.calls ? `${count(a.today.calls, 'call')}, ${a.today.tokensK.toFixed(1)}K` : 'no calls')
                : mine.length
                  ? `${count(mine.length, 'call')}, ${mine.reduce((n, r) => n + parseFloat(r.tokens), 0).toFixed(1)}K`
                  : 'no calls'}
            </span>
            <Cmd ctx={ctx} cmd={`test ${s}`} text="Test" label={`Test ${a.name}`} />
            {(res || open) && (
              <p className="dim more">
                {res && <span className={failed(res) ? 'hot' : 'good'}>test {res}</span>}
                {res && open && '. '}
                {open &&
                  (d.live
                    ? [`Through ${a.via}`, a.note, a.today && (a.name === 'Anthropic API' ? `Billed per token, $${a.today.usd.toFixed(2)} today` : 'No spend per call')].filter(Boolean).join('. ')
                    : `Through ${a.via}. ${a.note}. ${a.name === 'Anthropic API' ? 'Billed per token, $0 today' : 'No spend per call'}`)}
              </p>
            )}
          </div>
        )
      })}
      <form
        className="ex-field"
        onSubmit={(e) => {
          e.preventDefault()
          if (!key.trim()) return
          // The key goes straight to the Keychain call, never through the command line and its history.
          setKey('')
          d.saveKey(key.trim())
        }}
      >
        <label htmlFor="ex-key">API key</label>
        <input id="ex-key" type="password" aria-label="Anthropic API key" aria-describedby={id} value={key} autoComplete="off" onChange={(e) => setKey(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setKey('')} />
        <span className="ex-bs">
          <button type="submit" className="ex-b" disabled={!key.trim()}>
            Save
          </button>
          <Sure ctx={ctx} cmd="key rm" text="Remove" disabled={!d.state.keySaved} />
        </span>
        <span id={id} className="read">
          {wait(ctx, 'models') ?? `Anthropic, ${d.state.keySaved ? 'saved in the Keychain' : 'none saved'}`}
        </span>
      </form>
    </Panel>
  )
}

export function ModelsPage({ ctx }: { ctx: Ctx }) {
  const { hub, d, ui } = ctx
  const { v } = hub
  const cap = d.state.capK
  const used = v.tokensTodayK
  const over = used > cap
  const spend = d.state.data.apiUsdToday
  const loading = wait(ctx, 'models')
  const api = d.live ? (v.accounts.find((a) => a.name === 'Anthropic API')?.today?.calls ?? 0) : v.runs.filter((r) => accountOf(r.via) === 'Anthropic API').length
  const runs = [
    ...ui.tests.map((t) => {
      const r = resultOf(ctx, t.name) ?? 'done'
      return { time: t.time, job: 'Test', via: t.name, result: r, bad: failed(r) }
    }),
    ...v.runs.map((r) => ({ time: r.time, job: r.job, via: accountOf(r.via), result: `${r.tokens} tokens`, bad: false })),
  ]
  return (
    <div className="ex-models">
      <Routes ctx={ctx} />
      <div className="ex-col">
        <Accounts ctx={ctx} />
        <Panel name="Tokens" className="grow" right={<Seg label="Days" value={ui.range} of={RANGES} onPick={(n) => ctx.run(`tokens ${n}`)} />}>
          <TokenDays ctx={ctx} days={ui.range} />
          <DayLine ctx={ctx} />
          <h3>Daily cap</h3>
          {loading ? (
            <p className="dim">{loading}</p>
          ) : (
            <span className="ex-line" role="meter" aria-label="Tokens today against the cap" aria-valuemin={0} aria-valuemax={cap} aria-valuenow={used}>
              {used}K <Meter share={used / cap} color={over ? 'hot' : 'am'} /> {cap}K
            </span>
          )}
          {(!d.live || over || (spend !== undefined && !loading)) && (
            <p className={over ? 'hot' : 'dim'}>
              {over ? 'Over the cap: calls stop until midnight' : d.live ? `${api ? `${count(api, 'API call')} today` : 'No API calls today'}, $${(spend ?? 0).toFixed(2)} spent` : api ? `${count(api, 'API call')} today` : 'No API calls today, $0 spent'}
            </p>
          )}
          <div className="ex-bs">
            <Cmd ctx={ctx} cmd="cap -10" text="10K less" disabled={cap <= 10} />
            <Cmd ctx={ctx} cmd="cap +10" text="10K more" disabled={cap >= 1000} />
          </div>
        </Panel>
      </div>
      <Panel name="Run log" className="ex-runs">
        <h3>Cooldowns</h3>
        {v.cooldowns.map((x) => (
          <div key={x.via}>
            {x.via} until {x.until}
            <p className="dim">{x.why}</p>
          </div>
        ))}
        {!v.cooldowns.length && <p className="dim">{loading ?? 'None'}</p>}
        <h3>Runs</h3>
        {!runs.length && <p className="dim">{loading ?? 'No runs yet'}</p>}
        {runs.map((r, i) => (
          <div key={`${r.time}${r.job}${i}`} className="run">
            <span>{r.time}</span>
            <b>{r.job}</b>
            <span>{r.via}</span>
            <span className={r.bad ? 'hot' : undefined}>{r.result}</span>
          </div>
        ))}
      </Panel>
    </div>
  )
}
