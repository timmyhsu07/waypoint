// Prep: the patterns as a skyline, weakest first, a floor for each problem and a light for each solved. Under it
// what is due, this week's hours, a new problem, Obsidian and the log.

import { useRef, useState } from 'react'
import { problemTitle } from '../../demo'
import type { Hub } from '../../kit/hub'
import { useKeys } from '../../kit/keys'
import { daysAgo, useProblemNote } from '../../kit/liveMore'
import { share, weakestFirst } from '../../kit/rules'
import { dueText, isLate, whenWords } from '../../kit/todo'
import type { Demo } from '../../useDemo'
import { openProblem, waiting } from './live'
import { Tower } from './art'
import { Icon, Leader, PracticeTimer, Sec, Seg } from './parts'

/** Days between reviews, by step; then every 60. */
const STEPS = [1, 3, 7, 14, 30, 60]
const VERDICTS = ['Accepted', 'Not accepted', 'Hint'] as const
type Verdict = (typeof VERDICTS)[number]
type Rating = { verdict: Verdict; confidence: number }
const FRESH: Rating = { verdict: 'Accepted', confidence: 3 }
const resultOf = (v: Verdict) => (v === 'Not accepted' ? 'Wrong answer' : v)
/** Floors a live tower can show; the largest pattern has 19 problems. */
const FLOORS = 19

function Rate({ value, onChange }: { value: Rating; onChange: (r: Rating) => void }) {
  return (
    <div className="pt-rate">
      <Seg label="Result" value={value.verdict} options={VERDICTS.map((x) => ({ id: x, label: x === 'Hint' ? 'Needed a hint' : x }))} onPick={(verdict) => onChange({ ...value, verdict })} />
      <span className="pt-btns">
        <span className="pt-dim">Confidence</span>
        <Seg label="Confidence" value={value.confidence} options={[1, 2, 3, 4].map((n) => ({ id: n, label: n }))} onPick={(confidence) => onChange({ ...value, confidence })} />
      </span>
    </div>
  )
}

