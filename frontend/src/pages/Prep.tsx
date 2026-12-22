import { usePrepDraft } from '../styles/drafts'
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import {
  addAttempt,
  getPrep,
  markPrepDone,
  startPrepTimer,
  stopPrepTimer,
  setPatterns,
  VERDICTS,
  type AttemptIn,
  type DueReview,
  type Prep as PrepData,
  type PrepAttempt,
  type Verdict,
} from '../api'
import { isoDate } from '../calendar/week'
import { inField, isComposing } from '../keys'
import {
  clockText,
  coverageBar,
  hoursBar,
  hoursLine,
  parsePatterns,
  reviewLabel,
  slugFrom,
  verdictCode,
} from '../prep/labels'
import { openUrl } from '../shell'
import { mailTime } from '../time'
import { emit, onUi } from '../ui'
import { useNow } from '../useNow'
import PrepNote from './PrepNote'
import PrepSync from './PrepSync'
import { VRULE } from './rules'
import { SectionHead } from './SectionHead'
import './prep.css'

type Props = {
  /** Prep is the page shown and the palette is closed, so its keys are live. */
  active: boolean
  /** Changes on each show of Waypoint, so the lists reload. */
  shown: number
}

type Result = 'ac' | 'no' | 'hint'
type Review = {
  slug: string
  result: Result
  confidence: number | null
}
type Add = {
  verdict: Verdict
  confidence: number | null
}

const EMPTY_ADD: Add = {
  verdict: 'Accepted',
  confidence: null,
}
const RESULTS: { id: Result; label: string }[] = [
  { id: 'ac', label: 'Accepted' },
  { id: 'no', label: 'Not accepted' },
  { id: 'hint', label: 'Hint' },
]

const PROBLEM_ERROR = 'Use a LeetCode or NeetCode problem URL'

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function say(text: string): void {
  emit({ type: 'status', text })
}

function Confidence({ value, onPick }: { value: number | null; onPick: (n: number | null) => void }) {
  return (
    <span className="prep-conf" role="group" aria-label="Confidence">
      {[1, 2, 3, 4].map((n) => (
        <button
          key={n}
          className={value === n ? 'chip on' : 'chip'}
          onClick={() => onPick(value === n ? null : n)}
          aria-pressed={value === n}
        >
          {n}
        </button>
      ))}
    </span>
  )
}

function DueRow(props: {
  r: DueReview
  today: string
  review: Review | null
  onOpen: () => void
  onReview: () => void
  hasNote: boolean
  onNote: () => void
  onDone: () => void
  onChange: (r: Review) => void
  onSave: () => void
  onCancel: () => void
}) {
  const { r, today, review } = props
  return (
    <>
      <div className="tr prep-due">
        <span className="prep-name">
          {r.title}
          {r.difficulty ? <span className="k"> · {r.difficulty}</span> : null}
          {r.done ? <span className="v prep-tag">[DONE]</span> : null}
        </span>
        <button className="chip" onClick={props.onOpen} aria-label={`Open on LeetCode: ${r.title}`}>
          Open ↗
        </button>
        <button className={review ? 'chip on' : 'chip'} onClick={review ? props.onCancel : props.onReview}>
          Review
        </button>
        <span className="k prep-step">{reviewLabel(r.step, r.due_date, today)}</span>
        {props.hasNote ? (
          <span className="prep-extra">
            <button className="chip" onClick={props.onNote}>
              [NOTE]
            </button>
            {r.done ? null : (
              <button className="chip" onClick={props.onDone}>
                Mark done
              </button>
            )}
          </span>
        ) : null}
      </div>
      {review ? (
        <div className="prep-review">
          <span className="prep-results" role="group" aria-label="Result">
            {RESULTS.map((x) => (
              <button
                key={x.id}
                className={review.result === x.id ? 'chip on' : 'chip'}
                onClick={() => props.onChange({ ...review, result: x.id })}
                aria-pressed={review.result === x.id}
              >
                {x.label}
              </button>
            ))}
          </span>
          <span className="prep-line">
            <span className="k">CONF</span>
            <Confidence value={review.confidence} onPick={(confidence) => props.onChange({ ...review, confidence })} />
            <button className="chip on" onClick={props.onSave} disabled={review.confidence === null}>
              Save
            </button>
          </span>
        </div>
      ) : null}
    </>
  )
}

