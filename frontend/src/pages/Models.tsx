import { Fragment, useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import {
  getModels,
  removeApiKey,
  resetJobOrder,
  saveApiKey,
  setDailyCap,
  setJobOrder,
  testModel,
  type JobStatus,
  type ModelsStatus,
  type ProviderId,
  type ProviderStatus,
  type TestResult,
} from '../api'
import { isComposing } from '../keys'
import {
  blockBar,
  capAfter,
  capTarget,
  choicesFor,
  dollars,
  kindLabel,
  orderAfter,
  runLabel,
  specLabel,
  stateLabel,
  tokens,
} from '../models/labels'
import { jobName } from '../panels/tokens'
import { clock } from '../time'
import { emit } from '../ui'
import { useNow } from '../useNow'
import { VRULE } from './rules'
import { SectionHead } from './SectionHead'
import './models.css'

type Props = {
  /** Models is the page shown and the palette is closed. */
  active: boolean
  /** Changes on each show of Waypoint, so the page reloads. */
  shown: number
}

const JOB_NAMES: Record<string, string> = {
  triage: 'Triage',
  parse_event: 'Parse event',
  shutdown: 'Shutdown',
  draft_reply: 'Draft reply',
  chat: 'Chat',
  test: 'Test',
}
const BAR = 24
const MAX_ORDER = 4

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/** Money only for the API key: Claude Pro, ChatGPT and Gemini calls are part of their plans, local ones free. */
function spend(p: ProviderStatus): string {
  if (p.id === 'anthropic') return dollars(p.today.est_cost_usd)
  return p.id === 'claude' || p.id === 'chatgpt' || p.id === 'gemini' ? 'in plan' : 'free'
}

function testLine(r: TestResult): string {
  if (r.ok) return `OK · ${specLabel(r.model)} · ${(r.ms / 1000).toFixed(1)} s · ${tokens(r.tokens)} tokens`
  return `${kindLabel(r.kind)} · ${r.message}`
}

/** K8: the model accounts (with Test and the API key), each job's models, the run log, the cap, cooldowns. */
export default function Models({ active, shown }: Props) {
  const now = useNow()
  const [data, setData] = useState<ModelsStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [testing, setTesting] = useState<ProviderId | null>(null)
  const [results, setResults] = useState<Partial<Record<ProviderId, string>>>({})
  // The key is held only while typed: cleared on Save, never kept after.
  const [key, setKey] = useState('')
  const [keyError, setKeyError] = useState<string | null>(null)
  // The open picker: which job, and which of its models (null: adding a backup).
  const [menu, setMenu] = useState<{ job: string; at: number | null } | null>(null)
  const [jobErrors, setJobErrors] = useState<Record<string, string>>({})
  const [capError, setCapError] = useState<string | null>(null)
  const capAsked = useRef<number | null>(null)
  const capPending = useRef(0)
  const capQueue = useRef<Promise<void>>(Promise.resolve())

  // Esc closes the picker before anything else (the page's Esc hides Waypoint).
  useEffect(() => {
    if (menu === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || isComposing(e)) return
      e.preventDefault()
      e.stopPropagation()
      setMenu(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [menu])

  // Leaving the page (the palette opens, another page) closes the picker.
  const [wasActive, setWasActive] = useState(active)
  if (active !== wasActive) {
    setWasActive(active)
    if (!active) setMenu(null)
  }

  const load = useCallback(() => {
    getModels()
      .then((d) => {
        setData(d)
        setError(null)
      })
      .catch((e: unknown) => setError(errorText(e)))
  }, [])

  // On each show, and when the page becomes the one shown.
  useEffect(() => {
    if (active) load()
  }, [active, shown, load])

  const runTest = (p: ProviderId) => {
    setTesting(p)
    setResults((r) => ({ ...r, [p]: 'Testing…' }))
    testModel(p)
      .then((r) => setResults((x) => ({ ...x, [p]: testLine(r) })))
      .catch((e: unknown) => setResults((x) => ({ ...x, [p]: errorText(e) })))
      .finally(() => {
        setTesting(null)
        load()
      })
  }

  const save = () => {
    const typed = key
    setKey('')
    if (typed.trim() === '') return
    saveApiKey(typed)
      .then(() => {
        setKeyError(null)
        emit({ type: 'status', text: 'API key saved in the Keychain' })
      })
      .catch((e: unknown) => setKeyError(errorText(e)))
      .finally(load)
  }

  const remove = () => {
    removeApiKey()
      .then(() => {
        setKeyError(null)
        emit({ type: 'status', text: 'API key removed from the Keychain' })
      })
      .catch((e: unknown) => setKeyError(errorText(e)))
      .finally(load)
  }

  const onKeyField = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (isComposing(e.nativeEvent)) return
    if (e.key === 'Enter') {
      e.preventDefault()
      save()
    }
  }

  const account = (p: ProviderStatus) => (
    <div key={p.id} className="acct">
      <div className="tr models-acct">
        <span className="v">{p.name}</span>
        <span className="k">{p.kind}</span>
        <span className={p.connected && !p.cooldown ? 'acct-state ready' : 'acct-state wait'}>
          {stateLabel(p, now)}
        </span>
        <span className="k">
          {p.today.calls} · {tokens(p.today.tokens)} · {spend(p)}
        </span>
        <button className="chip" disabled={testing !== null} onClick={() => runTest(p.id)}>
          {testing === p.id ? 'Testing' : 'Test'}
        </button>
      </div>
      {results[p.id] ? <div className="note models-result">{results[p.id]}</div> : null}
      {p.id === 'anthropic' ? (
        <div className="models-key">
          <input
            type="password"
            value={key}
            placeholder={p.connected ? 'Replace the key: sk-ant-…' : 'Paste an API key: sk-ant-…'}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setKey(e.target.value)}
            onKeyDown={onKeyField}
            aria-label="Anthropic API key"
          />
          <button className="chip" disabled={key.trim() === ''} onClick={save}>
            Save
          </button>
          {p.connected ? (
            <button className="chip" onClick={remove}>
              Remove
            </button>
          ) : null}
        </div>
      ) : null}
      {p.id === 'anthropic' && keyError ? <div className="note models-result">{keyError}</div> : null}
      {p.id === 'ollama' && !p.connected ? (
        <div className="note models-result">Install Ollama and run ollama serve; its models then show in the job list.</div>
      ) : null}
      {p.id === 'chatgpt' && !p.connected ? (
        <div className="note models-result">Install the Codex CLI and run codex login with your ChatGPT account.</div>
      ) : null}
      {p.id === 'gemini' && !p.connected ? (
        <div className="note models-result">
          Install the Gemini CLI (npm install -g @google/gemini-cli), then run gemini once and sign in with Google.
        </div>
      ) : null}
    </div>
  )

  // K10: change, move up, remove or add a job's models; Reset goes back to the built-in order.
  const applyOrder = (job: string, next: string[] | null) => {
    setMenu(null)
    if (next === null) return
    setJobOrder(job, next)
      .then(() => setJobErrors((x) => ({ ...x, [job]: '' })))
      .catch((e: unknown) => setJobErrors((x) => ({ ...x, [job]: errorText(e) })))
      .finally(load)
  }

  const resetOrder = (job: string) => {
    setMenu(null)
    resetJobOrder(job)
      .then(() => setJobErrors((x) => ({ ...x, [job]: '' })))
      .catch((e: unknown) => setJobErrors((x) => ({ ...x, [job]: errorText(e) })))
      .finally(load)
  }

  const jobMenu = (j: JobStatus, at: number | null) => {
    const order = j.order.map((m) => m.spec)
    const offered = choicesFor(data?.choices ?? [], order)
    const pick = (spec: string) =>
      applyOrder(j.job, at === null ? orderAfter(order, { action: 'add', spec }) : orderAfter(order, { action: 'change', i: at, spec }))
    return (
      <div className="models-menu">
        <span className="k">{at === null ? 'Add a backup:' : `Use instead of ${specLabel(order[at])}:`}</span>
        {offered.map((spec) => (
          <button key={spec} className="chip" onClick={() => pick(spec)}>
            {specLabel(spec)}
          </button>
        ))}
        {at !== null && at > 0 ? (
          <button className="chip" onClick={() => applyOrder(j.job, orderAfter(order, { action: 'up', i: at }))}>
            Up
          </button>
        ) : null}
        {at !== null && order.length > 1 ? (
          <button className="chip" onClick={() => applyOrder(j.job, orderAfter(order, { action: 'remove', i: at }))}>
            Remove
          </button>
        ) : null}
        <button className="chip" onClick={() => setMenu(null)}>
          Cancel
        </button>
      </div>
    )
  }

  const jobRow = (j: JobStatus) => {
    const open = menu !== null && menu.job === j.job
    const room = j.order.length < MAX_ORDER && choicesFor(data?.choices ?? [], j.order.map((m) => m.spec)).length > 0
    return (
      <div key={j.job}>
        <div className="tr models-job">
          <span className="v">
            {JOB_NAMES[j.job] ?? jobName(j.job)} <span className="k">{j.feature_id}</span>
          </span>
          <span className="models-order">
            {j.order.map((m, i) => {
              const label = (
                <>
                  {specLabel(m.spec)}
                  {m.blocked ? <span className="k"> ({kindLabel(m.blocked)})</span> : null}
                </>
              )
              const cls = `spec${m.blocked ? ' blocked' : ''}${open && menu.at === i ? ' on' : ''}`
              return (
                <Fragment key={m.spec}>
                  {i > 0 ? <span className="k"> → </span> : null}
                  {j.editable ? (
                    <button className={cls} onClick={() => setMenu(open && menu.at === i ? null : { job: j.job, at: i })}>
                      {label}
                    </button>
                  ) : (
                    <span className={cls}>{label}</span>
                  )}
                </Fragment>
              )
            })}
            {j.editable && room ? (
              <button className="chip" onClick={() => setMenu({ job: j.job, at: null })}>
                + Backup
              </button>
            ) : null}
            {j.editable && !j.default ? (
              <button className="chip" onClick={() => resetOrder(j.job)}>
                Reset
              </button>
            ) : null}
          </span>
          <span className="k">{tokens(j.tokens_today)}</span>
        </div>
        {open ? jobMenu(j, menu.at) : null}
        {jobErrors[j.job] ? <div className="note models-result warn">{jobErrors[j.job]}</div> : null}
      </div>
    )
  }

  // K2: the daily cap, one 10K step at a time; it counts from the next call. Quick clicks each step from the
  // last cap asked for, and their saves go one after another; the page reloads once they're all done.
  const stepCap = (dir: -1 | 1) => {
    if (!data) return
    const next = capTarget(capAsked.current, data.cap.daily_token_cap, dir)
    if (next === null) return
    capAsked.current = next
    capPending.current += 1
    capQueue.current = capQueue.current
      .then(() => setDailyCap(next))
      .then(
        () => setCapError(null),
        (e: unknown) => setCapError(errorText(e)),
      )
      .finally(() => {
        capPending.current -= 1
        if (capPending.current === 0) {
          capAsked.current = null
          load()
        }
      })
  }

  const cap = data?.cap
  return (
    <>
      <div className="pane" style={{ flex: 1 }}>
        <SectionHead ix="01" title="Connected accounts" meta="keys in the macOS Keychain" />
        <div className="sb">
          <div className="tr models-acct th">
            <span>Account</span>
            <span>Kind</span>
            <span>State</span>
            <span>Today: calls · tokens · $</span>
            <span />
          </div>
          {(data?.providers ?? []).map(account)}
          {error ? <div className="v">{error}</div> : null}
        </div>
        <SectionHead ix="02" title="Model per job" meta="tried in order" />
        <div className="sb">
          <div className="tr models-job th">
            <span>Job</span>
            <span>Models</span>
            <span>Today</span>
          </div>
          {(data?.jobs ?? []).map(jobRow)}
        </div>
        <SectionHead ix="03" title="Run log" meta="last 8 · every attempt" />
        <div className="sb models-log">
          {(data?.runs ?? []).map((r, i) => (
            <div key={`${r.ts}-${i}`} className="models-run">
              <span>{clock(new Date(r.ts))}</span>
              <span>{JOB_NAMES[r.job] ?? jobName(r.job)}</span>
              <span>{r.model ? specLabel(r.model) : '—'}</span>
              <span>{tokens(r.tokens)}</span>
              <b className={r.error_kind ? 'warn' : undefined}>{runLabel(r)}</b>
            </div>
          ))}
          {data && data.runs.length === 0 ? <div className="k">No model calls yet</div> : null}
        </div>
      </div>
      <div className="asc vr" aria-hidden="true">
        {VRULE}
        <span className="end">╩</span>
      </div>
      <div className="pane" style={{ flex: '0 0 360px' }}>
        <SectionHead ix="04" title="Daily cap" />
        <div className="sb">
          <div className="big" style={{ fontSize: 40, margin: '4px 0 6px' }}>
            {cap ? `${tokens(cap.tokens_today)} / ${tokens(cap.daily_token_cap)}` : '—'}
          </div>
          <div className="k">tokens today, every account</div>
          <div className="models-cap">
            <span className="models-bar">{cap ? blockBar(cap.tokens_today / cap.daily_token_cap, BAR) : ''}</span>
            <button className="chip" disabled={!cap || capAfter(cap.daily_token_cap, -1) === null} onClick={() => stepCap(-1)}>
              − 10K
            </button>
            <button className="chip" disabled={!cap || capAfter(cap.daily_token_cap, 1) === null} onClick={() => stepCap(1)}>
              + 10K
            </button>
          </div>
          {cap && cap.tokens_today >= cap.daily_token_cap ? (
            <div className="k warn">Over cap · the next call waits for tomorrow</div>
          ) : null}
          {capError ? <div className="note warn">{capError}</div> : null}
          <div className="srow">
            <span className="k">API spend today</span>
            <span>{cap ? `${dollars(cap.api_usd_today)} of ${dollars(cap.api_daily_usd_cap)}` : '—'}</span>
          </div>
        </div>
        <SectionHead ix="05" title="Cooldowns" />
        <div className="sb">
          {(data?.cooldowns ?? []).map((c) => (
            <div key={c.key} className="models-cool">
              <div>{c.text}</div>
              <div className="note">{c.reason}</div>
            </div>
          ))}
          {data && data.cooldowns.length === 0 ? <div className="k">None</div> : null}
        </div>
        <div className="note" style={{ padding: '8px 12px 10px' }}>
          Each job tries its models in order. A model is skipped while its account is cooling down, not connected, or
          over the API spend cap.
        </div>
      </div>
    </>
  )
}
