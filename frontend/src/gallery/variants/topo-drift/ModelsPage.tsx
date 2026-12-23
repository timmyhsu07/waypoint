// Topo drift, Models: the last 14 days of tokens as one profile (pick a day to read it), today against the daily
// cap beside it, then the accounts, each job's models in the order tried, the key, cooldowns and the run log.

import { useState } from 'react'
import type { Demo } from '../../useDemo'
import type { Hub } from '../../kit/hub'
import type { Palette } from './palette'
import { Confirm, Profile, Sec } from './parts'
import { count, tokenDates } from './rules'
import type { Opts } from './settings'

/** The profile's height in px. */
const LAND = 268

const k = (t: string) => parseFloat(t)
/** A run's "via" as the account it used. */
const VIA: Record<string, string> = { Pro: 'Claude Pro', API: 'Anthropic API' }
const accountOf = (via: string) => VIA[via] ?? via
const failed = (what: string) => /not running|failed|cooling down/i.test(what)

export function ModelsPage({ d, hub }: { d: Demo; hub: Hub; p: Palette; opts: Opts }) {
  const { v } = hub
  const cap = d.state.capK
  const used = v.tokensTodayK
  const days = tokenDates(v.now.iso, v.tokens14d.length)
  const last = days.length - 1
  const [open, setOpen] = useState<string | null>(null)
  const [key, setKey] = useState('')
  const [tests, setTests] = useState<{ time: string; name: string }[]>([])
  const max = Math.max(...v.tokens14d)
  // It opens on the highest day; today's number stands beside it, against the cap.
  const [day, setDay] = useState(() => v.tokens14d.indexOf(max))
  const marks = v.tokens14d.map((t, i) => ({ x: (i + 0.5) / v.tokens14d.length, y: 0.05 + (t / max) * 0.95 }))
  const line = [{ x: 0, y: marks[0].y * 0.6 }, ...marks, { x: 1, y: marks[last].y * 0.6 }]
  const apiRuns = v.runs.filter((r) => accountOf(r.via) === 'Anthropic API')
  const resultOf = (name: string) => d.state.log.find((x) => x.verb === 'Tested' && x.what.startsWith(`${name}: `))?.what.slice(name.length + 2)
  const total = v.tokens14d.reduce((n, t) => n + t, 0)
  const toggle = (id: string) => setOpen(open === id ? null : id)
  const runs = [
    ...tests.map((t) => ({ time: t.time, job: 'Test', via: t.name, result: resultOf(t.name) ?? 'done', bad: failed(resultOf(t.name) ?? '') })),
    ...v.runs.map((r) => ({ time: r.time, job: r.job, via: accountOf(r.via), result: `${r.tokens} tokens`, bad: false })),
  ]

  return (
    <div className="td-page td-models">
      <section className="td-tokens">
        <div className="td-tokens-land">
          <div className="td-ridge-head">
            <h1 className="td-h1">Models</h1>
            <p className="td-quiet">
              {total.toFixed(1)}K tokens in {v.tokens14d.length} days
            </p>
          </div>
          <Profile marks={line} height={LAND} w={1100} strata={9} seed={11} rough={0.2} label="Tokens per day" />
          <div className="td-tokendays" role="group" aria-label="Pick a day">
            {days.map((x, i) => (
              <button key={x.date} type="button" aria-pressed={i === day} aria-label={`${x.date}, ${v.tokens14d[i]}K tokens`} onClick={() => setDay(i)}>
                <i style={{ bottom: `${marks[i].y * (LAND - 6) + 26}px` }} aria-hidden="true">
                  {i === day && <b className="td-num">{v.tokens14d[i]}K</b>}
                </i>
                <span className="td-num">{x.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="td-cap">
          <h2 className="td-h2">Daily cap</h2>
          <p className="td-cap-n">
            {used}K <span className="td-small">of {cap}K today</span>
          </p>
          <div className="td-meter" role="meter" aria-label="Tokens today against the cap" aria-valuemin={0} aria-valuemax={cap} aria-valuenow={used}>
            <span style={{ width: `${Math.min(100, (used / cap) * 100)}%` }} />
          </div>
          {used > cap ? <p className="td-urgent">Over the cap: calls stop until midnight.</p> : <p className="td-small">{apiRuns.length === 0 ? 'No API calls today, $0 spent' : `${apiRuns.length} API calls today`}</p>}
          <div className="td-row-btns">
            <button type="button" className="td-btn" onClick={d.capDown} disabled={cap <= 10}>
              − 10K
            </button>
            <button type="button" className="td-btn" onClick={d.capUp} disabled={cap >= 200}>
              + 10K
            </button>
          </div>
        </div>
      </section>

      <div className="td-models-grid">
        <Sec title="Accounts" aside="Today">
          <ul className="td-list">
            {v.accounts.map((a) => {
              const mine = v.runs.filter((r) => accountOf(r.via) === a.name)
              const tokens = mine.reduce((n, r) => n + k(r.tokens), 0)
              const res = resultOf(a.name)
              const cool = v.cooldowns.find((x) => x.via === a.name)
              return (
                <li key={a.name} className="td-acct">
                  <button type="button" className="td-fold td-acct-name" aria-expanded={open === a.name} onClick={() => toggle(a.name)}>
                    {a.name}
                  </button>
                  <span className={a.connected ? 'td-small' : 'td-small td-bad'}>
                    <i className={`td-dot${a.connected ? ' is-on' : ''}`} aria-hidden="true" /> {a.connected ? (cool ? 'Cooling down' : 'Connected') : 'Not running'}
                  </span>
                  <span className="td-small">
                    {mine.length ? `${count(mine.length, 'call')}, ${tokens.toFixed(1)}K` : 'No calls'}
                  </span>
                  <button
                    type="button"
                    className="td-btn"
                    onClick={() => {
                      d.testAccount(a.name)
                      setTests([{ time: v.now.time, name: a.name }, ...tests.filter((t) => t.name !== a.name)])
                    }}
                  >
                    Test
                  </button>
                  {(res || open === a.name) && (
                    <p className="td-acct-more td-small">
                      {res && <span className={failed(res) ? 'td-urgent' : 'td-ok'}>Test {res}. </span>}
                      {open === a.name && `Reached through ${a.via}. ${a.note}. ${a.name === 'Anthropic API' ? 'Billed per token, $0 today.' : 'No spend per call.'}`}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
          <form
            className="td-add"
            onSubmit={(e) => {
              e.preventDefault()
              if (!key.trim()) return
              setKey('')
              d.saveKey(true)
            }}
          >
            <label htmlFor="td-key">Anthropic API key, {d.state.keySaved ? 'saved in the Keychain' : 'none saved'}</label>
            <div className="td-add-row">
              <input id="td-key" type="password" className="td-input" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" />
              <button type="submit" className="td-btn" disabled={!key.trim()}>
                Save
              </button>
              <Confirm label="Remove" sure="Remove it?" onYes={() => d.saveKey(false)} disabled={!d.state.keySaved} />
            </div>
          </form>
        </Sec>

        <Sec title="Models per job" aside="Tried in order">
          <ul className="td-list">
            {v.jobs.map((j) => {
              const mine = v.runs.filter((r) => r.job === j.job)
              return (
                <li key={j.job} className="td-job">
                  <div className="td-pair">
                    <button type="button" className="td-fold td-acct-name" aria-expanded={open === j.job} onClick={() => toggle(j.job)}>
                      {j.job}
                    </button>
                    <span className="td-pairbtns">
                      <button type="button" className="td-side-btn" onClick={() => d.jobBackup(j.job)}>
                        + Backup
                      </button>
                      <button type="button" className="td-side-btn" onClick={() => d.jobReset(j.job)}>
                        Reset
                      </button>
                    </span>
                  </div>
                  <ol className="td-order">
                    {j.models.map((m, i) => (
                      <li key={m}>
                        {i === 0 ? (
                          <button type="button" className="td-chip" aria-label={`${j.job} starts with ${m}, change it`} onClick={() => d.cycleModel(j.job)}>
                            {m}
                          </button>
                        ) : (
                          <span className="td-chip td-chip-off">{m}</span>
                        )}
                        {i > 0 && (
                          <button type="button" className="td-plus" aria-label={`Move ${m} up`} title="Move up" onClick={() => d.jobUp(j.job, i)}>
                            ↑
                          </button>
                        )}
                        {j.models.length > 1 && (
                          <button type="button" className="td-plus" aria-label={`Remove ${m}`} title="Remove" onClick={() => d.jobRemove(j.job, i)}>
                            ×
                          </button>
                        )}
                      </li>
                    ))}
                  </ol>
                  {open === j.job && (
                    <p className="td-small">
                      Fallback: {j.fallback}. {mine.length ? `Last run ${mine[0].time} on ${accountOf(mine[0].via)}, ${mine[0].tokens} tokens.` : 'Not run today.'}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
        </Sec>

        <div className="td-stack">
          <Sec title="Cooldowns">
            <ul className="td-pairs">
              {v.cooldowns.map((x) => (
                <li key={x.via} className="td-pair">
                  <span>
                    {x.via}
                    <small>{x.why}</small>
                  </span>
                  <span className="td-small">until {x.until}</span>
                </li>
              ))}
              {v.cooldowns.length === 0 && <li className="td-quiet">None.</li>}
            </ul>
          </Sec>
          <Sec title="Run log">
            <ul className="td-pairs">
              {runs.map((r, i) => (
                <li key={`${r.time}${r.job}${i}`} className="td-pair">
                  <span>
                    {r.job}
                    <small>
                      {r.time}, {r.via}
                    </small>
                  </span>
                  <span className={r.bad ? 'td-small td-urgent' : 'td-small'}>{r.result}</span>
                </li>
              ))}
            </ul>
          </Sec>
        </div>
      </div>
    </div>
  )
}