function LogRow(props: {
  a: PrepAttempt
  now: Date
  edit: string | null
  hasNote: boolean
  onNote: () => void
  onDone: () => void
  onEdit: () => void
  onEditText: (t: string) => void
  onSave: () => void
  onCancel: () => void
}) {
  const { a, now, edit } = props
  const onKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (isComposing(e.nativeEvent)) return
    if (e.key === 'Enter') {
      e.preventDefault()
      props.onSave()
    } else if (e.key === 'Escape') props.onCancel()
  }
  return (
    <div className="tr prep-log">
      <span className="k">{mailTime(a.at_ms, now)}</span>
      <span className="prep-name" title={a.note ?? undefined}>
        {a.title}
        {a.done ? <span className="v prep-tag">[DONE]</span> : null}
        {props.hasNote ? (
          <button className="chip prep-tag" onClick={props.onNote}>
            [NOTE]
          </button>
        ) : null}
        {props.hasNote && !a.done ? (
          <button className="chip prep-tag" onClick={props.onDone}>
            Mark done
          </button>
        ) : null}
      </span>
      <span className="k">{a.difficulty ? a.difficulty[0] : '·'}</span>
      <span className={a.verdict === 'Accepted' ? 'v' : 'k'}>{verdictCode(a.verdict)}</span>
      <span className="k">
        {a.confidence ?? '·'}
        {a.hint ? 'H' : ''}
      </span>
      {edit === null ? (
        <button className="prep-pats k" onClick={props.onEdit} title="Change patterns">
          {a.patterns.length > 0 ? a.patterns.join(', ') : '+ patterns'}
        </button>
      ) : (
        <input
          className="prep-pat-edit"
          value={edit}
          autoFocus
          placeholder="two pointers, greedy"
          aria-label={`Patterns: ${a.title}`}
          onChange={(e) => props.onEditText(e.target.value)}
          onKeyDown={onKey}
          onBlur={props.onCancel}
        />
      )}
    </div>
  )
}

/** START / STOP and the running time, ticking each second only while it runs. */
function PracticeTimer({
  startedMs,
  busy,
  onToggle,
}: {
  startedMs: number | null
  busy: boolean
  onToggle: () => void
}) {
  const [tick, setTick] = useState(() => Date.now())
  useEffect(() => {
    if (startedMs === null) return
    const step = () => setTick(Date.now())
    const first = window.setTimeout(step, 0) // no stale second after START or coming back
    const id = window.setInterval(step, 1000)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(id)
    }
  }, [startedMs])
  const running = startedMs !== null
  return (
    <div className="prep-hours">
      <button className={running ? 'chip on' : 'chip'} onClick={onToggle} disabled={busy}>
        {running ? '[STOP]' : '[START]'}
      </button>
      <span className="k">{running ? clockText(tick - startedMs) : ''}</span>
    </div>
  )
}

/**
 * H1, H2, H4: LeetCode practice. Reviews due today (1, 3, 7, 14, 30 days, then every 60), adding a problem by
 * slug or URL, this week's hours against 12-15 h, the log and pattern coverage, weakest first. Built by code
 * from /api/prep: zero model calls, and nothing reaches LeetCode but a new problem's public details.
 */
