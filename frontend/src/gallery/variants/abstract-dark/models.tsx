// Abstract, white on black: Models. Today's tokens against the cap in the center, with each job's models in
// order; the accounts, the API key and cooldowns at the left; the run log at the right.

import { useEffect, useState } from 'react'
import type { Demo } from '../../useDemo'
import { ACCOUNT_METRICS, JOB_DETAIL, SPEND_TODAY, TEST_RESULT } from './data'
import { Head } from './parts'

export function ModelsScreen({ d }: { d: Demo }) {
  const { accounts: ACCOUNTS, cooldowns: COOLDOWNS, tokens14d: TOKENS_14D, tokensTodayK: TOKENS_TODAY_K, runs } = d.state.data
  const MAX_DAY = Math.max(1, ...TOKENS_14D)
  const cap = d.state.capK
  const over = TOKENS_TODAY_K > cap
  const [tested, setTested] = useState<Record<string, string>>({})
  const [openAcct, setOpenAcct] = useState<string | null>(null)
  const [openJob, setOpenJob] = useState<string | null>(null)

  useEffect(() => {
    if (!openJob && !openAcct) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !(e.target as HTMLElement).closest('input')) {
        setOpenJob(null)
        setOpenAcct(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openJob, openAcct])

  return (
    <div className="ad-screen">
      <section className="ad-side" aria-labelledby="ad-accounts">
        <div>
          <Head id="ad-accounts">Accounts</Head>
          <ul className="ad-rows">
            {ACCOUNTS.map((a) => {
              const m = ACCOUNT_METRICS[a.name] ?? { calls: 0, tokens: '0', spend: '$0.00' }
              const isOpen = openAcct === a.name
              return (
                <li key={a.name} className="ad-acct">
                  <button type="button" className="ad-acct-head" aria-expanded={isOpen} onClick={() => setOpenAcct(isOpen ? null : a.name)}>
                    <span>{a.name}</span>
                    <span className={`ad-acct-state ${a.connected ? 'is-on' : 'is-off'}`}>
                      <i aria-hidden="true" />
                      {a.connected ? 'Connected' : 'Not connected'}
                    </span>
                  </button>
                  {!d.live && <><span className="ad-meta">
                    {m.calls} calls, {m.tokens} tokens, {m.spend}
                  </span></>}
                  <span className="ad-actions">
                    <button
                      type="button"
                      className="ad-btn ad-mini"
                      onClick={() => {
                        d.testAccount(a.name)
                        if (!d.live) setTested({ ...tested, [a.name]: TEST_RESULT[a.name] ?? 'passed' })
                      }}
                    >
                      Test
                    </button>
                    {tested[a.name] ? <span className="ad-meta">{tested[a.name]}</span> : null}
                  </span>
                  {isOpen ? (
                    <span className="ad-meta ad-detail">
                      {a.via}. {a.note}.
                    </span>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </div>

        <form
          className="ad-field"
          onSubmit={(e) => {
            e.preventDefault()
            const input = e.currentTarget.elements.namedItem('apiKey') as HTMLInputElement
            const key = input.value.trim()
            input.value = ''
            if (key) d.saveKey(d.live ? key : true)
          }}
        >
          <label className="ad-label" htmlFor="ad-key" style={{ marginBottom: 0 }}>
            Anthropic API key <b>{d.state.keySaved ? 'Saved in Keychain' : 'No key'}</b>
          </label>
          <input id="ad-key" className="ad-input" type="password" name="apiKey" required placeholder="Paste a key" autoComplete="off" />
          <div className="ad-actions">
            <button type="submit" className="ad-btn is-primary">
              Save
            </button>
            <button type="button" className="ad-btn" onClick={d.removeKey} disabled={!d.state.keySaved}>
              Remove
            </button>
          </div>
        </form>

        <div>
          <Head aside={String(COOLDOWNS.length)}>Cooldowns</Head>
          <ul className="ad-rows">
            {COOLDOWNS.length === 0 ? <li className="ad-t3">None.</li> : null}
            {COOLDOWNS.map((c) => (
              <li key={c.via} className="ad-kv">
                <span>
                  {c.via}
                  <span className="ad-meta" style={{ display: 'block' }}>
                    {c.why}
                  </span>
                </span>
                <span>until {c.until}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="ad-center" aria-label="Tokens and models">
        <div className="ad-focal">
          <p className="ad-meta">Tokens today</p>
          <p style={{ display: 'flex', alignItems: 'baseline', gap: 18, flexWrap: 'wrap', marginTop: 6 }}>
            <span className="ad-display ad-big">{TOKENS_TODAY_K}K</span>
            <span className="ad-serif" style={{ fontSize: 20 }}>
              of a {cap}K daily cap
            </span>
          </p>
          <div className="ad-scale" role="img" aria-label={`${TOKENS_TODAY_K}K of ${cap}K tokens`}>
            <span className="ad-scale-fill" style={{ width: `${Math.min(1, cap > 0 ? TOKENS_TODAY_K / cap : 1) * 100}%`, minWidth: 2 }} />
            {Array.from({ length: 11 }, (_, i) => (
              <span key={i} className="ad-scale-tick" style={{ left: `${i * 10}%` }} />
            ))}
          </div>
          <div className="ad-cap" role="group" aria-label="Daily token cap">
            <button type="button" className="ad-btn" onClick={d.capDown} aria-label="Lower the cap by 10K">
              − 10K
            </button>
            <span className="ad-num" style={{ minWidth: 120, textAlign: 'center' }}>
              Cap {cap}K
            </span>
            <button type="button" className="ad-btn" onClick={d.capUp} aria-label="Raise the cap by 10K">
              + 10K
            </button>
          </div>
          <p className="ad-meta" style={{ marginTop: 8 }}>
            {!d.live && `API spend today ${SPEND_TODAY}`}
            {over ? <span className="ad-warn"> · Over the cap: calls wait until tomorrow</span> : null}
          </p>

          <div className="ad-bars" role="img" aria-label={`Tokens per day, highest ${MAX_DAY}K, today ${TOKENS_TODAY_K}K`}>
            {TOKENS_14D.map((k, i) => (
              <span key={i} className={i === TOKENS_14D.length - 1 ? 'is-today' : undefined} style={{ height: `${(k / MAX_DAY) * 100}%` }} />
            ))}
          </div>

          <Head aside="first model changes on click">Model per job</Head>
          <ul className="ad-rows">
            {d.view.jobs.map((j) => {
              const isOpen = openJob === j.job
              return (
                <li key={j.job} className="ad-jobrow">
                  <div className="ad-job">
                    <button type="button" className="ad-acct-head" aria-expanded={isOpen} onClick={() => setOpenJob(isOpen ? null : j.job)}>
                      <span>{j.job}</span>
                    </button>
                    <button type="button" className="ad-btn" onClick={() => d.cycleModel(j.job)} aria-label={`${j.job}: ${j.model}. Change model`}>
                      <span>{j.model}</span>
                      <span className="ad-t3">then {j.models[1] ?? 'nothing'}</span>
                    </button>
                  </div>
                  {isOpen ? (
                    <div className="ad-detail">
                      {!d.live && <><p className="ad-meta">{JOB_DETAIL[j.job] ?? ''}</p></>}
                      <ol className="ad-rows">
                        {j.models.map((m, i) => (
                          <li key={`${m}${i}`} className="ad-kv">
                            <span>
                              {i + 1}. {m}
                            </span>
                            <span className="ad-actions">
                              <button type="button" className="ad-link" onClick={() => d.jobUp(j.job, i)} disabled={i === 0} aria-label={`Move ${m} up`}>
                                Up
                              </button>
                              <button type="button" className="ad-link" onClick={() => d.jobRemove(j.job, i)} disabled={j.models.length < 2} aria-label={`Remove ${m}`}>
                                Remove
                              </button>
                            </span>
                          </li>
                        ))}
                      </ol>
                      <div className="ad-actions">
                        <button type="button" className="ad-btn ad-mini" onClick={() => d.jobBackup(j.job)}>
                          + Backup
                        </button>
                        <button type="button" className="ad-btn ad-mini" onClick={() => d.jobReset(j.job)}>
                          Reset
                        </button>
                      </div>
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      <section className="ad-side" aria-labelledby="ad-runs">
        <div>
          <Head id="ad-runs">Run log</Head>
          <ul className="ad-rows">
            {runs.length === 0 ? <li className="ad-t3">No runs yet.</li> : null}
            {runs.map((r, i) => (
              <li key={i} style={{ padding: '8px 0' }}>
                <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span>{r.job}</span>
                  <span className="ad-num ad-t2" style={{ fontSize: 'var(--f-meta)' }}>
                    {r.time}
                  </span>
                </span>
                <span className="ad-meta">
                  {r.via}, {!d.live && 'Done, '}{r.tokens}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
