// Topo drift, Prep: pattern coverage as one ridge, weakest first, so the climb runs left to right; a summit is as
// high as the share solved. Under it the reviews due, practice against the week's goal, the log and Obsidian.

import { useRef, useState } from 'react'
import { problemTitle } from '../../demo'
import type { Demo } from '../../useDemo'
import type { Hub } from '../../kit/hub'
import type { Palette } from './palette'
import { PracticeTimer, Profile, Sec } from './parts'
import { useKeys } from '../../kit/keys'
import { share, weakestFirst } from './rules'
import type { Opts } from './settings'
import { dueText, isLate } from '../../kit/todo'

/** Days between reviews, by step; then every 60. */
const STEPS = [1, 3, 7, 14, 30, 60]

/** The ridge's height in px. */
const RIDGE = 252

const VERDICTS = ['Accepted', 'Not accepted', 'Hint'] as const
type Verdict = (typeof VERDICTS)[number]
type Rating = { verdict: Verdict; confidence: number }

function Rate({ value, onChange }: { value: Rating; onChange: (r: Rating) => void }) {
  return (
    <div className="td-rate">
      <span className="td-segs" role="group" aria-label="Result">
        {VERDICTS.map((x) => (
          <button key={x} type="button" aria-pressed={value.verdict === x} onClick={() => onChange({ ...value, verdict: x })}>
            {x}
          </button>
        ))}
      </span>
      <span className="td-pairbtns">
        <span className="td-small">Confidence</span>
        <span className="td-segs" role="group" aria-label="Confidence">
          {[1, 2, 3, 4].map((n) => (
            <button key={n} type="button" aria-pressed={value.confidence === n} onClick={() => onChange({ ...value, confidence: n })}>
              {n}
            </button>
          ))}
        </span>
      </span>
    </div>
  )
}