export default function Prep({ active, shown }: Props) {
  const now = useNow()
  const today = isoDate(now)
  const [data, setData] = useState<PrepData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const [review, setReview] = useState<Review | null>(null)
  const [problem, setProblem] = usePrepDraft()
  const [add, setAdd] = useState<Add>(EMPTY_ADD)
  const [editing, setEditing] = useState<{ id: number; text: string } | null>(null)
  const [noteSlug, setNoteSlug] = useState<string | null>(null)
  const addRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let live = true
    getPrep()
      .then((d) => {
        if (!live) return
        setData(d)
        setError(null)
      })
      .catch((e: unknown) => live && setError(errorText(e)))
    return () => {
      live = false
    }
  }, [shown, version, today])

  const [timerBusy, setTimerBusy] = useState(false)
  const toggleTimer = () => {
    setTimerBusy(true)
    const run = data?.timer?.running ? stopPrepTimer() : startPrepTimer()
    run
      .catch((e: unknown) => setError(errorText(e)))
      .finally(() => {
        setTimerBusy(false)
        setVersion((v) => v + 1) // also after a 409: the timer changed elsewhere
      })
  }

  const noted = useMemo(() => new Set(data?.notes ?? []), [data])
  const markDone = (slug: string) =>
    markPrepDone(slug)
      .then(() => setVersion((v) => v + 1))
      .catch((e: unknown) => say(errorText(e)))
  const closeNote = useCallback(() => setNoteSlug(null), [])

  const log = useCallback((a: AttemptIn, status: string, after: () => void) => {
    addAttempt(a)
      .then(() => {
        after()
        say(status)
        setVersion((v) => v + 1)
      })
      .catch((e: unknown) => say(errorText(e)))
  }, [])

  const saveReview = useCallback(() => {
    if (review === null || review.confidence === null) return
    const a: AttemptIn = {
      problem: review.slug,
      verdict: review.result === 'no' ? 'Wrong Answer' : 'Accepted',
      hint: review.result === 'hint',
      confidence: review.confidence,
    }
    log(a, 'Review saved', () => setReview(null))
  }, [review, log])

  const slug = slugFrom(problem)
  const addProblem = useCallback(() => {
    if (slug === null) return say(PROBLEM_ERROR)
    const a: AttemptIn = {
      problem: slug,
      verdict: add.verdict,
      confidence: add.confidence,
    }
    log(a, `Logged ${slug}`, () => { setAdd(EMPTY_ADD); setProblem(current => current === problem ? '' : current) })
  }, [slug, add, log, problem, setProblem])

  const known = useMemo(() => (data?.coverage ?? []).map((c) => c.pattern), [data])
  const savePatterns = useCallback(
    (a: PrepAttempt) => {
      if (editing === null) return
      const r = parsePatterns(editing.text, known)
      if (!r.ok) return say(r.error)
      setPatterns(a.slug, r.patterns)
        .then(() => {
          setEditing(null)
          say('Patterns saved')
          setVersion((v) => v + 1)
        })
        .catch((e: unknown) => say(errorText(e)))
    },
    [editing, known],
  )

  // `lc <slug>` in the switcher lands here with the add row filled in.
  useEffect(
    () =>
      onUi((ev) => {
        if (ev.type === 'page' && ev.page === 'prep' && ev.prefill) {
          setAdd(EMPTY_ADD)
          setProblem(ev.prefill)
          setTimeout(() => addRef.current?.focus(), 0)
        }
      }),
    [setProblem],
  )

  // A focuses the add field (not while typing in a field).
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (isComposing(e) || inField(e) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'a' || e.key === 'A') {
        e.preventDefault()
        addRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active])

  const onAddKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (isComposing(e.nativeEvent)) return
    if (e.key === 'Enter') {
      e.preventDefault()
      addProblem()
    } else if (e.key === 'Escape') { setAdd(EMPTY_ADD); setProblem('') }
  }

  const due = data?.due ?? []
  const week = data?.week ?? null
  const line = week ? hoursLine(week.minutes, week.target) : null
  const solved = useMemo(
    () => new Set((data?.recent ?? []).filter((a) => a.verdict === 'Accepted').map((a) => a.slug)).size,
    [data],
  )
  const addPreview = problem.trim() === '' ? '' : slug ? `→ ${slug}` : PROBLEM_ERROR

  return (
    <>
      <div className="pane" style={{ flex: '0 0 390px' }}>
        <SectionHead ix="01" title="Review queue" meta={data ? `${due.length + data.more} due` : undefined} />
        <div className="sb">
          {due.map((r) => (
            <DueRow
              key={r.slug}
              r={r}
              today={today}
              review={review?.slug === r.slug ? review : null}
              onOpen={() => openUrl(r.url)}
              hasNote={noted.has(r.slug)}
              onNote={() => setNoteSlug(r.slug)}
              onDone={() => markDone(r.slug)}
              onReview={() =>
                setReview({
                  slug: r.slug,
                  result: 'ac',
                  confidence: null,
                })
              }
              onChange={setReview}
              onSave={saveReview}
              onCancel={() => setReview(null)}
            />
          ))}
          {data && data.more > 0 ? <div className="k prep-more">+{data.more} more</div> : null}
          {data && due.length === 0 ? <div className="k">Nothing due. Solve something new.</div> : null}
          {error ? <div className="v">{error}</div> : null}
        </div>
        <SectionHead ix="02" title="Add a problem" />
        <label className="todo-add">
          <span className="v">+</span>
          <input
            ref={addRef}
            value={problem}
            placeholder="LeetCode or NeetCode URL"
            onChange={(e) => setProblem(e.target.value)}
            onKeyDown={onAddKey}
            aria-label="LeetCode or NeetCode problem URL"
          />
        </label>
        <div className="prep-add">
          <select
            value={add.verdict}
            onChange={(e) => setAdd({ ...add, verdict: e.target.value as Verdict })}
            aria-label="Verdict"
          >
            {VERDICTS.map((v) => (
              <option key={v} value={v}>
                {verdictCode(v)} · {v}
              </option>
            ))}
          </select>
          <Confidence value={add.confidence} onPick={(confidence) => setAdd({ ...add, confidence })} />
          <button className="chip on" onClick={addProblem} disabled={slug === null}>
            Add
          </button>
        </div>
        <div className="k todo-preview">{addPreview}</div>
        <SectionHead ix="03" title="This week" meta="target 12–15 h" />
        <div className="sb">
          <div className="prep-hours">
            <span className="big">{line ? line.hours : '—'}</span>
            <span className="k">{line ? line.rest : ''}</span>
          </div>
          {data ? (
            <PracticeTimer startedMs={data.timer?.started_ms ?? null} busy={timerBusy} onToggle={toggleTimer} />
          ) : null}
          <div className="prep-bar" aria-label="Hours this week">
            {week ? hoursBar(week.minutes, week.target) : ''}
          </div>
          <div className="k">{week ? `${week.week} · from your practice timer` : ''}</div>
          <PrepSync onSynced={() => setVersion((v) => v + 1)} />
        </div>
        <div className="note" style={{ padding: '8px 12px 10px', marginTop: 'auto' }}>
          Built by code from your practice log · 0 tokens
        </div>
      </div>
      <div className="asc vr" aria-hidden="true">
        {VRULE}
        <span className="end">╩</span>
      </div>
      <div className="pane" style={{ flex: 1 }}>
        {noteSlug !== null ? <PrepNote slug={noteSlug} onClose={closeNote} /> : null}
        {noteSlug !== null ? null : <SectionHead ix="04" title="LeetCode log" meta={data ? `${solved} solved` : undefined} />}
        <div className="sb prep-scroll" hidden={noteSlug !== null}>
          <div className="tr prep-log prep-head k">
            <span>When</span>
            <span>Problem</span>
            <span>Lvl</span>
            <span>Res</span>
            <span>Conf</span>
            <span>Patterns</span>
          </div>
          {(data?.recent ?? []).map((a) => (
            <LogRow
              key={a.id}
              a={a}
              now={now}
              edit={editing?.id === a.id ? editing.text : null}
              hasNote={noted.has(a.slug)}
              onNote={() => setNoteSlug(a.slug)}
              onDone={() => markDone(a.slug)}
              onEdit={() => setEditing({ id: a.id, text: a.patterns.join(', ') })}
              onEditText={(text) => setEditing((cur) => (cur ? { ...cur, text } : cur))}
              onSave={() => savePatterns(a)}
              onCancel={() => setEditing(null)}
            />
          ))}
          {data && data.recent.length === 0 ? (
            <div className="k">No attempts yet. Add one under Add a problem.</div>
          ) : null}
        </div>
      </div>
      <div className="asc vr" aria-hidden="true">
        {VRULE}
        <span className="end">╩</span>
      </div>
      <div className="pane" style={{ flex: '0 0 320px' }}>
        <SectionHead ix="05" title="Pattern coverage" meta="weakest first" />
        <div className="sb prep-scroll">
          {(data?.coverage ?? []).map((c) => (
            <div key={c.pattern} className="tr prep-cov">
              <span className={c.weak ? 'v' : ''}>{c.pattern}</span>
              <span className="prep-covbar">{coverageBar(c.solved)}</span>
              <span className="k">{c.solved}</span>
              <span className="k">{c.avg_confidence === null ? '·' : c.avg_confidence.toFixed(1)}</span>
              <span className="k">{c.last_ms === null ? 'never' : mailTime(c.last_ms, now)}</span>
            </div>
          ))}
          <div className="k prep-legend">Weak: under 3 solved, confidence under 2.5, or 21 days since practice</div>
        </div>
      </div>
    </>
  )
}
