// Contour: Models. Accounts with their numbers and a Test, the API key (never shown), the token cap against
// today's use, each job's models in order (change, Up, Remove, + Backup, Reset), cooldowns and the run log.

import { useState } from 'react'
import { CallAccount, callsMade, testOf, TestAccount } from '../../kit/TestAccount'
import { accountState, last14Label } from './now'
import { Gauge, Label } from './parts'
import { TokenProfile } from './profiles'
import type { ScreenProps } from './screens'

const ACC_X: Record<string, { calls: number; tokens: number; spend: number }> = {
  'Claude Pro': { calls: 21, tokens: 2.1, spend: 0 },
  'Anthropic API': { calls: 3, tokens: 0.3, spend: 0.02 },
  Ollama: { calls: 0, tokens: 0, spend: 0 },
  ChatGPT: { calls: 4, tokens: 0.7, spend: 0 },
  Gemini: { calls: 0, tokens: 0, spend: 0 },
}
const NO_USE = { calls: 0, tokens: 0, spend: 0 }
const RUN_RESULT: Record<string, string> = { 'Story check': 'Rate limited, fell back' }
const TEST_K = 1

export function ModelsScreen({ d }: ScreenProps) {
  const v = d.view
  const { accounts: ACCOUNTS, cooldowns: COOLDOWNS, modelChoices: MODEL_CHOICES, runs: RUNS, tokens14d: TOKENS_14D, tokensTodayK: TOKENS_TODAY_K } = d.state.data
  const capK = d.state.capK
  const tests = d.live ? 0 : callsMade(d).length
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const used = Math.round((TOKENS_TODAY_K + tests * TEST_K) * 10) / 10
  const over = used > capK
  const spend = Math.round((0.12 + (ACC_X['Anthropic API'].spend + tests * 0.001)) * 100) / 100
  const toggle = (id: string) => setOpen((z) => ({ ...z, [id]: !z[id] }))

  return (
    <div className="ct-cols ct-models">
      <aside className="ct-side ct-left" aria-label="Accounts">
        <Label as="h2" aside={`${ACCOUNTS.filter((a) => a.connected).length} of ${ACCOUNTS.length} connected`}>
          Accounts
        </Label>
        <ul className="ct-accounts">
          {ACCOUNTS.map((a) => {
            const n = ACC_X[a.name] ?? NO_USE
            return (
              <li key={a.name} className="ct-account" data-off={!a.connected || undefined}>
                <div className="ct-account-body">
                  {d.live ? <span className="ct-account-name">{a.name}</span> : <button type="button" className="ct-account-name ct-disc" aria-expanded={!!open[a.name]} onClick={() => toggle(a.name)}>
                    {a.name}
                  </button>}
                  <span className="ct-meta">{a.via}</span>
                  <span className="ct-account-state">
                    <span className="ct-okmark" aria-hidden="true" />
                    {accountState(a.connected, a.note)}
                  </span>
                  {!d.live && <span className="ct-meta ct-num">
                    {n.calls} calls, {n.tokens}K tokens, ${n.spend.toFixed(2)}
                  </span>}
                  {open[a.name] ? (
                    <span className="ct-detail">
                      {a.via}. Used by {a.name === 'Claude Pro' ? 'every job first' : a.name === 'Anthropic API' ? 'jobs when Pro is cooling down' : a.name === 'ChatGPT' ? 'Story check' : 'no job yet'}.
                    </span>
                  ) : null}
                </div>
                {testOf(d, a.name) && <span className="ct-meta">{testOf(d, a.name)!.says}</span>}
                <CallAccount d={d} name={a.name} className="ct-btn is-small" />
                <TestAccount d={d} name={a.name} className="ct-btn is-small" />
              </li>
            )
          })}
        </ul>
        <Label as="h3">Anthropic API key</Label>
        <form className="ct-add" onSubmit={(e) => {
          e.preventDefault()
          const field = e.currentTarget.querySelector('input')!
          const key = field.value.trim()
          field.value = ''
          if (key) d.saveKey(d.live ? key : true)
        }}>
          <label className="ct-add-row">
            <span className="ct-sr">API key</span>
            <input type="password" required placeholder={d.state.keySaved ? 'Saved in the Keychain' : 'Paste the key'} autoComplete="off" spellCheck={false} />
          </label>
          <span className="ct-actions">
            <button type="submit" className="ct-btn is-small">
              Save
            </button>
            <button type="button" className="ct-btn is-small" disabled={!d.state.keySaved} onClick={d.removeKey}>
              Remove
            </button>
          </span>
        </form>
        <p className="ct-hint">Every model call goes through the router. The key stays in the Keychain and is never shown.</p>
      </aside>

      <section className="ct-center ct-models-center" aria-label="Tokens and jobs">
        <div className="ct-hours">
          <p className="ct-display ct-hours-big">
            <span className="ct-stat">{used}K</span>
          </p>
          <p className="ct-serif">
            of a {capK}K daily cap, today. {!d.live && <>API spend ${spend.toFixed(2)}</>}
          </p>
        </div>
        <div className="ct-cap">
          <Gauge value={Math.min(used, capK)} max={capK} cells={25} label={`${used}K of ${capK}K tokens today`} />
          {over ? (
            <p className="ct-banner" role="alert">
              Over the cap: calls wait until tomorrow or the cap goes up.
            </p>
          ) : null}
          <div className="ct-actions">
            <button type="button" className="ct-btn" onClick={d.capDown} aria-label="Lower the cap by 10K">
              −10K
            </button>
            <button type="button" className="ct-btn" onClick={d.capUp} aria-label="Raise the cap by 10K">
              +10K
            </button>
          </div>
        </div>
        <Label as="h3" aside={last14Label(d.state.data.now)}>
          Tokens a day
        </Label>
        <TokenProfile values={TOKENS_14D} now={d.state.data.now} height={64} />

        <Label as="h3" aside="first is tried first">
          Models per job
        </Label>
        <ul className="ct-jobs">
          {v.jobs.map((j) => (
            <li key={j.job} className="ct-job ct-job-x">
              <button type="button" className="ct-job-name ct-disc" aria-expanded={!!open[j.job]} onClick={() => toggle(j.job)}>
                {j.job}
              </button>
              <span className="ct-meta">Fallback: {j.fallback}</span>
              <ol className="ct-jobmodels">
                {j.models.map((m, i) => (
                  <li key={m}>
                    <button type="button" className="ct-btn is-small ct-model" onClick={() => d.cycleModel(j.job)} disabled={i > 0} aria-label={i === 0 ? `${j.job}: ${m}. Change model` : m}>
                      {m}
                    </button>
                    <button type="button" className="ct-btn is-small" disabled={i === 0} onClick={() => d.jobUp(j.job, i)} aria-label={`Move ${m} up for ${j.job}`}>
                      Up
                    </button>
                    <button type="button" className="ct-btn is-small" disabled={j.models.length === 1} onClick={() => d.jobRemove(j.job, i)} aria-label={`Remove ${m} from ${j.job}`}>
                      Remove
                    </button>
                  </li>
                ))}
              </ol>
              <span className="ct-actions">
                <button type="button" className="ct-btn is-small" disabled={j.models.length >= MODEL_CHOICES.length} onClick={() => d.jobBackup(j.job)}>
                  + Backup
                </button>
                <button type="button" className="ct-btn is-small" onClick={() => d.jobReset(j.job)}>
                  Reset
                </button>
              </span>
              {open[j.job] ? <span className="ct-detail">{j.job} tries {j.models.join(', then ')}; {j.fallback}.</span> : null}
            </li>
          ))}
        </ul>
      </section>

      <aside className="ct-side ct-right" aria-label="Cooldowns and runs">
        <Label as="h2" aside={COOLDOWNS.length}>
          Cooldowns
        </Label>
        <ul className="ct-rows">
          {COOLDOWNS.map((c) => (
            <li key={`${c.via}-${c.until}`} className="ct-row ct-row-stack" data-bad>
              <span className="ct-row-main">
                {c.via} until {c.until}
              </span>
              <span className="ct-row-meta">{c.why}</span>
            </li>
          ))}
        </ul>
        <Label as="h2" aside={RUNS.length}>
          Run log
        </Label>
        <ul className="ct-rows">
          {RUNS.map((r, ri) => {
            const bad = !d.live && RUN_RESULT[r.job]
            return (
              <li key={`${ri}-${r.time}-${r.job}`} className="ct-row ct-row-stack" data-bad={bad ? true : undefined}>
                <span className="ct-row-main">
                  <span className="ct-row-time ct-num">{r.time}</span> {r.job}
                </span>
                <span className="ct-row-meta">
                  {r.via}, {r.tokens}{!d.live && `, ${bad ?? 'ok'}`}
                </span>
              </li>
            )
          })}
        </ul>
      </aside>
    </div>
  )
}
