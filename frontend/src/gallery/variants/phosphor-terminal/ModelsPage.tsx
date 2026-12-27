// Models: which model each job goes to as a line diagram, today's tokens against the cap beside it, then the
// accounts, the order of each job's models, the key, cooldowns and the run log.

import { useState } from 'react'
import { accountOf } from '../../kit/accounts'
import type { Hub } from '../../kit/hub'
import { count, tokenDates } from '../../kit/rules'
import type { Demo } from '../../useDemo'
import { Wiring } from './art'
import { rising } from './levels'
import { waiting } from './live'
import { TokenBars } from './MapPanels'
import { NightView } from './Night'
import { Bar, Confirm, Field, IconBtn, Sec } from './parts'

const failed = (what: string) => /not running|failed|cooling down/i.test(what)
const money = (usd: number) => (usd <= 0 ? '$0' : usd < 0.01 ? 'under $0.01' : `$${usd.toFixed(2)}`)

export function ModelsPage({ d, hub }: { d: Demo; hub: Hub }) {
  const { v } = hub
  const cap = d.state.capK
  const used = v.tokensTodayK
  const dates = tokenDates(v.now.iso, v.tokens14d.length).map((x) => x.date)
  const last = dates.length - 1
  const [open, setOpen] = useState<string | null>(null)
  const [job, setJob] = useState<string | null>(null)
  const [day, setDay] = useState(last)
  const [tests, setTests] = useState<{ time: string; name: string }[]>([])
  const wait = waiting(d, 'models')
  const apiUsd = d.live && !wait ? d.state.data.apiUsdToday : undefined
  // Live the log goes further back than today; today's runs read as a time, older ones as a weekday.
  const todays = d.live ? v.runs.filter((r) => /\d/.test(r.time)) : v.runs
  const share = cap > 0 ? used / cap : 0
  const apiRuns = todays.filter((r) => accountOf(r.via) === 'Anthropic API').length
  // The data can arrive after the page does, so the last day is picked until one is.
  const at = day >= 0 && day <= last ? day : last
  const resultOf = (name: string) => d.state.log.find((x) => x.verb === 'Tested' && x.what.startsWith(`${name}: `))?.what.slice(name.length + 2)
  const toggleJob = (id: string) => setJob(job === id ? null : id)
  const runs = [
    ...tests.map((t) => ({ time: t.time, job: 'Test', via: t.name, result: resultOf(t.name) ?? 'done', bad: failed(resultOf(t.name) ?? '') })),
    ...v.runs.map((r) => ({ time: r.time, job: r.job, via: accountOf(r.via), result: r.tokens, bad: false })),
  ]

  return (
    <div className="pt-models">
      <section className="pt-wires" aria-label="Jobs to models">
        <header>
          <h1 className="pt-neon">Models</h1>
          <span>The model each job tries first. Point at a job for its backups</span>
        </header>
        <Wiring jobs={v.jobs} open={job} onOpen={toggleJob} />
      </section>

      <Sec title="Tokens" className="pt-captoday" aside={apiUsd !== undefined ? `API spend today ${money(apiUsd)}` : apiRuns ? `${count(apiRuns, 'API call')} today` : d.live ? undefined : 'API spend today $0'}>
        {wait && <p className="pt-quiet">{wait}</p>}
        <p className="pt-cap-n" hidden={!!wait}>
          {used}K <span>of {cap}K today</span>
        </p>
        <Bar share={share} level={rising(share, 0.6, 0.9)} label={`${used}K of ${cap}K tokens`} />
        {cap > 0 && used > cap && <p className="pt-hotb">Over the cap: calls stop until midnight.</p>}
        <div className="pt-pair">
          <span>Daily cap</span>
          <span className="pt-btns">
            <button type="button" className="pt-btn" onClick={d.capDown} disabled={!!wait || cap <= 10}>
              − 10K
            </button>
            <button type="button" className="pt-btn" onClick={d.capUp} disabled={!!wait || cap >= 1000}>
              + 10K
            </button>
          </span>
        </div>
        <TokenBars values={v.tokens14d} dates={dates} picked={at} onPick={setDay} />
        {at >= 0 && (
          <div className="pt-pair">
            <span>{dates[at]}</span>
            <span className="pt-mono">{v.tokens14d[at]}K</span>
          </div>
        )}
      </Sec>

      <div className="pt-models-grid">
        <Sec title="Accounts" aside="Today">
          {wait && <p className="pt-quiet">{wait}</p>}
          <ul className="pt-accounts">
            {v.accounts.map((a) => {
              const mine = todays.filter((r) => accountOf(r.via) === a.name)
              const tokens = mine.reduce((n, r) => n + parseFloat(r.tokens), 0)
              const res = resultOf(a.name)
              const today = d.live ? a.today : undefined
              const cool = v.cooldowns.some((x) => accountOf(x.via) === a.name)
              return (
                <li key={a.name}>
                  <button type="button" className="pt-fold" aria-expanded={open === a.name} onClick={() => setOpen(open === a.name ? null : a.name)}>
                    {a.name}
                  </button>
                  <span className={!a.connected || cool ? 'pt-warn' : 'pt-ok'}>{a.connected ? (cool ? 'Cooling down' : 'Connected') : 'Not running'}</span>
                  <span className="pt-dim">
                    {today?.calls ? `${count(today.calls, 'call')}, ${today.tokensK}K, ${money(today.usd)}` : !today && mine.length ? `${count(mine.length, 'call')}, ${tokens.toFixed(1)}K` : 'No calls'}
                  </span>
                  <button
                    type="button"
                    className="pt-btn"
                    onClick={() => {
                      d.testAccount(a.name)
                      // Live the result comes back in the status line.
                      if (!d.live) setTests([{ time: v.now.time, name: a.name }, ...tests.filter((t) => t.name !== a.name)])
                    }}
                  >
                    Test
                  </button>
                  {(res || open === a.name) && (
                    <p>
                      {res && <span className={failed(res) ? 'pt-warn' : 'pt-ok'}>Test: {res}. </span>}
                      {open === a.name &&
                        (d.live
                          ? `Reached through ${a.via}. ${a.note}`
                          : `Reached through ${a.via}. ${a.note}. ${a.name === 'Anthropic API' ? 'Billed per token, $0 today.' : 'No spend per call.'}`)}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
          <Field label={`Anthropic API key, ${d.state.keySaved ? 'saved in the Keychain' : 'none saved'}`} button="Save" type="password" onRun={(key) => d.saveKey(d.live ? key : true)} />
          {d.state.keySaved && <Confirm label="Remove the key" sure="Remove it?" className="pt-tb" onYes={d.removeKey} />}
        </Sec>

        <Sec title="Models per job" aside="Tried in order">
          <ul className="pt-orders">
            {v.jobs.map((j) => {
              const mine = v.runs.filter((r) => r.job === j.job)
              return (
                <li key={j.job} data-on={job === j.job || undefined}>
                  <div className="pt-pair">
                    <button type="button" className="pt-fold" aria-expanded={job === j.job} onClick={() => toggleJob(j.job)}>
                      {j.job}
                    </button>
                    <span className="pt-btns">
                      <button type="button" className="pt-tb" onClick={() => d.jobBackup(j.job)}>
                        + Backup
                      </button>
                      <button type="button" className="pt-tb" onClick={() => d.jobReset(j.job)}>
                        Reset
                      </button>
                    </span>
                  </div>
                  <ol>
                    {j.models.map((m, i) => (
                      <li key={m} data-first={i === 0 || undefined}>
                        {i === 0 ? (
                          <button type="button" className="pt-chip" aria-label={`${j.job} starts with ${m}, change it`} title="Change" onClick={() => d.cycleModel(j.job)}>
                            {m}
                          </button>
                        ) : (
                          <>
                            <span>{m}</span>
                            <IconBtn icon="up" label={`Move ${m} up`} onClick={() => d.jobUp(j.job, i)} />
                          </>
                        )}
                        {j.models.length > 1 && <IconBtn icon="close" label={`Remove ${m}`} onClick={() => d.jobRemove(j.job, i)} />}
                      </li>
                    ))}
                  </ol>
                  {job === j.job && (
                    <p className="pt-dim">
                      {j.fallback && `Fallback: ${j.fallback}. `} {mine.length ? `Last run ${mine[0].time} on ${accountOf(mine[0].via)}, ${mine[0].tokens} tokens.` : d.live ? 'No runs logged.' : 'Not run today.'}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
        </Sec>

        <div className="pt-stack">
          <Sec title="Cooldowns">
            <ul className="pt-lines">
              {v.cooldowns.map((x) => (
                <li key={x.via} className="pt-line">
                  <span>
                    {x.via}, {x.why[0].toLowerCase() + x.why.slice(1)}
                  </span>
                  <i aria-hidden />
                  <span className="pt-warn">Until {x.until}</span>
                </li>
              ))}
              {v.cooldowns.length === 0 && <li className="pt-quiet">{wait ?? 'None.'}</li>}
            </ul>
          </Sec>
          <Sec title="Run log">
            <ul className="pt-lines pt-runs">
              {wait && <li className="pt-quiet">{wait}</li>}
              {runs.map((r, i) => (
                <li key={`${r.time}${r.job}${i}`} className="pt-line">
                  <span className="pt-mono">{r.time}</span>
                  <span>
                    {r.job}, {r.via}
                  </span>
                  <i aria-hidden />
                  <span className={r.bad ? 'pt-warn' : 'pt-mono'}>{r.result}</span>
                </li>
              ))}
            </ul>
          </Sec>
          <NightView seed={3} />
        </div>
      </div>
    </div>
  )
}