export function PrepPage({ d, hub }: { d: Demo; hub: Hub; p: Palette; opts: Opts }) {
  const { v } = hub
  const list = weakestFirst(v.patterns)
  const [pick, setPick] = useState(list[0].name)
  const [note, setNote] = useState<string | null>(null)
  // What was logged here: the kit keeps two results, this keeps the Hint and the confidence too.
  const [rated, setRated] = useState<Record<string, Rating>>({})
  const field = useRef<HTMLInputElement>(null)
  useKeys(d, { a: () => field.current?.focus(), Escape: () => setNote(null) })

  const patternOf = (problem: string) => d.state.patternEdit[problem] ?? v.reviews.find((r) => r.problem === problem)?.pattern ?? null
  const slot = 1 / list.length
  const marks = [{ x: 0, y: 0.02 }, ...list.flatMap((x, i) => [{ x: (i + 0.5) * slot, y: 0.06 + share(x) * 0.94 }, ...(i < list.length - 1 ? [{ x: (i + 1) * slot, y: (0.06 + Math.min(share(x), share(list[i + 1])) * 0.94) * 0.7 }] : [])]), { x: 1, y: 0.62 }]
  const sel = list.find((x) => x.name === pick) ?? list[0]
  const tried = v.attempts.filter((a) => patternOf(a.problem) === sel.name)
  const conf = tried.map((a) => rated[a.problem]?.confidence).find((n) => n !== undefined)
  const due = v.reviews.filter((r) => !r.reviewed)
  const queue = [...due].sort((a, b) => Number(isLate({ when: b.due })) - Number(isLate({ when: a.due })))

  const log = (problem: string, r: Rating) => {
    setRated({ ...rated, [problem]: r })
    if (r.verdict === 'Hint') {
      d.review(problem)
      d.doAct('Reviewed', `${problem}, with a hint, confidence ${r.confidence}`)
    } else d.reviewResult(problem, r.verdict === 'Accepted' ? 'Accepted' : 'Wrong answer', r.confidence)
    hub.logAttempt(null)
  }

  return (
    <div className="td-page td-prep">
      <section className="td-ridge" aria-label="Pattern coverage, weakest first">
        <div className="td-ridge-head">
          <h1 className="td-h1">Prep</h1>
          <p className="td-quiet">
            {v.patterns.reduce((n, x) => n + x.solved, 0)} of {v.patterns.reduce((n, x) => n + x.total, 0)} solved, weakest pattern first. Next mock {v.prep.nextMock}.
          </p>
        </div>
        <Profile marks={marks} height={RIDGE} w={1440} strata={11} seed={5} rough={0.2} label="Share solved per pattern" />
        <ul className="td-summits">
          {list.map((x) => (
            <li key={x.name}>
              <button type="button" aria-pressed={x.name === sel.name} onClick={() => setPick(x.name)}>
                <i style={{ bottom: `${(0.06 + share(x) * 0.94) * (RIDGE - 6) + 54}px` }} aria-hidden="true" />
                <span>{x.name}</span>
                <span className="td-num">
                  {x.solved}/{x.total}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="td-ridge-line" aria-live="polite">
          <b>{sel.name}</b>: {Math.round(share(sel) * 100)}% solved, {conf ? `confidence ${conf} of 4` : 'confidence not rated yet'}, {tried[0] ? `last practiced ${tried[0].day} (${tried[0].problem})` : 'nothing in the recent log'}.
        </p>
      </section>

      <div className="td-prep-grid">
        <Sec title="Reviews due" aside={`${due.length} waiting`}>
          <ul className="td-list">
            {queue.map((r) => (
              <li key={r.problem} className="td-review">
                <div className="td-review-top">
                  <span>
                    <b>{r.problem}</b>
                    <small>
                      {r.pattern}, <span className={isLate({ when: r.due }) ? 'td-urgent' : undefined}>{isLate({ when: r.due }) ? r.due : dueText(r.due)}</span>, {STEPS[Math.min(r.step, STEPS.length) - 1]}-day step
                    </small>
                  </span>
                  <span className="td-pairbtns">
                    <button type="button" className="td-btn" aria-expanded={hub.attempt === r.problem} onClick={() => hub.logAttempt(hub.attempt === r.problem ? null : r.problem)}>
                      Review
                    </button>
                    <button type="button" className="td-side-btn" onClick={() => d.doAct('Opened', `${r.problem} on LeetCode`)}>
                      Open ↗
                    </button>
                    <button type="button" className="td-side-btn" onClick={() => setNote(r.problem)}>
                      Note
                    </button>
                    <button type="button" className="td-side-btn" onClick={() => d.review(r.problem)}>
                      Mark done
                    </button>
                  </span>
                </div>
                {hub.attempt === r.problem && <ReviewForm onSave={(x) => log(r.problem, x)} />}
              </li>
            ))}
            {queue.length === 0 && <li className="td-quiet td-gap">Nothing due.</li>}
          </ul>
        </Sec>

        <div className="td-stack">
          <Sec title="This week">
            <PracticeTimer d={d} />
          </Sec>
          <AddProblem key={d.state.prepUrl} d={d} hub={hub} inputRef={field} onAdd={(problem, r) => setRated({ ...rated, [problem]: r })} />
          <Sec title="Obsidian">
            <p>
              {v.prepSync.vault}/{v.prepSync.folder}
            </p>
            <p className="td-small">{d.state.prepSynced ? `Synced. ${v.prepSync.wouldMarkDone.join(' and ')} marked done.` : `A sync would mark ${v.prepSync.wouldMarkDone.length} done: ${v.prepSync.wouldMarkDone.join(', ')}.`}</p>
            <div className="td-row-btns">
              <button type="button" className="td-btn" onClick={d.prepSync}>
                Sync
              </button>
              <WriteBack d={d} />
            </div>
          </Sec>
        </div>

        <div className="td-stack">
          {note && (
            <Sec
              title={note}
              aside={
                <button type="button" className="td-btn td-btn-quiet" onClick={() => setNote(null)}>
                  Close
                </button>
              }
            >
              <p className="td-small">
                {v.prepSync.folder}/{note}.md, read only
              </p>
              <ul className="td-pairs td-gap">
                {(
                  [
                    ['Pattern', patternOf(note) ?? 'Not set'],
                    ['Last result', v.attempts.find((a) => a.problem === note)?.result ?? 'None logged'],
                    ['Next review', v.reviews.find((r) => r.problem === note && !r.reviewed)?.due ?? 'None waiting'],
                  ] as const
                ).map(([k, x]) => (
                  <li key={k} className="td-pair">
                    <span>{k}</span>
                    <span>{x}</span>
                  </li>
                ))}
              </ul>
            </Sec>
          )}
          <Sec title="LeetCode log">
            <ul className="td-list">
              {v.attempts.map((a, i) => (
                <LogRow key={`${a.problem}${i}`} d={d} a={a} rating={rated[a.problem]} pattern={patternOf(a.problem)} onNote={() => setNote(a.problem)} names={v.patterns.map((x) => x.name)} />
              ))}
            </ul>
          </Sec>
        </div>
      </div>
    </div>
  )
}

function ReviewForm({ onSave }: { onSave: (r: Rating) => void }) {
  const [r, setR] = useState<Rating>({ verdict: 'Accepted', confidence: 3 })
  return (
    <div className="td-review-form">
      <Rate value={r} onChange={setR} />
      <button type="button" className="td-btn" onClick={() => onSave(r)}>
        Save
      </button>
    </div>
  )
}

function AddProblem({ d, hub, inputRef, onAdd }: { d: Demo; hub: Hub; inputRef: React.RefObject<HTMLInputElement | null>; onAdd: (problem: string, r: Rating) => void }) {
  const [text, setText] = useState(d.state.prepUrl) // Search can send a link here ("lc two-sum")
  const [r, setR] = useState<Rating>({ verdict: 'Accepted', confidence: 3 })
  const title = problemTitle(text)
  const known = title && hub.v.reviews.some((x) => x.problem === title)
  return (
    <Sec title="Add a problem">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!title || known) return
          d.addProblem(text)
          onAdd(title, r)
          setText('')
        }}
      >
        <label className="td-small" htmlFor="td-problem">
          LeetCode or NeetCode link
        </label>
        <div className="td-add-row">
          <input id="td-problem" ref={inputRef} className="td-input" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setText('')} autoComplete="off" spellCheck={false} />
          <button type="submit" className="td-btn" disabled={!title || !!known}>
            Add
          </button>
        </div>
        {text.trim() && (
          <>
            <p className="td-small td-preview" aria-live="polite">
              {!title ? 'Not a LeetCode or NeetCode link' : known ? `${title} is already in the log` : `${title}, ${r.verdict.toLowerCase()}, confidence ${r.confidence}`}
            </p>
            <Rate value={r} onChange={setR} />
          </>
        )}
      </form>
    </Sec>
  )
}

