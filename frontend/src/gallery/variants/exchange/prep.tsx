// Terminal: Prep. LeetCode patterns and probability topics, weakest first; under them the problem log, which says when to do
// a problem again, the probability log, and one place to add either.

import { useMemo, useRef, useState, type RefObject } from 'react'
import { useKept } from '../../../styles/putBack'
import { problemTitle } from '../../demo'
import { useKeys } from '../../kit/keys'
import { daysAgo, useProblemNote } from '../../kit/liveMore'
import { count, weakestFirst } from '../../kit/rules'
import { isLate, whenWords } from '../../kit/todo'
import type { SampleQuestion } from '../../sample'
import type { Rating, Verdict } from './ctx'
import { wait } from './ctx'
import { hasNote, problemSlugOf, slug } from './helpers'
import { Cmd, Field, Icon, Panel, PracticeButton, PracticeLine, Row, Seg, Sure, type Ctx } from './parts'
import { LastSync } from '../../kit/LastSync'

/** Days between reviews, by step; then every 60. */
const STEPS = [1, 3, 7, 14, 30, 60]
const VERDICTS = [['ok', 'Accepted'], ['no', 'Not accepted'], ['hint', 'Needed a hint']] as const
const RESULTS = [['right', 'Right'], ['wrong', 'Wrong'], ['hint', 'Needed a hint']] as const
const WORD: Record<Verdict, string> = { ok: 'accepted', no: 'not accepted', hint: 'needed a hint' }
const SAID: Record<SampleQuestion['result'], string> = { right: 'right', wrong: 'wrong', hint: 'needed a hint' }
const SURE = [[1, '1'], [2, '2'], [3, '3'], [4, '4']] as const
const MOST = 14

function Rate<T extends string>({ of, value, sure, onValue, onSure }: { of: readonly (readonly [T, string])[]; value: T; sure: number; onValue: (v: T) => void; onSure: (n: number) => void }) {
  return (
    <>
      <div className="ex-pick">
        <span>Result</span>
        <Seg label="Result" value={value} of={of} onPick={onValue} />
      </div>
      <div className="ex-pick">
        <span title="How sure you were, 1 to 4">Sure</span>
        <Seg label="How sure" value={sure} of={SURE} onPick={onSure} />
      </div>
    </>
  )
}

const patternOf = (ctx: Ctx, problem: string) => ctx.d.state.patternEdit[problem] ?? ctx.hub.v.reviews.find((r) => r.problem === problem)?.pattern ?? ctx.hub.v.attempts.find((a) => a.problem === problem)?.pattern ?? null

/** A cell for each one, solid once it is done; a long row is drawn to scale. */
const Cells = ({ on, of }: { on: number; of: number }) => {
  const n = Math.min(MOST, of)
  return (
    <span className="cells" aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} data-on={i < Math.round((on / of) * n) || undefined} />
      ))}
    </span>
  )
}

