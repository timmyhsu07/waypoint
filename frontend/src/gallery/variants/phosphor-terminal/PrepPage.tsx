// Prep: the patterns as a skyline, weakest first, a floor for each problem and a light for each solved. Under it
// what is due, this week's hours, a new problem, Obsidian and the log.

import { useRef, useState } from 'react'
import { problemTitle } from '../../demo'
import type { Hub } from '../../kit/hub'
import { useKeys } from '../../kit/keys'
import { share, weakestFirst } from '../../kit/rules'
import { dueText, isLate } from '../../kit/todo'
import type { Demo } from '../../useDemo'
import { openUrl } from '../../../shell'
import { PageTools } from '../../../styles/pageTools'
import { leetcode, waiting } from './live'
import { Tower } from './art'
import { Leader, PracticeTimer, Sec, Seg } from './parts'

/** Days between reviews, by step; then every 60. */
const STEPS = [1, 3, 7, 14, 30, 60]
const VERDICTS = ['Accepted', 'Not accepted', 'Hint'] as const
type Verdict = (typeof VERDICTS)[number]
type Rating = { verdict: Verdict; confidence: number }
const FRESH: Rating = { verdict: 'Accepted', confidence: 3 }

function Rate({ value, onChange, live }: { value: Rating; onChange: (r: Rating) => void; live: boolean }) {
  // The app logs Accepted or not; it has no Hint result.
  const verdicts = VERDICTS.filter((x) => !live || x !== 'Hint')
  return (
    <div className="pt-rate">
      <Seg label="Result" value={value.verdict} options={verdicts.map((x) => ({ id: x, label: x }))} onPick={(verdict) => onChange({ ...value, verdict })} />
      <span className="pt-btns">
        <span className="pt-dim">Confidence</span>
        <Seg label="Confidence" value={value.confidence} options={[1, 2, 3, 4].map((n) => ({ id: n, label: n }))} onPick={(confidence) => onChange({ ...value, confidence })} />
      </span>
    </div>
  )
}