function WriteBack({ d }: { d: Demo }) {
  const on = d.state.writeBack
  const [ask, setAsk] = useState(false)
  if (ask)
    return (
      <>
        <button
          type="button"
          className="td-btn"
          onClick={() => {
            d.setWriteBack(true)
            setAsk(false)
          }}
        >
          Yes, write to my notes
        </button>
        <button type="button" className="td-btn td-btn-quiet" onClick={() => setAsk(false)}>
          Cancel
        </button>
      </>
    )
  return (
    <button type="button" className="td-btn td-btn-quiet" aria-pressed={on} onClick={() => (on ? d.setWriteBack(false) : setAsk(true))}>
      Write done to Obsidian: {on ? 'on' : 'off'}
    </button>
  )
}

function LogRow({ d, a, rating, pattern, names, onNote }: { d: Demo; a: Hub['v']['attempts'][number]; rating?: Rating; pattern: string | null; names: string[]; onNote: () => void }) {
  const [edit, setEdit] = useState(false)
  const done = d.state.reviewed[a.problem]
  return (
    <li className="td-review">
      <div className="td-review-top">
        <span>
          <b>{a.problem}</b>
          <small>
            {a.day}, <span className={(rating ? rating.verdict !== 'Accepted' : a.result !== 'Accepted') ? 'td-bad' : undefined}>{rating ? rating.verdict.toLowerCase() : a.result.toLowerCase()}</span>, {a.tries} {a.tries === 1 ? 'try' : 'tries'}
            {rating && `, confidence ${rating.confidence}`}
          </small>
        </span>
        <span className="td-pairbtns">
          <button type="button" className="td-chip" aria-expanded={edit} aria-label={`Patterns of ${a.problem}: ${pattern ?? 'not set'}`} onClick={() => setEdit(!edit)}>
            {pattern ?? 'Set pattern'}
          </button>
          <button type="button" className="td-side-btn" onClick={onNote}>
            Note
          </button>
          <button type="button" className="td-side-btn" disabled={done} onClick={() => d.review(a.problem)}>
            {done ? 'Done' : 'Mark done'}
          </button>
        </span>
      </div>
      {edit && (
        <div className="td-chips td-review-form">
          {names.map((n) => (
            <button
              key={n}
              type="button"
              className="td-chip"
              aria-pressed={pattern === n}
              onClick={() => {
                d.editPatterns(a.problem, n)
                setEdit(false)
              }}
            >
              {n}
            </button>
          ))}
        </div>
      )}
    </li>
  )
}
