// Topographic: Prep looks at a high ridge, and pattern coverage is that ridge: one summit per pattern, weakest
// first, so the climb runs left to right; a summit's height is the share solved and its color is the land's
// (cool lowland for the weak ones, stone and pale for the ones done). The ground holds the reviews due, the
// practice timer against this week's 12 to 15 h, the log and the Obsidian sync.

import { useRef, useState, type FormEvent } from 'react'
import type { SamplePattern } from '../../sample'
import type { Demo } from '../../useDemo'
import { tintK } from './ground'
import { Place, PlateHead, Tint } from './place'
import { useAKey } from './keys'
import { Sec } from './parts'
import { REVIEW_STEPS, closeBelow, ridge, smoothPath } from './profiles'
import { BAND } from './frames'
import type { Look } from './spatial'
import { PrepRequirements } from './requirements-ui'

/** Weakest first: share solved, then the bigger gap. */
const share = (p: { solved: number; total: number }) => (p.total > 0 ? p.solved / p.total : 0)
const sorted = (patterns: SamplePattern[]) => [...patterns].sort((a, b) => share(a) - share(b) || b.total - b.solved - (a.total - a.solved))
const weak = (p: { solved: number; total: number }) => share(p) < 1 / 3

function geom(SORTED: SamplePattern[], w: number, compact: boolean) {
  const pad = compact ? 10 : 48
  const base = compact ? 110 : 206
  const rise = compact ? 80 : 152
  return { pad, base, rise, ...ridge(SORTED.map(share), pad, w - pad, base, rise, compact ? 8 : 14) }
}

export function PrepScreen({ d, compact, look }: { d: Demo; compact: boolean; look: Look }) {
  const pv = d.view.prep
  const silH = compact ? 128 : 270
  const p = look.palette
  const SORTED = sorted(d.state.data.patterns)
  const weakCount = SORTED.filter(weak).length
  return (
    <Place
      id="prep"
      compact={compact}
      look={look}
      band={BAND.prep}
      silH={silH}
      plate={<PlateHead title="Prep" sub={`NeetCode 150 with spaced review. ${weakCount} weak patterns.${d.live ? '' : ` Next mock ${pv.nextMock}.`}`} />}
      sil={(w, topo) => {
        const g = geom(SORTED, w, compact)
        const line = smoothPath(g.pts, 0.5)
        const fill = closeBelow(`M 0 ${g.base} L ${line.slice(2)} L ${w} ${g.base}`, 0, w, silH + 2)
        const summit = g.base - 14 - g.rise
        return (
          <>
            <defs>
              <Tint id="tp-ridge-tint" p={p} yLow={g.base - 8} yHigh={summit} e0={0.02} e1={1} k={tintK(p, true)} yFade={g.base + 4} />
              <clipPath id="tp-ridge-clip">
                <path d={fill} />
              </clipPath>
            </defs>
            <path d={fill} fill="url(#tp-ridge-tint)" />
            <g clipPath="url(#tp-ridge-clip)">{topo}</g>
            <path d={`M 0 ${g.base} L ${line.slice(2)} L ${w} ${g.base}`} className="tp-sil-edge" />
            <path d={`M 0 ${g.base} L ${line.slice(2)} L ${w} ${g.base}`} className="tp-sil-line" />
            {g.summits.map((s, i) =>
              weak(SORTED[i]) ? <circle key={i} cx={s.x} cy={s.y} r={3.5} className="tp-summit-weak" /> : <circle key={i} cx={s.x} cy={s.y} r={2.5} className="tp-summit" />,
            )}
          </>
        )
      }}
      over={(w) => {
        if (compact) return null
        const g = geom(SORTED, w, compact)
        return (
          <ol className="tp-peak-names" aria-label="Pattern coverage, weakest first">
            {SORTED.map((pt, i) => (
              <li key={pt.name} className={weak(pt) ? 'is-weak' : undefined} style={{ left: g.summits[i].x - g.step / 2, width: g.step, top: g.base + 8 }}>
                <span className="tp-peak-name">{pt.name}</span>
                <span className="tp-peak-n tp-mono">
                  {pt.solved}/{pt.total}
                  {weak(pt) && <span className="tp-weak"> Weak</span>}
                </span>
              </li>
            ))}
          </ol>
        )
      }}
    >
      {compact && <CoverageList patterns={SORTED} />}
      <div className="tp-cols tp-prep-cols">
        <Reviews d={d} />
        <Practice d={d} />
        <div className="tp-col-stack">
          <Log d={d} />
          <Sync d={d} />
        </div>
      </div>
      <PrepRequirements d={d} />
    </Place>
  )
}

function CoverageList({ patterns: SORTED }: { patterns: SamplePattern[] }) {
  return (
    <Sec title="Pattern coverage" aside="Weakest first" id="tp-cov-h">
      <ul className="tp-cov">
        {SORTED.map((p) => (
          <li key={p.name} className={weak(p) ? 'is-weak' : undefined}>
            <span>{p.name}</span>
            <span className="tp-mono">
              {p.solved}/{p.total}
              {weak(p) && <span className="tp-weak"> Weak</span>}
            </span>
          </li>
        ))}
      </ul>
    </Sec>
  )
}

function StepTrack({ step }: { step: number }) {
  return (
    <span className="tp-steps" role="img" aria-label={`Step ${step}: ${REVIEW_STEPS[Math.min(step, REVIEW_STEPS.length) - 1]} days`}>
      {REVIEW_STEPS.map((n, i) => (
        <span key={n} className={i + 1 === step ? 'is-now' : i + 1 < step ? 'is-past' : undefined}>
          {n}
        </span>
      ))}
    </span>
  )
}