export function PrepPage({ d, hub }: { d: Demo; hub: Hub }) {
  const { v } = hub
  // Live a pattern's size is not known, only what is solved: fewest first.
  const list = d.live ? [...v.patterns].sort((a, b) => a.solved - b.solved) : weakestFirst(v.patterns)
  const wait = waiting(d, 'prep')
  const solved = v.patterns.reduce((n, x) => n + x.solved, 0)
  const [pick, setPick] = useState('')
  const [note, setNote] = useState<string | null>(null)
  // What was logged here: the kit keeps two results, this keeps the Hint and the confidence too.
  const [rated, setRated] = useState<Record<string, Rating>>({})
  const field = useRef<HTMLInputElement>(null)
  useKeys(d, { a: () => field.current?.focus(), Escape: () => setNote(null) })

  const patternOf = (problem: string) => d.state.patternEdit[problem] ?? v.reviews.find((r) => r.problem === problem)?.pattern ?? v.attempts.find((a) => a.problem === problem)?.pattern ?? null
  const sel = list.find((x) => x.name === pick) ?? list[0]
  const tried = v.attempts.filter((a) => patternOf(a.problem) === sel?.name)
  const conf = tried.map((a) => rated[a.problem]?.confidence).find((n) => n !== undefined)
  const due = v.reviews.filter((r) => !r.reviewed)
  const queue = [...due].sort((a, b) => Number(isLate({ when: b.due })) - Number(isLate({ when: a.due })))

  const log = (problem: string, r: Rating) => {
    // Live the log is the server's; nothing is kept beside it.
    if (!d.live) setRated({ ...rated, [problem]: r })
    if (r.verdict === 'Hint') {
      d.review(problem)
      d.doAct('Reviewed', `${problem}, with a hint, confidence ${r.confidence}`)
    } else d.reviewResult(problem, r.verdict === 'Accepted' ? 'Accepted' : 'Wrong answer', r.confidence)
    hub.logAttempt(null)
  }

  return (
    <div className="pt-prep">
      <section className="pt-skyline" aria-label="Pattern coverage, weakest first">
        <header>
          <h1>Prep</h1>
          <span>{wait ?? (d.live ? `${solved} solved, fewest first` : `${solved} of ${v.patterns.reduce((n, x) => n + x.total, 0)} solved, weakest pattern first`)}</span>
          <span className="pt-gap" />
          {sel && (
            <span aria-live="polite">
              <b>{sel.name}</b>: {d.live ? `${sel.solved} solved` : `${Math.round(share(sel) * 100)}% solved, ${conf ? `confidence ${conf} of 4` : 'confidence not rated yet'}`},{' '}
              {tried[0] ? `last practiced ${tried[0].day}` : 'not in the recent log'}
            </span>
          )}
        </header>
        <ul>
          {list.map((x) => (
            <li key={x.name}>
              <button type="button" aria-pressed={x.name === sel?.name} onClick={() => setPick(x.name)}>
                <Tower p={d.live ? { ...x, solved: Math.min(16, x.solved), total: Math.min(16, x.total) } : x} on={x.name === sel?.name} />
                <span>{x.name}</span>
                <span className="pt-mono">
                  {d.live ? x.solved : `${x.solved}/${x.total}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <div className="pt-prep-grid">
        <Sec title="Reviews due" aside={wait ? undefined : `${due.length} waiting`}>
          <ul className="pt-reviews">
            {queue.map((r) => (
              <li key={r.problem}>
                <p>
                  <span>{r.problem}</span>
                  <b className={isLate({ when: r.due }) ? 'pt-hotb' : 'pt-num'}>{isLate({ when: r.due }) ? r.due : dueText(r.due)}</b>
                </p>
                <div>
                  <span className="pt-dim">
                    {r.pattern}, {STEPS[Math.min(r.step, STEPS.length) - 1]}-day step
                  </span>
                  <button type="button" className="pt-tb" onClick={() => (d.live ? openUrl(leetcode(r.problem)) : d.doAct('Opened', `${r.problem} on LeetCode`))}>
                    {d.live ? 'Search LeetCode ↗' : 'Open ↗'}
                  </button>
                  {!d.live && (
                    <>
                      <button type="button" className="pt-tb" onClick={() => setNote(r.problem)}>
                        Note
                      </button>
                      <button type="button" className="pt-tb" onClick={() => d.review(r.problem)}>
                        Mark done
                      </button>
                    </>
                  )}
                  <button type="button" className="pt-btn" aria-expanded={hub.attempt === r.problem} onClick={() => hub.logAttempt(hub.attempt === r.problem ? null : r.problem)}>
                    Review
                  </button>
                </div>
                {hub.attempt === r.problem && <ReviewForm live={d.live} onSave={(x) => log(r.problem, x)} />}
              </li>
            ))}
            {queue.length === 0 && <li className="pt-quiet">{wait ?? 'Nothing due.'}</li>}
          </ul>
        </Sec>

        <div className="pt-stack">
          <Sec title="This week" aside={v.prep.nextMock ? `Next mock ${v.prep.nextMock}` : undefined}>
            <PracticeTimer d={d} />
          </Sec>
          <AddProblem d={d} hub={hub} inputRef={field} onAdd={(problem, r) => setRated({ ...rated, [problem]: r })} />
          <Sec title="Obsidian" aside={v.prepSync.vault ? `${v.prepSync.vault}/${v.prepSync.folder}` : undefined}>
            <p>{d.live ? (wait ?? 'Sync reads the NeetCode notes in Obsidian.') : d.state.prepSynced ? `Synced. ${v.prepSync.wouldMarkDone.join(' and ')} marked done.` : `A sync would mark ${v.prepSync.wouldMarkDone.length} done: ${v.prepSync.wouldMarkDone.join(', ')}.`}</p>
            <div className="pt-btns pt-below">
              <button type="button" className="pt-btn" onClick={d.prepSync}>
                Sync
              </button>
              <WriteBack d={d} />
            </div>
          </Sec>
        </div>

        <div className="pt-stack">
          {note && (
            <Sec
              title={note}
              className="pt-notecard"
              aside={
                <button type="button" className="pt-btn" onClick={() => setNote(null)}>
                  Close
                </button>
              }
            >
              <p className="pt-dim">
                {v.prepSync.folder}/{note}.md, read only
              </p>
              <dl className="pt-reads pt-reads-sm">
                {[
                  { label: 'Pattern', value: patternOf(note) ?? 'Not set' },
                  { label: 'Last result', value: v.attempts.find((a) => a.problem === note)?.result ?? 'None logged' },
                  { label: 'Next review', value: v.reviews.find((r) => r.problem === note && !r.reviewed)?.due ?? 'None waiting' },
                ].map((r) => (
                  <Leader key={r.label} r={r} />
                ))}
              </dl>
            </Sec>
          )}
          <Sec title="LeetCode log" aside={d.live ? <PageTools className="pt-tb" /> : undefined}>
            <ul className="pt-reviews">
              {d.live && v.attempts.length === 0 && <li className="pt-quiet">{wait ?? 'Nothing logged yet.'}</li>}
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

function ReviewForm({ onSave, live }: { onSave: (r: Rating) => void; live: boolean }) {
  const [r, setR] = useState<Rating>(FRESH)
  return (
    <div className="pt-reviewform">
      <Rate live={live} value={r} onChange={setR} />
      <button type="button" className="pt-btn" onClick={() => onSave(r)}>
        Save
      </button>
    </div>
  )
}

function AddProblem({ d, hub, inputRef, onAdd }: { d: Demo; hub: Hub; inputRef: React.RefObject<HTMLInputElement | null>; onAdd: (problem: string, r: Rating) => void }) {
  // Shared by every layout; Search can send a link here ("lc two-sum"), and logging it empties it.
  const text = d.state.prepUrl
  const setText = d.setPrepUrl
  const [r, setR] = useState<Rating>(FRESH)
  const title = problemTitle(text)
  const known = title && hub.v.reviews.some((x) => x.problem === title)
  return (
    <Sec title="Add a problem">
      <form
        className="pt-field"
        onSubmit={(e) => {
          e.preventDefault()
          if (!title || known) return
          if (d.live) d.addProblem(text, r.verdict === 'Accepted' ? 'Accepted' : 'Wrong answer', r.confidence)
          else {
            d.addProblem(text)
            onAdd(title, r)
          }
        }}
      >
        <label htmlFor="pt-problem">LeetCode or NeetCode link</label>
        <div>
          <input id="pt-problem" ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setText('')} autoComplete="off" spellCheck={false} />
          <button type="submit" className="pt-btn" disabled={!title || !!known}>
            Add
          </button>
        </div>
        {text.trim() && (
          <>
            <p className="pt-preview" aria-live="polite">
              {!title ? 'Not a LeetCode or NeetCode link' : known ? `${title} is already in the log` : `${title}, ${r.verdict.toLowerCase()}, confidence ${r.confidence}`}
            </p>
            <Rate live={d.live} value={r} onChange={setR} />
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
        <button type="button" className="pt-btn" onClick={() => (d.setWriteBack(true), setAsk(false))}>
          Yes, write to my notes
        </button>
        <button type="button" className="pt-btn" onClick={() => setAsk(false)}>
          Cancel
        </button>
      </>
    )
  return (
    <button type="button" className="pt-chip" aria-pressed={on} onClick={() => (on ? d.setWriteBack(false) : setAsk(true))}>
      Write done to Obsidian: {on ? 'on' : 'off'}
    </button>
  )
}

function LogRow({ d, a, rating, pattern, names, onNote }: { d: Demo; a: Hub['v']['attempts'][number]; rating?: Rating; pattern: string | null; names: string[]; onNote: () => void }) {
  const [edit, setEdit] = useState(false)
  const done = d.state.reviewed[a.problem]
  // Page tools holds the note; marking an old attempt done has no route.
  const result = rating?.verdict ?? a.result
  return (
    <li>
      <p>
        <span>{a.problem}</span>
        <button type="button" className="pt-chip" aria-expanded={edit} aria-label={`Patterns of ${a.problem}: ${pattern ?? 'not set'}`} onClick={() => setEdit(!edit)}>
          {pattern ?? 'Set pattern'}
        </button>
      </p>
      <div>
        <span className="pt-dim">
          {a.day}, <span className={result === 'Accepted' ? 'pt-ok' : 'pt-warn'}>{result.toLowerCase()}</span>, {a.tries} {a.tries === 1 ? 'try' : 'tries'}
          {rating && `, confidence ${rating.confidence}`}
        </span>
        {!d.live && (
          <>
            <button type="button" className="pt-tb" onClick={onNote}>
              Note
            </button>
            <button type="button" className="pt-tb" disabled={done} onClick={() => d.review(a.problem)}>
              {done ? 'Done' : 'Mark done'}
            </button>
          </>
        )}
      </div>
      {edit && (
        <div className="pt-chips">
          {names.map((n) => (
            <button key={n} type="button" className="pt-chip" aria-pressed={pattern === n} onClick={() => (d.editPatterns(a.problem, n), setEdit(false))}>
              {n}
            </button>
          ))}
        </div>
      )}
    </li>
  )
}
