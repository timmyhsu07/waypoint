// Cyber mono, Models: a patch panel. Every job is wired to its models in the order they are tried: the first by a
// solid wire, the backups by dashed ones. Beside it the accounts and the key, under it the cap, and the run log.

import { useState } from 'react'
import { accountOf } from '../../kit/accounts'
import { count } from '../../kit/rules'
import { loadOf } from '../../kit/hubLive'
import { Spare } from './fx'
import { orWait } from './helpers'
import { PickModel } from '../../kit/PickModel'
import { AskBtn, Confirm, Field, Frame, Head, IconBtn, Lead, Meter, Pulse, Waiting, type PageProps } from './parts'

const money = (usd: number) => (usd ? usd.toFixed(2) : '0')
const failed = (what: string) => /not running|failed|cooling down/i.test(what)

// The patch panel's fixed measures, in px: a job's head, one model line, its foot; the wires' width; a model's plate.
const JOB_H = 34
const LINE_H = 28
const FOOT_H = 14
const MORE_H = 40
const WIRE_W = 150
const PLATE_H = 48

function Patch({ d, hub }: PageProps) {
  const { v } = hub
  const [open, setOpen] = useState<string | null>(null)
  const tops: number[] = []
  let y = 0
  for (const j of v.jobs) {
    tops.push(y)
    y += JOB_H + j.models.length * LINE_H + (open === j.job ? MORE_H : 0) + FOOT_H
  }
  const height = Math.max(0, y - FOOT_H)
  const models = [...new Set(v.jobs.flatMap((j) => j.models))]
  const gap = (height - models.length * PLATE_H) / Math.max(1, models.length - 1)
  const plate = (m: string) => models.indexOf(m) * (PLATE_H + gap)
  const wires = v.jobs.flatMap((j, a) => j.models.map((m, i) => ({ key: `${j.job}${m}`, m, i, from: tops[a] + JOB_H + (i + 0.5) * LINE_H })))
  // Wires into one plate land side by side, and each has a riser of its own.
  const landing = (w: (typeof wires)[number]) => {
    const into = wires.filter((x) => x.m === w.m)
    return plate(w.m) + (PLATE_H * (into.indexOf(w) + 1)) / (into.length + 1)
  }
  return (
    <div className="cm-patch" style={{ height, gridTemplateColumns: `minmax(0, 1fr) ${WIRE_W}px 210px` }}>
      <ul className="cm-list">
        {v.jobs.map((j) => {
          const mine = v.runs.filter((r) => r.job === j.job)
          return (
            <li key={j.job} style={{ marginBottom: FOOT_H }}>
              <div className="cm-job-head" style={{ height: JOB_H }}>
                <button type="button" className="cm-fold" aria-expanded={open === j.job} onClick={() => setOpen(open === j.job ? null : j.job)}>
                  {j.job}
                </button>
                <span className="cm-grow" />
                <button type="button" className="cm-wiki" onClick={() => d.jobBackup(j.job)}>
                  + Add a model
                </button>
                <button type="button" className="cm-wiki" onClick={() => d.jobReset(j.job)}>
                  Back to default
                </button>
              </div>
              <ol className="cm-list">
                {j.models.map((m, i) => (
                  <li key={m} className="cm-job-line" data-first={i === 0 || undefined} style={{ height: LINE_H }}>
                    <span className="cm-px">{i + 1}</span>
                    {i === 0 ? (
                      <PickModel className="cm-job-model" job={j.job} model={m} choices={d.state.data.modelChoices} onPick={(x) => d.pickModel(j.job, x)} />
                    ) : (
                      <span className="cm-job-model">{m}</span>
                    )}
                    {i > 0 && <IconBtn icon="up" label={`Move ${m} up`} onClick={() => d.jobUp(j.job, i)} />}
                    {j.models.length > 1 && <AskBtn text="Remove" label={`Remove ${m}`} onYes={() => d.jobRemove(j.job, i)} />}
                    <Lead />
                  </li>
                ))}
              </ol>
              {open === j.job && (
                <p className="cm-soft" style={{ height: MORE_H }}>
                  {j.fallback && `Fallback ${j.fallback}. `}
                  {mine.length ? `Last run ${mine[0].time}, ${mine[0].tokens} tokens` : 'Not run today'}
                </p>
              )}
            </li>
          )
        })}
      </ul>
      <svg className="cm-wires cm-patch-wires" width={WIRE_W} height={height} aria-hidden>
        {[...wires].reverse().map((w) => {
          const x = 14 + ((WIRE_W - 28) * (wires.indexOf(w) + 0.5)) / wires.length
          const to = landing(w)
          return (
            <g key={w.key} data-on={w.i === 0 || undefined} data-asleep={w.i > 0 || undefined}>
              <path d={`M0 ${w.from}H${x}V${to}H${WIRE_W}`} strokeWidth={w.i === 0 ? 3 : 1.5} />
              {w.i === 0 && <Pulse d={`M0 ${w.from}H${x}V${to}H${WIRE_W}`} width={3} />}
              <rect x={0} y={w.from - 4} width={6} height={8} />
              <rect x={WIRE_W - 6} y={to - 3} width={6} height={6} />
            </g>
          )
        })}
      </svg>
      <ul className="cm-list cm-plates">
        {models.map((m) => {
          const first = v.jobs.filter((j) => j.models[0] === m).length
          const back = v.jobs.filter((j) => j.models.indexOf(m) > 0).length
          return (
            <li key={m} data-first={first > 0 || undefined} style={{ top: plate(m), height: PLATE_H }}>
              <span>{m}</span>
              <span>{[first && `first for ${first}`, back && `next for ${back}`].filter(Boolean).join(', ')}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function ModelsPage({ d, hub }: PageProps) {
  const { v } = hub
  const cap = d.state.capK
  const used = v.tokensTodayK
  const [open, setOpen] = useState<string | null>(null)
  const [key, setKey] = useState('')
  const [tests, setTests] = useState<{ time: string; name: string }[]>([])
  const ready = loadOf(d, 'models') === 'ready'
  const api = v.runs.filter((r) => accountOf(r.via) === 'Anthropic API').length
  const resultOf = (name: string) => d.state.log.find((x) => x.verb === 'Tested' && x.what.startsWith(`${name}: `))?.what.slice(name.length + 2)
  const up = v.accounts.filter((a) => a.connected).length
  // Live: what the API account did today, as the server counts it.
  const spent = d.live ? d.state.data.apiUsdToday : undefined
  const apiCalls = v.accounts.find((a) => a.name === 'Anthropic API')?.today?.calls ?? 0
  const runs = [
    ...tests.map((t) => ({ time: t.time, job: 'Test', via: t.name, result: resultOf(t.name) ?? 'done', bad: failed(resultOf(t.name) ?? '') })),
    ...v.runs.map((r) => ({ time: r.time, job: r.job, via: accountOf(r.via), result: r.tokens, bad: false })),
  ]
  return (
    <div className="cm-models">
      <div>
        <Frame label="Models per job" spine={orWait(d, 'models', 'jobs', `${v.jobs.length} jobs`)} share={0} focal className="cm-jobs">
          <Head n="01" title="Models per job">
            tried in order
          </Head>
          <Waiting d={d} group="models" what="jobs">
            {v.jobs.length === 0 ? <p className="cm-soft">No jobs</p> : <Patch d={d} hub={hub} />}
          </Waiting>
        </Frame>
        <Frame label="Daily cap" spine={orWait(d, 'models', 'the cap', used > cap ? 'Over the cap' : `${cap ? Math.round((used / cap) * 100) : 0}% used`)} share={cap ? Math.min(1, used / cap) : 0} className="cm-cap">
          <Head n="03" title="Daily cap" />
          <div className="cm-cap-row">
            {ready ? (
              <p>
                <span className="cm-px cm-big">{used}K</span> of <span className="cm-px">{cap}K</span> tokens
              </p>
            ) : (
              <p className="cm-soft">{orWait(d, 'models', 'the cap', '')}</p>
            )}
            <Meter share={cap ? used / cap : 0} label="Tokens today against the cap" />
            <button type="button" className="cm-btn" disabled={!ready || cap <= 10} onClick={d.capDown}>
              − 10K
            </button>
            <button type="button" className="cm-btn" disabled={!ready || cap >= 1000} onClick={d.capUp}>
              + 10K
            </button>
          </div>
          {ready && (used > cap || !d.live || spent !== undefined) && (
            <p className={used > cap ? 'cm-bad' : 'cm-soft'}>
              {used > cap
                ? 'Over the cap: calls stop until midnight'
                : spent !== undefined
                  ? `${apiCalls ? count(apiCalls, 'API call') : 'No API calls'} today, $${money(spent)} spent`
                  : api === 0
                    ? 'No API calls today, $0 spent'
                    : `${api} API calls today`}
            </p>
          )}
          <Head n="04" title="Cooldowns" />
          <ul className="cm-list cm-pairs">
            {v.cooldowns.map((x) => (
              <li key={x.via}>
                <span className="cm-strong">{x.via}</span>
                <span className="cm-soft">{x.why}</span>
                <Lead />
                <span className="cm-px">until {x.until}</span>
              </li>
            ))}
            {v.cooldowns.length === 0 && <li className="cm-soft">{orWait(d, 'models', 'cooldowns', 'None')}</li>}
          </ul>
        </Frame>
      </div>
      <div>
        <Frame label="Accounts" spine={orWait(d, 'models', 'accounts', `${up} of ${v.accounts.length} connected`)} share={v.accounts.length ? up / v.accounts.length : 0} className="cm-accounts">
          <Head n="02" title="Accounts" />
          <Waiting d={d} group="models" what="accounts">
            {v.accounts.length === 0 && <p className="cm-soft">No accounts</p>}
          </Waiting>
          <ul className="cm-list cm-ruled">
            {v.accounts.map((a) => {
              const mine = v.runs.filter((r) => accountOf(r.via) === a.name)
              const res = resultOf(a.name)
              const cool = d.live ? a.note.startsWith('Cooling') : v.cooldowns.some((x) => accountOf(x.via) === a.name)
              return (
                <li key={a.name} className="cm-acct">
                  <i className="cm-sq" data-on={a.connected || undefined} aria-hidden />
                  <span className="cm-two">
                    <button type="button" className="cm-fold" aria-expanded={open === a.name} onClick={() => setOpen(open === a.name ? null : a.name)}>
                      {a.name}
                    </button>
                    <span className="cm-soft cm-acct-state">{!a.connected ? 'Not running' : cool ? 'Cooling down' : 'Connected'}</span>
                  </span>
                  <span className="cm-px cm-r">{d.live ? (a.today ? (a.today.calls ? `${count(a.today.calls, 'call')}, ${a.today.tokensK}K` : 'no calls') : '') : mine.length ? `${count(mine.length, 'call')}, ${mine.reduce((n, r) => n + parseFloat(r.tokens), 0).toFixed(1)}K` : 'no calls'}</span>
                  <button
                    type="button"
                    className="cm-btn cm-btn-low"
                    onClick={() => {
                      d.testAccount(a.name)
                      // Live, the status line says passed or failed; a row made up here would not know.
                      if (!d.live) setTests([{ time: v.now.time, name: a.name }, ...tests.filter((t) => t.name !== a.name)])
                    }}
                  >
                    Test
                  </button>
                  {(res || open === a.name) && (
                    <p className="cm-acct-more">
                      {res && <span className={failed(res) ? 'cm-bad' : undefined}>Test {res}. </span>}
                      {open === a.name && (d.live ? [`Through ${a.via}`, a.note, a.today && (a.name === 'Anthropic API' ? `Billed per token, $${money(a.today.usd)} today` : 'No spend per call')].filter(Boolean).join('. ') : `Through ${a.via}. ${a.note}. ${a.name === 'Anthropic API' ? 'Billed per token, $0 today' : 'No spend per call'}`)}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
          <Field
            label={`Anthropic API key, ${d.state.keySaved ? 'saved in the Keychain' : 'none saved'}`}
            type="password"
            value={key}
            onChange={setKey}
            go="Save"
            disabled={!key.trim()}
            onSubmit={() => {
              setKey('')
              // Live, the key's text goes to the Keychain route; the gallery only flips a flag.
              d.saveKey(d.live ? key : true)
            }}
          >
            <Confirm label="Remove" sure="Remove it?" onYes={d.removeKey} disabled={!d.state.keySaved} />
          </Field>
        </Frame>
        <Frame label="Run log" spine={orWait(d, 'models', 'runs', `${runs.length} runs`)} share={0} className="cm-runs">
          <Head n="05" title="Run log">
            {d.live ? 'latest' : 'today'}
          </Head>
          <Waiting d={d} group="models" what="runs">
            {runs.length === 0 && <p className="cm-soft">No runs yet</p>}
          </Waiting>
          <ul className="cm-list cm-ruled">
            {runs.map((r, i) => (
              <li key={`${r.time}${r.job}${r.via}${i}`}>
                <span className="cm-px">{r.time}</span>
                <span className="cm-strong">{r.job}</span>
                <span className="cm-soft">{r.via}</span>
                <Lead />
                <span className={r.bad ? 'cm-bad' : 'cm-px'}>{r.result}</span>
              </li>
            ))}
          </ul>
          <Spare scene="radar" />
        </Frame>
      </div>
    </div>
  )
}