function Reviews({ d }: { d: Demo }) {
  const due = d.view.reviews.filter((r) => !r.reviewed).length
  return (
    <Sec title="Reviews due" aside={`${due} waiting. Steps of 1, 3, 7, 14, 30, then 60 days`} id="tp-rev-h">
      <ul className="tp-list">
        {d.view.reviews.map((r) => (
          <li key={r.problem} className="tp-line tp-review">
            <span className="tp-line-main">
              {r.problem}
              <span className="tp-ink2 tp-block">
                {r.pattern}, due {r.due}
              </span>
            </span>
            <StepTrack step={r.step} />
            {!d.live && <button type="button" className="tp-btn tp-btn-quiet tp-btn-sm" disabled={r.reviewed} onClick={() => d.review(r.problem)}>
              {r.reviewed ? 'Reviewed' : 'Review'}
            </button>}
          </li>
        ))}
      </ul>
    </Sec>
  )
}

function Practice({ d }: { d: Demo }) {
  const pv = d.view.prep
  const [text, setText] = useState('')
  const [result, setResult] = useState<'Accepted' | 'Wrong answer'>('Accepted')
  const [confidence, setConfidence] = useState(3)
  const ref = useRef<HTMLInputElement>(null)
  useAKey(ref, d)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    d.addProblem(text, result, confidence)
    d.setPrepUrl('')
    setText('')
  }
  const max = pv.targetHigh || 15
  const pct = (v: number) => `${(Math.min(max, v) / max) * 100}%`
  return (
    <Sec title="Practice" aside="This ISO week" id="tp-prac-h">
      <div className="tp-timer">
        <p className="tp-big tp-mono" aria-live="polite">
          {pv.run}
        </p>
        <button type="button" className={`tp-btn${pv.running ? ' tp-btn-quiet' : ''}`} onClick={d.togglePrepTimer}>
          {pv.running ? 'Stop and log' : 'Start practice'}
        </button>
      </div>
      <p className="tp-climb-line">
        <span className="tp-mono tp-climb-n">{pv.hours} h</span> of {pv.target} to {pv.targetHigh} h this week
        {pv.loggedMin > 0 && <span className="tp-ink2">, {pv.loggedMin} min logged here</span>}
      </p>
      <div className="tp-climb" role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={pv.hours} aria-label={`Practice hours: ${pv.hours} of a 12 to 15 hour goal`}>
        <span className="tp-climb-goal" style={{ left: pct(pv.target), width: `${((pv.targetHigh - pv.target) / max) * 100}%` }} />
        <span className="tp-climb-done" style={{ width: pct(pv.hours) }} />
      </div>
      <div className="tp-climb-axis tp-mono" aria-hidden="true">
        <span>0</span>
        <span style={{ left: pct(pv.target) }}>12</span>
        <span style={{ left: '100%' }}>15 h</span>
      </div>
      {d.live && <div className="tp-actions">
        <label>Result <select value={result} onChange={(e) => setResult(e.target.value === 'Accepted' ? 'Accepted' : 'Wrong answer')}>
          <option>Accepted</option><option>Wrong answer</option>
        </select></label>
        <label>Confidence <select value={confidence} onChange={(e) => setConfidence(Number(e.target.value))}>
          {[1, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}
        </select></label>
      </div>}
      <form className="tp-add" onSubmit={submit}>
        <label className="tp-sr" htmlFor="tp-add-problem">
          Add a problem
        </label>
        <input
          ref={ref}
          id="tp-add-problem"
          className="tp-input"
          value={text}
          onChange={(e) => { setText(e.target.value); d.setPrepUrl(e.target.value) }}
          placeholder="LeetCode or NeetCode link, or a slug"
          aria-describedby={d.live ? undefined : 'tp-add-problem-hint'}
        />
        <button type="submit" className="tp-btn">
          Add
        </button>
      </form>
      {text.trim() && <p className="tp-preview">Preview: {text} · {result} · confidence {confidence}</p>}
      {!d.live && <p className="tp-help" id="tp-add-problem-hint">
        Like <span className="tp-mono">leetcode.com/problems/two-sum</span>. <kbd className="tp-mono">A</kbd> to type here.
      </p>}
    </Sec>
  )
}

function Log({ d }: { d: Demo }) {
  return (
    <Sec title="Log" id="tp-log-h">
      <ul className="tp-list">
        {d.view.attempts.slice(0, d.live ? undefined : 5).map((a, i) => (
          <li key={`${a.problem}${a.day}${i}`} className="tp-line">
            <span className="tp-line-main">
              {a.problem}
              <span className="tp-ink2 tp-block">
                {a.result}, {a.tries} {a.tries === 1 ? 'try' : 'tries'}
              </span>
            </span>
            <span className="tp-mono tp-ink2">{a.day}</span>
          </li>
        ))}
      </ul>
    </Sec>
  )
}

function Sync({ d }: { d: Demo }) {
  const PREP_SYNC = d.state.data.prepSync
  return (
    <Sec title="Obsidian" id="tp-obs-h">
      {!d.live && <p className="tp-ink2">
        Reads <span className="tp-mono">{PREP_SYNC.folder}</span> in <span className="tp-mono">{PREP_SYNC.vault}</span>. A sync would mark{' '}
        {PREP_SYNC.wouldMarkDone.join(' and ')} done.
      </p>}
      <button type="button" className="tp-btn tp-btn-quiet tp-btn-sm tp-gap-sm" onClick={d.prepSync}>
        [SYNC] {d.live ? '' : d.state.prepSynced ? `${PREP_SYNC.wouldMarkDone.length} marked done` : `Preview ${PREP_SYNC.wouldMarkDone.length} changes`}
      </button>
    </Sec>
  )
}
