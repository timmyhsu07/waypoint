// Cyber code: Models. A routing table: every job on the left, a wire through its models in the order they are tried,
// and where it falls back. Under it the accounts, today's tokens against the cap, cooldowns and the run log.

import { useId, useState } from 'react'
import { accountOf } from '../../kit/accounts'
import { PickModel } from '../../kit/PickModel'
import { count } from '../../kit/rules'
import { Tip } from '../../kit/Tip'
import { wait } from './ctx'
import { Spare } from './fx'
import { RANGES, byJob, dayJobs, slug, todays } from './helpers'
import { DayLine, TokenDays } from './panels'
import { Bar, Cmd, Frame, Head, Seg, Sure, type Ctx } from './parts'

const failed = (what: string) => /not running|failed|cooling down/i.test(what)

function Routes({ ctx }: { ctx: Ctx }) {
  const { v } = ctx.hub
  return (
    <Frame tag="ROUTER" label="Models per job" focal className="cc-routes">
      <div className="cc-head">
        <h1 className="cc-h1">Models</h1>
        <Tip className="com">// each job tries its models from left to right</Tip>
      </div>
      <ul>
        {!v.jobs.length && <li className="com">{wait(ctx, 'models') ?? '// no jobs'}</li>}
        {v.jobs.map((j) => {
          const s = slug(j.job)
          const open = ctx.ui.fold === j.job
          const last = v.runs.find((r) => r.job === j.job)
          return (
            <li key={j.job}>
              <button type="button" className="job" aria-expanded={open} title={`show ${s}`} onClick={() => ctx.run(`show ${s}`)}>
                {open ? '▾' : '▸'} {s}
              </button>
              <ol>
                {j.models.map((m, i) => (
                  <li key={m}>
                    {i === 0 ? (
                      <PickModel className="node" job={j.job} model={m} choices={ctx.d.state.data.modelChoices} onPick={(x) => ctx.d.pickModel(j.job, x)} />
                    ) : (
                      <span className="node">{m}</span>
                    )}
                    <span className="cc-acts">
                      {i > 0 && <Cmd ctx={ctx} cmd={`model ${s} up ${i + 1}`} text="up" label={`Move ${m} up for ${j.job}`} />}
                      {j.models.length > 1 && <Sure ctx={ctx} cmd={`model ${s} rm ${i + 1}`} text="remove" sure="remove?" yes={false} label={`Remove ${m} from ${j.job}`} />}
                    </span>
                  </li>
                ))}
                {j.fallback && (
                  <li className="fall">
                    <span className="com">falls back to {j.fallback}</span>
                  </li>
                )}
              </ol>
              <span className="cc-cmds">
                <Cmd ctx={ctx} cmd={`model ${s} backup`} text="+ add a model" label={`Add a model to ${j.job}`} disabled={j.models.length > 4} />
                <Cmd ctx={ctx} cmd={`model ${s} reset`} text="back to default" label={`${j.job}, back to default`} />
              </span>
              {open && (
                <div className="com more">
                  // {last ? `last run ${last.time} on ${accountOf(last.via)}, ${last.tokens} tokens` : ctx.d.live ? 'no recent run' : 'not run today'}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </Frame>
  )
}

function Accounts({ ctx }: { ctx: Ctx }) {
  const { hub, d } = ctx
  const { v } = hub
  const id = useId()
  const [key, setKey] = useState('')
  return (
    <Frame tag="ACCOUNTS" label="Accounts" className="cc-accts">
      <Head title="accounts">
        {(!d.live || v.accounts.some((a) => a.today)) && <span className="com">// today</span>}
      </Head>
      {!v.accounts.length && <div className="com">{wait(ctx, 'models') ?? '// no accounts'}</div>}
      {v.accounts.map((a) => {
        const mine = v.runs.filter((r) => accountOf(r.via) === a.name)
        const res = resultOf(ctx, a.name)
        const cool = v.cooldowns.some((x) => accountOf(x.via) === a.name)
        const s = slug(a.name)
        const open = ctx.ui.fold === a.name
        return (
          <div key={a.name} className="acct" data-live={d.live || undefined}>
            <button type="button" className="cc-line" aria-expanded={open} title={`show ${s}`} onClick={() => ctx.run(`show ${s}`)}>
              {open ? '▾' : '▸'} <span className="k">{a.name}</span>
            </button>
            <span className={a.connected && !cool ? 'osd flat' : 'com'}>{a.connected ? (cool ? 'cooling down' : 'connected') : 'not running'}</span>
            {/* Live, the server's own count: the run list is only the latest runs. */}
            <span>
              {d.live ? (
                a.today && (a.today.calls ? `${count(a.today.calls, 'call')}, ${a.today.tokensK.toFixed(1)}K` : <span className="com">no calls</span>)
              ) : mine.length ? (
                `${count(mine.length, 'call')}, ${mine.reduce((n, r) => n + parseFloat(r.tokens), 0).toFixed(1)}K`
              ) : (
                <span className="com">no calls</span>
              )}
            </span>
            <Cmd ctx={ctx} cmd={`test ${s}`} text="test" label={`Test ${a.name}`} />
            {(res || open) && (
              <div className="more com">
                {res && <span className={failed(res) ? 'hot' : 'osd flat'}>test {res}</span>}
                {open && <div>// {d.live ? [`through ${a.via}`, a.note, a.today && (a.name === 'Anthropic API' ? `Billed per token, $${a.today.usd.toFixed(2)} today` : 'No spend per call')].filter(Boolean).join('. ') : `through ${a.via}. ${a.note}. ${a.name === 'Anthropic API' ? 'Billed per token, $0 today' : 'No spend per call'}`}</div>}
              </div>
            )}
          </div>
        )
      })}
      <form
        className="cc-field"
        onSubmit={(e) => {
          e.preventDefault()
          if (!key.trim()) return
          // The key goes straight to the Keychain call, never through the command line and its history.
          setKey('')
          d.saveKey(key.trim())
        }}
      >
        <label htmlFor="cc-key" className="k">
          api key
        </label>
        <input id="cc-key" type="password" aria-label="Anthropic API key" aria-describedby={id} value={key} autoComplete="off" onChange={(e) => setKey(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setKey('')} />
        <button type="submit" className="cc-cmd" disabled={!key.trim()}>
          <i aria-hidden>▸ </i>save
        </button>
        <Sure ctx={ctx} cmd="key rm" text="remove" disabled={!d.state.keySaved} />
        <span id={id} className="read com">
          {wait(ctx, 'models') ?? `// Anthropic, ${d.state.keySaved ? 'saved in the Keychain' : 'none saved'}`}
        </span>
      </form>
    </Frame>
  )
}

const resultOf = (ctx: Ctx, name: string) => ctx.d.state.log.find((x) => x.verb === 'Tested' && x.what.startsWith(`${name}: `))?.what.slice(name.length + 2)

export function ModelsPage({ ctx }: { ctx: Ctx }) {
  const { hub, d, ui } = ctx
  const { v } = hub
  const cap = d.state.capK
  const used = v.tokensTodayK
  const spend = d.state.data.apiUsdToday
  const api = d.live ? (v.accounts.find((a) => a.name === 'Anthropic API')?.today?.calls ?? 0) : v.runs.filter((r) => accountOf(r.via) === 'Anthropic API').length
  const jobsOfDay = dayJobs(d.state.data.tokens30d, ui.ago)
  const runs = [
    ...ui.tests.map((t) => {
      const r = resultOf(ctx, t.name) ?? 'done'
      return { time: t.time, job: 'Test', via: t.name, result: r, bad: failed(r) }
    }),
    ...v.runs.map((r) => ({ time: r.time, job: r.job, via: accountOf(r.via), result: `${r.tokens} tokens`, bad: false })),
  ]
  return (
    <div className="cc-models">
      <Routes ctx={ctx} />
      <Accounts ctx={ctx} />
      <Frame tag="TOKENS" label="Tokens" className="cc-tok">
        <Head title="tokens">
          <Seg label="Days" value={ui.range} of={RANGES} onPick={(n) => ctx.run(`tokens ${n}`)} />
        </Head>
        <TokenDays ctx={ctx} days={ui.range} />
        <DayLine ctx={ctx} />
        <div className="com">
          //{' '}
          {d.live && !jobsOfDay && 'recent runs today: '}
          {(jobsOfDay ?? byJob(d.live ? todays(v.runs) : v.runs))
            .map(([j, k]) => `${j.toLowerCase()} ${k.toFixed(1)}K`)
            .join(', ')}
        </div>
        <h2>daily cap</h2>
        {wait(ctx, 'models') && <div className="com">{wait(ctx, 'models')}</div>}
        <div hidden={!!wait(ctx, 'models')} role="meter" aria-label="Tokens today against the cap" aria-valuemin={0} aria-valuemax={cap} aria-valuenow={used} className="capline">
          <Bar share={used / cap} cells={24} className={used > cap ? 'hot' : ''} />
          <span>
            {used}K of {cap}K
          </span>
        </div>
        {(!d.live || used > cap || (spend !== undefined && !wait(ctx, 'models'))) && (
          <div className={used > cap ? 'hot' : 'com'}>
            // {used > cap ? 'over the cap: calls stop until midnight' : d.live ? `${api ? `${count(api, 'API call')} today` : 'no API calls today'}, $${(spend ?? 0).toFixed(2)} spent` : api ? `${count(api, 'API call')} today` : 'no API calls today, $0 spent'}
          </div>
        )}
        <div className="cc-cmds">
          <Cmd ctx={ctx} cmd="cap -10" text="− 10K" disabled={cap <= 10} />
          <Cmd ctx={ctx} cmd="cap +10" text="+ 10K" disabled={cap >= 1000} />
        </div>
      </Frame>
      <Frame tag="RUNS" label="Run log" className="cc-runs">
        <Head title="cooldowns" />
        {v.cooldowns.map((x) => (
          <div key={x.via}>
            <span className="k">{x.via}</span> until {x.until} <div className="com">// {x.why.toLowerCase().replace(/ pm$/, ' PM')}</div>
          </div>
        ))}
        {!v.cooldowns.length && <div className="com">{wait(ctx, 'models') ?? '// none'}</div>}
        <h2>run log</h2>
        <div className="list">
          {!runs.length && <div className="com">{wait(ctx, 'models') ?? '// no runs yet'}</div>}
          {runs.map((r, i) => (
            <div key={`${r.time}${r.job}${i}`} className="run">
              <span className="com">{r.time}</span>
              <span>{r.job.toLowerCase()}</span>
              <span className="k">{r.via}</span>
              <span className={r.bad ? 'hot' : 'com'}>{r.result}</span>
            </div>
          ))}
        </div>
        <Spare scene="scope" />
      </Frame>
    </div>
  )
}
