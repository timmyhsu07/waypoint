// Cyber mono, Prep: pattern coverage as sixteen spines, weakest first, each filled by the share solved. Under them
// the reviews due, this week's practice and Obsidian, and the log.

import { useRef, useState, type RefObject, type CSSProperties } from 'react'
import { problemTitle } from '../../demo'
import type { Demo } from '../../useDemo'
import { useKeys } from '../../kit/keys'
import { loadOf } from '../../kit/hubLive'
import { daysAgo, useProblemNote } from '../../kit/liveMore'
import { share, weakestFirst } from '../../kit/rules'
import { dueText, isLate } from '../../kit/todo'
import { Spare } from './fx'
import { orWait } from './helpers'
import { Due, Frame, Head, Lead, Pencil, Practice, Seg, Spine, Waiting, type PageProps } from './parts'

/** Days between reviews, by step; then every 60. */
const STEPS = [1, 3, 7, 14, 30, 60]
const VERDICTS = [
  { id: 'Accepted', label: 'Accepted' },
  { id: 'Not accepted', label: 'Not accepted' },
  { id: 'Hint', label: 'Needed a hint' },
] as const
type Rating = { verdict: (typeof VERDICTS)[number]['id']; confidence: number }
const LEVELS = [1, 2, 3, 4].map((id) => ({ id, label: String(id) }))
const START: Rating = { verdict: 'Accepted', confidence: 3 }

function Rate({ value, onChange }: { value: Rating; onChange: (r: Rating) => void }) {
  return (
    <div className="cm-rate">
      <Seg label="Result" options={VERDICTS} value={value.verdict} onPick={(verdict) => onChange({ ...value, verdict })} />
      <span className="cm-row">
        <span className="cm-soft">Confidence</span>
        <Seg label="Confidence" options={LEVELS} value={value.confidence} onPick={(confidence) => onChange({ ...value, confidence })} />
      </span>
    </div>
  )
}

function ReviewForm({ onSave }: { onSave: (r: Rating) => void }) {
  const [r, setR] = useState(START)
  return (
    <div className="cm-reviewform">
      <Rate value={r} onChange={setR} />
      <button type="button" className="cm-btn cm-btn-solid cm-btn-low" onClick={() => onSave(r)}>
        Save
      </button>
    </div>
  )
}

function AddProblem({ d, hub, inputRef, onAdd }: PageProps & { inputRef: RefObject<HTMLInputElement | null>; onAdd: (problem: string, r: Rating) => void }) {
  // Shared by every layout; Search can send a link here ("lc two-sum"), and logging it empties it.
  const text = d.state.prepUrl
  const setText = d.setPrepUrl
  const [r, setR] = useState(START)
  const title = problemTitle(text)
  const known = !!title && hub.v.reviews.some((x) => x.problem === title)
  return (
    <form
      className="cm-addproblem"
      onSubmit={(e) => {
        e.preventDefault()
        if (!title || known) return
        d.addProblem(text, r.verdict === 'Not accepted' ? 'Wrong answer' : r.verdict, r.confidence)
        onAdd(title, r)
      }}
    >
      <label htmlFor="cm-problem">LeetCode or NeetCode link</label>
      <div className="cm-row">
        <input id="cm-problem" ref={inputRef} className="cm-input" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setText('')} autoComplete="off" spellCheck={false} />
        <button type="submit" className="cm-btn" disabled={!title || known}>
          Add
        </button>
      </div>
      <Rate value={r} onChange={setR} />
      {text.trim() && (
        <p className="cm-preview" aria-live="polite">
          {!title ? 'Not a LeetCode or NeetCode link' : known ? `${title} is already in the log` : `${title}, ${r.verdict.toLowerCase()}, confidence ${r.confidence}`}
        </p>
      )}
    </form>
  )
}