export function PrepPage({ d, hub }: { d: Demo; hub: Hub }) {
  const { v } = hub
  const list = weakestFirst(v.patterns)
  const wait = waiting(d, 'prep')
  const solved = v.patterns.reduce((n, x) => n + x.solved, 0)
  const total = v.patterns.reduce((n, x) => n + x.total, 0)
  const [pick, setPick] = useState('')
  const [note, setNote] = useState<{ problem: string; slug?: string } | null>(null)
  const problemNote = useProblemNote(d, d.live ? note?.slug : null)
  const more = d.hub?.more
  const marks = v.prepSync.wouldMarkDone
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
    if (!d.live && r.verdict === 'Hint') {
      d.review(problem)
      d.doAct('Reviewed', `${problem}, with a hint, confidence ${r.confidence}`)
    } else d.reviewResult(problem, resultOf(r.verdict), r.confidence)
    hub.logAttempt(null)
  }

  return (
    <div className="pt-prep">
      <section className="pt-skyline" aria-label="Pattern coverage, weakest first">
        <header>
          <h1 className="pt-neon">Prep</h1>
          <span>{wait ?? (total ? `${solved} of ${total} solved, weakest pattern first` : 'no problems yet')}</span>
          <span className="pt-gap" />
          {sel && (
            <span aria-live="polite">
              <b>{sel.name}</b>: {sel.total ? `${Math.round(share(sel) * 100)}% solved` : 'no problems yet'},{' '}
              {d.live
                ? `${sel.confidence != null ? `confidence ${Math.round(sel.confidence * 10) / 10} of 4` : 'confidence not rated yet'}, ${sel.lastMs ? `last practiced ${daysAgo(sel.lastMs, d.state.data.now)}` : 'not practiced yet'}`
                : `${conf ? `confidence ${conf} of 4` : 'confidence not rated yet'}, ${tried[0] ? `last practiced ${tried[0].day}` : 'not in the recent log'}`}
            </span>
          )}
        </header>
        <ul>
          {list.map((x) => (
            <li key={x.name}>
              <button type="button" aria-pressed={x.name === sel?.name} onClick={() => setPick(x.name)}>
                <Tower p={d.live ? { ...x, solved: Math.min(FLOORS, x.solved), total: Math.min(FLOORS, x.total) } : x} on={x.name === sel?.name} />
                <span>{x.name}</span>
                <span className="pt-mono">
                  {x.total ? `${x.solved}/${x.total}` : 'no problems yet'}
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
                  <b className={isLate({ when: r.due }) ? 'pt-hotb' : 'pt-num'}>{isLate({ when: r.due }) ? whenWords(r.due) : dueText(r.due)}</b>
                </p>
                <div>
                  <span className="pt-dim">
                    {r.pattern}, {STEPS[Math.min(r.step, STEPS.length) - 1]}-day step
                  </span>
                  {(!d.live || r.slug) && (
                    <button type="button" className="pt-tb" onClick={() => (d.live ? openProblem(d, r) : d.doAct('Opened', `${r.problem} on LeetCode`))}>
                      Open ↗
                    </button>
                  )}
                  {(!d.live || r.hasNote) && (
                    <button type="button" className="pt-tb" onClick={() => setNote(r)}>
                      Note
                    </button>
                  )}
                  {(!d.live || r.slug) && (
                    <button type="button" className="pt-tb" disabled={r.done} onClick={() => (d.live ? void more?.markDone(r.slug!) : d.review(r.problem))}>
                      {r.done ? 'Finished' : 'Finish problem'}
                    </button>
                  )}
                  <button type="button" className="pt-btn" aria-expanded={hub.attempt === r.problem} onClick={() => hub.logAttempt(hub.attempt === r.problem ? null : r.problem)}>
                    Log review
                  </button>
                </div>
                {hub.attempt === r.problem && <ReviewForm onSave={(x) => log(r.problem, x)} />}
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
            <p>
              {d.live
                ? (wait ?? (marks.length || d.state.writeBack ? `Reading now would mark ${marks.length} done${marks.length ? `: ${marks.join(', ')}` : ''}.` : 'Your NeetCode notes say which problems are done.'))
                : d.state.prepSynced
                  ? `Read. ${marks.join(' and ')} marked done.`
                  : `Reading now would mark ${marks.length} done: ${marks.join(', ')}.`}
            </p>
            <div className="pt-btns pt-below">
              <button type="button" className="pt-btn" onClick={d.prepSync}>
                Read from Obsidian
              </button>
              <WriteBack d={d} />
            </div>
          </Sec>
        </div>

        <div className="pt-stack">
          {note && (
            <Sec
              title={note.problem}
              className="pt-notecard"
              aside={
                <button type="button" className="pt-btn" onClick={() => setNote(null)}>
                  Close
                </button>
              }
            >
              {d.live ? (
                <>
                  <p className="pt-dim">Obsidian note, read only</p>
                  {problemNote?.state === 'ready' ? (
                    <p className="pt-scroll" style={{ whiteSpace: 'pre-wrap', maxHeight: 240 }}>
                      {problemNote.note?.body}
                    </p>
                  ) : problemNote?.state === 'failed' ? (
                    <p className="pt-warn">
                      Couldn’t load the note{' '}
                      <button type="button" className="pt-tb" onClick={() => note.slug && void more?.openProblemNote(note.slug)}>
                        Retry
                      </button>
                    </p>
                  ) : (
                    <p className="pt-quiet">Loading…</p>
                  )}
                </>
              ) : (
                <>
                  <p className="pt-dim">
                    {v.prepSync.folder}/{note.problem}.md, read only
                  </p>
                  <dl className="pt-reads pt-reads-sm">
                    {[
                      { label: 'Pattern', value: patternOf(note.problem) ?? 'Not set' },
                      { label: 'Last result', value: v.attempts.find((a) => a.problem === note.problem)?.result ?? 'None logged' },
                      { label: 'Next review', value: v.reviews.find((r) => r.problem === note.problem && !r.reviewed)?.due ?? 'None waiting' },
                    ].map((r) => (
                      <Leader key={r.label} r={r} />
                    ))}
                  </dl>
                </>
              )}
            </Sec>
          )}
          <Sec title="LeetCode log">
            <ul className="pt-reviews">
              {d.live && v.attempts.length === 0 && <li className="pt-quiet">{wait ?? 'Nothing logged yet.'}</li>}
              {v.attempts.map((a, i) => (
                <LogRow key={`${a.problem}${i}`} d={d} a={a} rating={rated[a.problem]} pattern={patternOf(a.problem)} onNote={() => setNote(a)} names={v.patterns.map((x) => x.name)} />
              ))}
            </ul>
          </Sec>
        </div>
      </div>
    </div>
  )
}

function ReviewForm({ onSave }: { onSave: (r: Rating) => void }) {
  const [r, setR] = useState<Rating>(FRESH)
  return (
    <div className="pt-reviewform">
      <Rate value={r} onChange={setR} />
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
          if (d.live) d.addProblem(text, resultOf(r.verdict), r.confidence)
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
  const done = d.state.reviewed[a.problem] || a.done
  const result = rating?.verdict ?? a.result
  return (
    <li>
      <p>
        <span>{a.problem}</span>
        <button type="button" className="pt-chip" aria-expanded={edit} aria-label={`Patterns of ${a.problem}: ${pattern ?? 'not set'}`} onClick={() => setEdit(!edit)}>
          {pattern ?? 'Set pattern'}
          <Icon name="edit" size={13} />
        </button>
      </p>
      <div>
        <span className="pt-dim">
          {a.day}, <span className={result === 'Accepted' ? 'pt-ok' : 'pt-warn'}>{result.toLowerCase()}</span>, {a.tries} {a.tries === 1 ? 'try' : 'tries'}
          {rating && `, confidence ${rating.confidence}`}
        </span>
        {(!d.live || a.hasNote) && (
          <button type="button" className="pt-tb" onClick={onNote}>
            Note
          </button>
        )}
        {(!d.live || a.slug) && (
          <button type="button" className="pt-tb" disabled={done} onClick={() => (d.live ? void d.hub?.more?.markDone(a.slug!) : d.review(a.problem))}>
            {done ? 'Finished' : 'Finish problem'}
          </button>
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