function Top({ ctx }: { ctx: Ctx }) {
  const { v } = ctx.hub
  const { live, state } = ctx.d
  const list = weakestFirst(v.patterns)
  const loading = wait(ctx, 'prep')
  const sum = (f: (x: (typeof v.patterns)[number]) => number) => v.patterns.reduce((n, x) => n + f(x), 0)
  const [solved, total] = [sum((x) => x.solved), sum((x) => x.total)]
  const [right, asked] = [v.topics.reduce((n, t) => n + t.right, 0), v.topics.reduce((n, t) => n + t.total, 0)]
  const half = Math.ceil(list.length / 2)
  return (
    <section className="ex-panel ex-cover" data-focal aria-label="Patterns and topics, weakest first">
      <div className="hd">
        <h1>Prep</h1>
        <span className="dim">{loading ?? `${total ? `${solved} of ${total} problems` : 'No problems yet'}, ${asked ? `${right} of ${count(asked, 'probability question')}` : 'no probability questions yet'}`}</span>
        <span className="gap" />
        {v.prep.nextMock && <span className="dim">next mock {v.prep.nextMock}</span>}
        <PracticeLine ctx={ctx} />
        {v.prep.running && <b>{v.prep.run}</b>}
        <PracticeButton ctx={ctx} />
      </div>
      <div className="cols">
        <div>
          <h3>
            LeetCode patterns <span>weakest first</span>
          </h3>
          <div className="two">
            {[list.slice(0, half), list.slice(half)].map((part, k) => (
              <div key={k}>
                {part.map((p) => {
                  const tried = v.attempts.filter((a) => patternOf(ctx, a.problem) === p.name)
                  const conf = live ? p.confidence : tried.map((a) => ctx.ui.rated[a.problem]?.confidence).find((n) => n !== undefined)
                  const last = !live ? tried[0]?.day : p.lastMs ? daysAgo(p.lastMs, state.data.now) : undefined
                  const about = [conf ? `sure ${Math.round(conf * 10) / 10} of 4` : 'not rated', last ? `last ${last}` : 'not practiced yet'].join(', ')
                  return (
                    <button key={p.name} type="button" className="ex-pattern" aria-pressed={p.name === ctx.ui.pattern} title={about} aria-label={`${p.name}, ${p.total ? `${p.solved} of ${p.total} solved` : 'no problems yet'}, ${about}`} onClick={() => ctx.run(`lc pattern ${slug(p.name)}`)}>
                      <b>{p.name}</b>
                      {p.total ? <Cells on={p.solved} of={p.total} /> : <span className="none">no problems yet</span>}
                      <span>{p.total > 0 && `${p.solved} of ${p.total}`}</span>
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
          {!loading && !list.length && <p className="dim">No patterns yet</p>}
        </div>
        <div>
          <h3>
            Probability topics <span>weakest first</span>
          </h3>
          {v.topics.map((t) => (
            <div key={t.name} className="ex-pattern">
              <b>{t.name}</b>
              <Cells on={t.right} of={t.total} />
              <span>
                {t.right} of {t.total}
              </span>
            </div>
          ))}
          {!v.topics.length && <p className="dim">{loading ?? 'None yet. Add a question below'}</p>}
        </div>
      </div>
    </section>
  )
}

type Problem = { name: string; day: string; tries: number; accepted: boolean | null; again: string | null; due: boolean; step: number; done: boolean }

/** Every problem once: those to do again first, then the rest as they were tried. */
function useProblems(ctx: Ctx): Problem[] {
  const { reviews, attempts } = ctx.hub.v
  const { reviewed } = ctx.d.state
  return useMemo(() => {
    const names = [...new Set([...reviews.map((r) => r.problem), ...attempts.map((a) => a.problem)])]
    const list = names.map((name): Problem => {
      const a = attempts.find((x) => x.problem === name)
      const r = reviews.find((x) => x.problem === name)
      const open = r && !r.reviewed ? r : null
      const due = !!open && (open.due === 'Today' || isLate({ when: open.due }))
      return {
        name, due, day: a?.day ?? '', tries: a?.tries ?? 0, accepted: a ? a.result === 'Accepted' : null, step: r?.step ?? 0,
        again: open ? (open.due === 'Today' ? 'again today' : due ? `again now, ${whenWords(open.due)}` : `again ${/^\d+d$/.test(open.due) ? `in ${open.due.slice(0, -1)} days` : open.due}`) : null,
        done: !!(reviewed[name] || a?.done || r?.done),
      }
    })
    return [...list.filter((p) => p.due), ...list.filter((p) => !p.due)]
  }, [reviews, attempts, reviewed])
}

function ProblemLog({ ctx }: { ctx: Ctx }) {
  const { v, attempt } = ctx.hub
  const { live } = ctx.d
  const list = useProblems(ctx)
  const [open, setOpen] = useState<string | null>(null)
  const [tagging, setTagging] = useState(false)
  const [r, setR] = useState<Rating>({ verdict: 'ok', confidence: 3 })
  const due = list.filter((p) => p.due).length
  const loading = wait(ctx, 'prep')
  // Logging a review from a command opens its row too.
  const shown = attempt ?? open
  return (
    <Panel name="Problem log" className="ex-logs" right={loading ?? (due ? `${due} to do again` : 'nothing to do again')}>
      <ul>
        {list.map((p) => {
          const s = slug(p.name)
          const rated = ctx.ui.rated[p.name]
          const pattern = patternOf(ctx, p.name)
          const on = shown === p.name
          const good = rated ? rated.verdict === 'ok' : p.accepted
          return (
            <li key={p.name} data-open={on || undefined}>
              <button type="button" className="log" aria-expanded={on} onClick={() => (ctx.hub.logAttempt(null), setTagging(false), setOpen(on ? null : p.name))}>
                <span>
                  <b>{p.name}</b>
                  <span>{[p.day, p.tries > 0 && `${p.tries} ${p.tries === 1 ? 'try' : 'tries'}`, pattern].filter(Boolean).join(', ')}</span>
                </span>
                <span>
                  <span data-result={good === null ? undefined : good ? 'ok' : 'no'}>{rated ? WORD[rated.verdict] : p.accepted === null ? '' : p.accepted ? 'accepted' : 'wrong answer'}</span>
                  <span data-hot={p.due || undefined}>{p.again ?? (p.done ? 'finished' : '')}</span>
                </span>
              </button>
              {on && (
                <div className="more">
                  <div className="ex-bs">
                    <Cmd ctx={ctx} cmd={`lc open ${s}`} text="Open" label={`Open ${p.name} on LeetCode`} main />
                    {p.again && <Cmd ctx={ctx} cmd={`lc review ${s}`} text="Log a review" label={`Review ${p.name}`} on={attempt === p.name} />}
                    {(!live || hasNote(v, p.name)) && <Cmd ctx={ctx} cmd={`lc note ${s}`} text="Note" label={`Note on ${p.name}`} />}
                    <button type="button" className="ex-b" aria-expanded={tagging} aria-label={`Patterns of ${p.name}: ${pattern ?? (live ? 'change' : 'not set')}`} title={`lc tag ${s} <pattern>`} onClick={() => setTagging(!tagging)}>
                      Pattern
                    </button>
                    <Cmd ctx={ctx} cmd={`lc done ${s}`} text={p.done ? 'Finished' : 'Finish'} disabled={p.done} label={`Finish ${p.name}`} />
                  </div>
                  {p.step > 0 && <p className="dim">{STEPS[Math.min(p.step, STEPS.length) - 1]}-day step</p>}
                  {attempt === p.name && (
                    <>
                      <Rate of={VERDICTS} value={r.verdict} sure={r.confidence} onValue={(verdict) => setR({ ...r, verdict })} onSure={(confidence) => setR({ ...r, confidence })} />
                      <div className="ex-bs">
                        <Cmd ctx={ctx} cmd={`lc review ${s} ${r.verdict} ${r.confidence}`} text="Save the review" label={`Save the review of ${p.name}`} main />
                      </div>
                    </>
                  )}
                  {tagging && (
                    <div className="ex-bs">
                      {v.patterns.map((x) => (
                        <button key={x.name} type="button" className="ex-b" aria-pressed={pattern === x.name} onClick={() => (ctx.run(`lc tag ${s} ${slug(x.name)}`), setTagging(false))}>
                          {x.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </li>
          )
        })}
        {!list.length && <li className="dim">{loading ?? 'No problems yet. Add one at the right'}</li>}
      </ul>
    </Panel>
  )
}

/** A problem's note, read only, in the place of the log. */
function Note({ ctx, note }: { ctx: Ctx; note: string }) {
  const { v } = ctx.hub
  const { d } = ctx
  // Live, the note itself; the gallery has none to read.
  const noteSlug = d.live && hasNote(v, note) ? problemSlugOf(v, note) : null
  const read = useProblemNote(d, noteSlug)
  return (
    <Panel name={note} label={`Note: ${note}`} className="ex-logs" right={<button type="button" className="ex-lk" aria-label="Close the note" onClick={() => ctx.run('lc note off')}>Close</button>}>
      <p className="dim">
        {v.prepSync.folder && `${v.prepSync.folder}/`}
        {note}.md, read only
      </p>
      <Row k="Pattern">{patternOf(ctx, note) ?? 'not set'}</Row>
      <Row k="Last result">{(v.attempts.find((a) => a.problem === note)?.result ?? 'none logged').toLowerCase()}</Row>
      <Row k="Do it again">{v.reviews.find((r) => r.problem === note && !r.reviewed)?.due ?? 'no date'}</Row>
      {read?.state === 'loading' && <p className="dim">Loading note…</p>}
      {read?.state === 'failed' && (
        <p className="dim">
          Could not load the note{' '}
          <button type="button" className="ex-b" onClick={() => noteSlug && void d.hub?.more?.openProblemNote(noteSlug)}>
            Retry
          </button>
        </p>
      )}
      {read?.note && <div className="ex-notebody">{read.note.body}</div>}
    </Panel>
  )
}

function QuestionLog({ ctx }: { ctx: Ctx }) {
  const { questions } = ctx.hub.v
  const loading = wait(ctx, 'prep')
  return (
    <Panel name="Probability log" className="ex-logs" right={loading ?? (questions.length ? `last ${questions.length}` : undefined)}>
      <ul>
        {questions.map((q, i) => (
          <li key={q.id}>
            <div className="log">
              <span>
                <b>{q.question}</b>
                <span>{[q.topic, q.day, q.minutes && `${q.minutes} min`].filter(Boolean).join(', ')}</span>
              </span>
              <span>
                <span data-result={q.result === 'right' ? 'ok' : 'no'}>{SAID[q.result]}</span>
                <span>{q.sure ? `sure ${q.sure} of 4` : ''}</span>
              </span>
              <Sure ctx={ctx} cmd={`prob rm ${i + 1}`} text="Delete" icon={<Icon of="del" />} yes={false} label={`Delete ${q.question}`} />
            </div>
          </li>
        ))}
        {!questions.length && <li className="dim">{loading ?? 'No questions yet. Add one at the right'}</li>}
      </ul>
    </Panel>
  )
}

function Add({ ctx, input }: { ctx: Ctx; input: RefObject<HTMLInputElement | null> }) {
  const { d, hub } = ctx
  const { v } = hub
  const [kind, setKind] = useState<'leetcode' | 'prob'>('leetcode')
  const [r, setR] = useState<Rating>({ verdict: 'ok', confidence: 3 })
  const [q, setQ] = useState<{ result: SampleQuestion['result']; sure: number; topic: string }>({ result: 'right', sure: 3, topic: 'Conditional' })
  const [text, setText] = useKept(useState(''))
  const [minutes, setMinutes] = useState('')
  const topics = d.state.data.allTopics
  const topic = topics.includes(q.topic) ? q.topic : (topics[0] ?? '')
  const min = /^\d{1,3}$/.test(minutes.trim()) ? Number(minutes) : 0
  const ask = text.trim()
  const sync = v.prepSync
  const logIt = () => {
    if (!ask || !topic) return
    // A question can hold any sign, so it goes straight to the log, not through the command line.
    d.addQuestion({ question: ask, topic, result: q.result, sure: q.sure, ...(min ? { minutes: min } : {}) })
    setText('')
    setMinutes('')
  }
  return (
    <Panel name="Add" className="ex-add" head={<Seg label="What to add" value={kind} of={[['leetcode', 'LeetCode'], ['prob', 'Probability']]} onPick={setKind} />}>
      {kind === 'leetcode' ? (
        <>
          <Field
            // Shared by every design; Search can send a link here ("lc two-sum"), and logging it empties it.
            line={[d.state.prepUrl, d.setPrepUrl]}
            keep
            label="LeetCode or NeetCode link"
            inputRef={input}
            cmd={(t) => ctx.run(`lc add ${t} ${r.verdict} ${r.confidence}`)}
            read={(t) => {
              const title = problemTitle(t)
              if (!title) return { text: 'Not a LeetCode or NeetCode link', bad: true }
              return v.attempts.some((a) => a.problem === title) ? { text: `${title} is already in the log`, bad: true } : { text: `${title}, ${WORD[r.verdict]}, sure ${r.confidence} of 4` }
            }}
          />
          <Rate of={VERDICTS} value={r.verdict} sure={r.confidence} onValue={(verdict) => setR({ ...r, verdict })} onSure={(confidence) => setR({ ...r, confidence })} />
          <div className="ex-bs">
            <button type="button" className="ex-b" data-main disabled={!problemTitle(d.state.prepUrl)} onClick={() => ctx.run(`lc add ${d.state.prepUrl.trim()} ${r.verdict} ${r.confidence}`)}>
              Log it
            </button>
          </div>
        </>
      ) : (
        <>
          <Field label="Probability question" hint="The question, in a few words" line={[text, setText]} keep cmd={logIt} />
          <div className="ex-pick">
            <span>Topic</span>
            <select aria-label="Topic" value={topic} onChange={(e) => setQ({ ...q, topic: e.target.value })}>
              {topics.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <input aria-label="Minutes" placeholder="min" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
          </div>
          <Rate of={RESULTS} value={q.result} sure={q.sure} onValue={(result) => setQ({ ...q, result })} onSure={(sure) => setQ({ ...q, sure })} />
          <div className="ex-bs">
            <button type="button" className="ex-b" data-main disabled={!ask || !topic} onClick={logIt}>
              Log it
            </button>
          </div>
        </>
      )}
      <h3>Obsidian</h3>
      <p className="dim">
        {d.live
          ? `Your NeetCode notes say which problems are done${d.state.writeBack ? `. Write-back would mark ${count(sync.wouldMarkDone.length, 'note')}` : ''}`
          : `${sync.vault}/${sync.folder}: ${d.state.prepSynced ? `${sync.wouldMarkDone.length} marked done` : `reading now marks ${count(sync.wouldMarkDone.length, 'problem')} done`}`}
      </p>
      <div className="ex-bs">
        <LastSync d={d} id="prep" className="ex-lk" />
        {d.state.writeBack ? <Cmd ctx={ctx} cmd="lc write off" text="Stop writing done to it" /> : <Sure ctx={ctx} cmd="lc write on" text="Write done to it" />}
      </div>
    </Panel>
  )
}

export function PrepPage({ ctx }: { ctx: Ctx }) {
  const { d, ui } = ctx
  const field = useRef<HTMLInputElement>(null)
  useKeys(d, { a: () => field.current?.focus(), Escape: () => ui.lcNote && ctx.run('lc note off') })
  return (
    <div className="ex-prep">
      <Top ctx={ctx} />
      <div className="under">
        {ui.lcNote ? <Note ctx={ctx} note={ui.lcNote} /> : <ProblemLog ctx={ctx} />}
        <QuestionLog ctx={ctx} />
        <Add ctx={ctx} input={field} />
      </div>
    </div>
  )
}