function WriteBack({ d }: { d: Demo }) {
  const on = d.state.writeBack
  const [ask, setAsk] = useState(false)
  if (ask)
    return (
      <span className="cm-row">
        <button type="button" className="cm-btn" onClick={() => (d.setWriteBack(true), setAsk(false))}>
          Yes, write
        </button>
        <button type="button" className="cm-btn" onClick={() => setAsk(false)}>
          Cancel
        </button>
      </span>
    )
  return (
    <button type="button" role="switch" aria-checked={on} className="cm-switch" onClick={() => (on ? d.setWriteBack(false) : setAsk(true))}>
      Write done to Obsidian
    </button>
  )
}

export function PrepPage({ d, hub }: PageProps) {
  const { v } = hub
  const list = weakestFirst(v.patterns)
  const more = d.hub?.more
  const [pick, setPick] = useState('')
  const [note, setNote] = useState<string | null>(null)
  const [edit, setEdit] = useState<string | null>(null)
  // What was rated here: the kit keeps two results, this keeps the Hint and the confidence too.
  const [rated, setRated] = useState<Record<string, Rating>>({})
  const field = useRef<HTMLInputElement>(null)
  useKeys(d, { a: () => field.current?.focus(), Escape: () => setNote(null) })

  const patternOf = (p: string) => d.state.patternEdit[p] ?? v.reviews.find((r) => r.problem === p)?.pattern ?? v.attempts.find((a) => a.problem === p)?.pattern ?? null
  const sel = list.find((x) => x.name === pick) ?? list[0]
  const tried = v.attempts.filter((a) => patternOf(a.problem) === sel?.name)
  const conf = tried.map((a) => rated[a.problem]?.confidence).find((n) => n !== undefined)
  const queue = v.reviews.filter((r) => !r.reviewed).sort((a, b) => Number(isLate({ when: b.due })) - Number(isLate({ when: a.due })))
  const solved = v.patterns.reduce((n, x) => n + x.solved, 0)
  const total = v.patterns.reduce((n, x) => n + x.total, 0)
  const log = (problem: string, r: Rating) => {
    setRated({ ...rated, [problem]: r })
    if (r.verdict === 'Hint' && d.live) d.reviewResult(problem, 'Hint', r.confidence)
    else if (r.verdict === 'Hint') {
      d.review(problem)
      d.doAct('Reviewed', `${problem}, with a hint, confidence ${r.confidence}`)
    } else d.reviewResult(problem, r.verdict === 'Accepted' ? 'Accepted' : 'Wrong answer', r.confidence)
    hub.logAttempt(null)
  }
  const noteSlug = d.live ? (v.reviews.find((r) => r.problem === note)?.slug ?? v.attempts.find((a) => a.problem === note)?.slug) : undefined
  const file = useProblemNote(d, noteSlug)

  return (
    <div className="cm-prep">
      <Frame label="Pattern coverage, weakest first" spine={orWait(d, 'prep', 'prep', total ? `${solved} of ${total} solved` : 'no problems yet')} share={total ? solved / total : 0} focal className="cm-cover">
        <div className="cm-cover-head">
          <h1 className="cm-h1">Prep</h1>
          {sel ? (
            <p aria-live="polite">
              <span className="cm-strong">{sel.name}</span>:{' '}
              {d.live
                ? [
                    sel.total ? `${Math.round(share(sel) * 100)}% solved` : 'no problems yet',
                    sel.confidence ? `confidence ${Math.round(sel.confidence * 10) / 10} of 4` : 'confidence not rated yet',
                    sel.lastMs ? `last practiced ${daysAgo(sel.lastMs, d.state.data.now)}` : 'not in the recent log',
                  ].join(', ')
                : `${Math.round(share(sel) * 100)}% solved, ${conf ? `confidence ${conf} of 4` : 'confidence not rated yet'}, ${tried[0] ? `last practiced ${tried[0].day}` : 'not in the recent log'}`}
            </p>
          ) : (
            <p className="cm-soft">{orWait(d, 'prep', 'patterns', 'No patterns yet')}</p>
          )}
          {v.prep.nextMock && <span className="cm-px">Next mock {v.prep.nextMock}</span>}
        </div>
        <ul className="cm-spines">
          {list.map((x, i) => (
            <li key={x.name} style={{ '--n': x.name.length, '--i': i } as CSSProperties}>
              <button type="button" aria-pressed={x.name === sel?.name} aria-label={x.total ? `${x.name}, ${x.solved} of ${x.total} solved` : `${x.name}, no problems yet`} onClick={() => setPick(x.name)}>
                <Spine text={x.name} share={share(x)} />
                <span className="cm-px">{x.total ? `${x.solved}/${x.total}` : x.solved}</span>
              </button>
            </li>
          ))}
        </ul>
      </Frame>

      <Frame label="Reviews due" spine={orWait(d, 'prep', 'reviews', `${queue.length} waiting`)} share={0} className="cm-queue">
        <Head n="01" title="Reviews due" />
        <ul className="cm-list cm-ruled cm-problems">
          {queue.map((r) => (
            <li key={r.problem}>
              <div className="cm-pair">
                <span className="cm-strong">{r.problem}</span>
                <Lead />
                <Due when={isLate({ when: r.due }) ? r.due : dueText(r.due)} urgent={false} />
              </div>
              <div className="cm-soft">
                {r.pattern}, {STEPS[Math.max(1, Math.min(r.step, STEPS.length)) - 1]}-day step
              </div>
              <div className="cm-row">
                <button type="button" className="cm-btn cm-btn-low" aria-expanded={hub.attempt === r.problem} onClick={() => hub.logAttempt(hub.attempt === r.problem ? null : r.problem)}>
                  Log review
                </button>
                {(!d.live || (more && r.slug)) && (
                  <button type="button" className="cm-btn cm-btn-low" onClick={() => (d.live ? more?.openProblem(r.slug!) : d.doAct('Opened', `${r.problem} on LeetCode`))}>
                    Open ↗
                  </button>
                )}
                {(!d.live || (more && r.slug && r.hasNote)) && (
                  <button type="button" className="cm-btn cm-btn-low" onClick={() => setNote(r.problem)}>
                    Note
                  </button>
                )}
                {(!d.live || (more && r.slug)) && (
                  <button type="button" className="cm-btn cm-btn-low" disabled={r.done} onClick={() => (d.live ? void more?.markDone(r.slug!) : d.review(r.problem))}>
                    {r.done ? 'Finished' : 'Finish problem'}
                  </button>
                )}
              </div>
              {hub.attempt === r.problem && <ReviewForm onSave={(x) => log(r.problem, x)} />}
            </li>
          ))}
          {queue.length === 0 && <li className="cm-soft">{orWait(d, 'prep', 'reviews', 'Nothing due')}</li>}
        </ul>
      </Frame>

      <Frame label="This week" spine={orWait(d, 'prep', 'practice', `${v.prep.hours} of ${v.prep.target} h`)} share={v.prep.share} className="cm-prepweek">
        <Head n="02" title="This week" />
        <Practice d={d} />
        <Head n="03" title="Add a problem" />
        <AddProblem d={d} hub={hub} inputRef={field} onAdd={(problem, r) => setRated({ ...rated, [problem]: r })} />
        <Head n="04" title="Obsidian">
          {d.live ? undefined : `${v.prepSync.vault}/${v.prepSync.folder}`}
        </Head>
        {loadOf(d, 'prep') === 'ready' && (
          <p>
            {d.state.prepSynced ? 'Read, marked done: ' : 'Reading now would mark done: '}
            {d.live && !d.state.writeBack ? 'nothing, write-back is off' : v.prepSync.wouldMarkDone.length ? `${v.prepSync.wouldMarkDone.join(', ')} (${v.prepSync.wouldMarkDone.length})` : '0'}
          </p>
        )}
        <div className="cm-row cm-wrap">
          <button type="button" className="cm-btn" onClick={d.prepSync}>
            Read from Obsidian
          </button>
          <WriteBack d={d} />
        </div>
        <Spare scene="ridges" />
      </Frame>

      <Frame label={note ? `Note, ${note}` : 'LeetCode log'} spine={note ? 'Read only' : orWait(d, 'prep', 'the log', `${v.attempts.length} attempts`)} share={note ? 1 : 0} className="cm-lclog">
        {note ? (
          <>
            <Head n="05" title={note}>
              <button type="button" className="cm-btn cm-btn-low" onClick={() => setNote(null)}>
                Close
              </button>
            </Head>
            <p className="cm-soft">{d.live ? (file?.note?.title ?? note) : `${v.prepSync.folder}/${note}.md`}</p>
            <ul className="cm-list cm-pairs">
              {[
                ['Pattern', patternOf(note) ?? 'not set'],
                ['Last result', v.attempts.find((a) => a.problem === note)?.result ?? 'none logged'],
                ['Next review', v.reviews.find((r) => r.problem === note && !r.reviewed)?.due ?? 'none waiting'],
              ].map(([k, x]) => (
                <li key={k}>
                  <span className="cm-soft">{k}</span>
                  <Lead />
                  <span>{x}</span>
                </li>
              ))}
            </ul>
            {file?.state === 'loading' && <p className="cm-soft" role="status">Loading the note</p>}
            {file?.state === 'failed' && (
              <p className="cm-soft" role="status">
                Could not load the note{' '}
                <button type="button" className="cm-btn cm-btn-low" onClick={() => noteSlug && void more?.openProblemNote(noteSlug)}>
                  Retry
                </button>
              </p>
            )}
            {file?.note && <p style={{ whiteSpace: 'pre-wrap' }}>{file.note.body}</p>}
          </>
        ) : (
          <>
            <Head n="05" title="LeetCode log" />
            <Waiting d={d} group="prep" what="the log">
              {v.attempts.length === 0 && <p className="cm-soft">No attempts yet</p>}
            </Waiting>
            <ul className="cm-list cm-ruled cm-problems">
              {v.attempts.map((a, i) => {
                const r = rated[a.problem]
                const p = patternOf(a.problem)
                const isDone = !!d.state.reviewed[a.problem] || !!a.done
                return (
                  <li key={`${a.problem}${i}`}>
                    <div className="cm-pair">
                      <span className="cm-strong">{a.problem}</span>
                      <Lead />
                      <span className="cm-px">{a.day}</span>
                    </div>
                    <div className="cm-soft">
                      {r ? r.verdict : a.result}, {a.tries} {a.tries === 1 ? 'try' : 'tries'}{d.live && !r ? '' : ', '}{r ? `confidence ${r.confidence}` : d.live ? '' : 'not rated'}
                    </div>
                    <div className="cm-row">
                      <button type="button" className="cm-btn cm-btn-low" aria-expanded={edit === a.problem} aria-label={d.live && !p ? `Set the pattern of ${a.problem}` : `Pattern of ${a.problem}: ${p ?? 'not set'}`} onClick={() => setEdit(edit === a.problem ? null : a.problem)}>
                        {p ?? 'Set pattern'} <Pencil />
                      </button>
                      {(!d.live || (more && a.slug && a.hasNote)) && (
                        <button type="button" className="cm-btn cm-btn-low" onClick={() => setNote(a.problem)}>
                          Note
                        </button>
                      )}
                      {(!d.live || (more && a.slug)) && (
                        <button type="button" className="cm-btn cm-btn-low" disabled={isDone} onClick={() => (d.live ? void more?.markDone(a.slug!) : d.review(a.problem))}>
                          {isDone ? 'Finished' : 'Finish problem'}
                        </button>
                      )}
                    </div>
                    {edit === a.problem && (
                      <div className="cm-chips" role="group" aria-label="Pick a pattern">
                        {v.patterns.map((x) => (
                          <button key={x.name} type="button" className="cm-chip" aria-pressed={p === x.name} onClick={() => (d.editPatterns(a.problem, x.name), setEdit(null))}>
                            {x.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </Frame>
    </div>
  )
}
