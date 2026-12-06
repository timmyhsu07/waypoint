import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import {
  addApplication,
  addSuggestion,
  advanceApplication,
  getApplications,
  getStoryCheck,
  getSuggestions,
  skipSuggestion,
  startStoryCheck,
  updateApplication,
  type Application,
  type ApplicationIn,
  type StoryCheck,
  type Suggestion,
} from '../api'
import { isoDate } from '../calendar/week'
import {
  checkDeadline,
  counters,
  inFilter,
  nextStage,
  stageLabel,
  storyLine,
  type StageFilter,
} from '../internships/labels'
import { isComposing } from '../keys'
import { openUrl } from '../shell'
import { dueLabel } from '../tasks/labels'
import { emit } from '../ui'
import { useNow } from '../useNow'
import { SectionHead } from './SectionHead'

type Data = Awaited<ReturnType<typeof getApplications>>
type Draft = { company: string; role: string; track: string; deadline: string; link: string }
type Edit = Draft & { id: number; stage: Application['stage']; referral: string; verified: boolean }

const EMPTY: Draft = { company: '', role: '', track: '', deadline: '', link: '' }
const TRACKS = ['quant', 'swe', 'ml', 'other'] as const
const POLL_MS = 2000

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function say(text: string): void {
  emit({ type: 'status', text })
}

/** The fields as the backend takes them: blanks are null. */
function fields(d: Draft): ApplicationIn {
  return {
    company: d.company.trim(),
    role: d.role.trim(),
    track: (d.track || null) as ApplicationIn['track'],
    deadline: d.deadline.trim() || null,
    source_url: d.link.trim() || null,
  }
}

function TrackSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select className="pl-in" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Track">
      <option value="">track</option>
      {TRACKS.map((t) => (
        <option key={t} value={t}>
          {t.toUpperCase()}
        </option>
      ))}
    </select>
  )
}

/**
 * G1: the internship pipeline, shown in the Internships workspace. Stage counters filter the table; a Stage cell
 * moves the application on; ✕ marks it Rejected; the company opens an edit row. Plain code, zero tokens.
 */
export function Pipeline({ ix, shown }: { ix: string; shown: number }) {
  const today = isoDate(useNow())
  const [data, setData] = useState<Data | null>(null)
  const [version, setVersion] = useState(0)
  const [filter, setFilter] = useState<StageFilter | null>(null)
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [edit, setEdit] = useState<Edit | null>(null)
  const [suggested, setSuggested] = useState<Suggestion[]>([])
  const [story, setStory] = useState<StoryCheck | null>(null)
  const [storyTick, setStoryTick] = useState(0)
  const wasRunning = useRef(false)

  useEffect(() => {
    let live = true
    Promise.all([getApplications(), getSuggestions()])
      .then(([d, s]) => {
        if (!live) return
        setData(d)
        setSuggested(s)
      })
      .catch((e: unknown) => live && say(errorText(e)))
    return () => {
      live = false
    }
  }, [shown, version])

  // G7: the story check's counts; polled while one runs, and the lists reload when it ends.
  useEffect(() => {
    let live = true
    getStoryCheck()
      .then((s) => {
        if (!live) return
        if (wasRunning.current && !s.running) setVersion((v) => v + 1)
        wasRunning.current = s.running
        setStory(s)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [shown, storyTick])
  useEffect(() => {
    if (!story?.running) return
    const t = setTimeout(() => setStoryTick((n) => n + 1), POLL_MS)
    return () => clearTimeout(t)
  }, [story])

  const act = useCallback(<T,>(p: Promise<T>, done: string, after?: () => void) => {
    p.then(() => {
      after?.()
      say(done)
      setVersion((v) => v + 1)
      emit({ type: 'tasks' }) // Today's AP section reloads with the to dos
    }).catch((e: unknown) => say(errorText(e)))
  }, [])

  const checkStory = () => {
    startStoryCheck()
      .then(() => {
        wasRunning.current = true
        setStoryTick((n) => n + 1)
      })
      .catch((e: unknown) => say(errorText(e)))
  }
  const add = () => {
    if (!draft.company.trim()) return say('An application needs a company')
    const bad = checkDeadline(draft.deadline)
    if (bad) return say(bad)
    act(addApplication(fields(draft)), 'Application added', () => setDraft(EMPTY))
  }
  const save = () => {
    if (edit === null) return
    const bad = checkDeadline(edit.deadline)
    if (bad) return say(bad)
    const f = { ...fields(edit), stage: edit.stage, referral: edit.referral.trim() || null, verified: edit.verified }
    act(updateApplication(edit.id, f), 'Application saved', () => setEdit(null))
  }
  const keys = (onEnter: () => void, onEsc: () => void) => (e: ReactKeyboardEvent<HTMLElement>) => {
    if (isComposing(e.nativeEvent)) return
    if (e.key === 'Enter') {
      e.preventDefault()
      onEnter()
    } else if (e.key === 'Escape') {
      e.stopPropagation()
      onEsc()
    }
  }

  const apps = (data?.applications ?? []).filter((a) => inFilter(a.stage, filter))
  const total = data?.applications.length ?? 0

  return (
    <>
      <SectionHead ix={ix} title="Pipeline" meta={`Summer 2027 · ${total} tracked`} />
      <div className="sb">
        <div className="pl-story">
          <button className="chip on" onClick={checkStory} disabled={story?.running === true}>
            Check zero2sudo
          </button>
          <span className="k" role="status">
            {story ? storyLine(story) : ''}
          </span>
        </div>
        {suggested.length ? (
          <div className="pl-sugs" aria-label="Suggested from the story">
            <div className="k pl-head">Suggested · {suggested.length}</div>
            {suggested.map((g) => (
              <div key={g.id} className="tr pl-sug">
                <span className="pl-cell pl-co">{g.company}</span>
                <span className="pl-cell">{g.role || '·'}</span>
                <span className="k">{g.track ? g.track.toUpperCase() : '·'}</span>
                <span className="k">{g.deadline ? dueLabel(g.deadline, today) : '·'}</span>
                <button className="chip on" onClick={() => act(addSuggestion(g.id), `${g.company}: added`)}>
                  Add
                </button>
                <button className="chip" onClick={() => act(skipSuggestion(g.id), `${g.company}: skipped`)}>
                  Skip
                </button>
              </div>
            ))}
          </div>
        ) : null}
        <div className="pl-counters" role="group" aria-label="Filter by stage">
          {data
            ? counters(data.counts).map((c) => (
                <button
                  key={c.id}
                  className={filter === c.id ? 'chip on' : 'chip'}
                  aria-pressed={filter === c.id}
                  onClick={() => setFilter(filter === c.id ? null : c.id)}
                >
                  {c.label} {c.n}
                </button>
              ))
            : null}
        </div>
        <div className="pl-scroll">
          <div className="tr pl-row pl-head k">
            <span>Company</span>
            <span>Role</span>
            <span>Track</span>
            <span>Stage</span>
            <span>Deadline</span>
            <span>Referral</span>
            <span />
          </div>
          {apps.map((a) =>
            edit?.id === a.id ? (
              <div key={a.id} className="tr pl-row pl-edit" onKeyDown={keys(save, () => setEdit(null))}>
                <input
                  className="pl-in"
                  autoFocus
                  value={edit.company}
                  onChange={(e) => setEdit({ ...edit, company: e.target.value })}
                  aria-label="Company"
                />
                <input
                  className="pl-in"
                  value={edit.role}
                  onChange={(e) => setEdit({ ...edit, role: e.target.value })}
                  aria-label="Role"
                />
                <TrackSelect value={edit.track} onChange={(track) => setEdit({ ...edit, track })} />
                <select
                  className="pl-in"
                  value={edit.stage}
                  onChange={(e) => setEdit({ ...edit, stage: e.target.value as Application['stage'] })}
                  aria-label="Stage"
                >
                  {(['open', 'applied', 'oa', 'interview', 'offer', 'rejected', 'withdrawn'] as const).map((s) => (
                    <option key={s} value={s}>
                      {stageLabel(s)}
                    </option>
                  ))}
                </select>
                <input
                  className="pl-in"
                  value={edit.deadline}
                  placeholder="yyyy-mm-dd"
                  onChange={(e) => setEdit({ ...edit, deadline: e.target.value })}
                  aria-label="Deadline"
                />
                <input
                  className="pl-in"
                  value={edit.referral}
                  onChange={(e) => setEdit({ ...edit, referral: e.target.value })}
                  aria-label="Referral"
                />
                <span className="pl-edit-end">
                  <label className="k pl-ver">
                    <input
                      type="checkbox"
                      checked={edit.verified}
                      onChange={(e) => setEdit({ ...edit, verified: e.target.checked })}
                    />
                    ✓
                  </label>
                  <input
                    className="pl-in pl-link"
                    value={edit.link}
                    placeholder="link"
                    onChange={(e) => setEdit({ ...edit, link: e.target.value })}
                    aria-label="Link"
                  />
                  <button className="chip on" onClick={save}>
                    Save
                  </button>
                </span>
              </div>
            ) : (
              <div key={a.id} className="tr pl-row">
                <button
                  className="pl-cell pl-co"
                  title="Edit"
                  onClick={() =>
                    setEdit({
                      id: a.id,
                      company: a.company,
                      role: a.role,
                      track: a.track ?? '',
                      stage: a.stage,
                      deadline: a.deadline ?? '',
                      referral: a.referral ?? '',
                      link: a.source_url ?? '',
                      verified: a.verified,
                    })
                  }
                >
                  {a.company}
                  {a.verified ? <span className="v"> ✓</span> : null}
                </button>
                {a.source_url ? (
                  <button className="pl-cell" title="Open the posting" onClick={() => openUrl(a.source_url ?? '')}>
                    {a.role || '·'}
                  </button>
                ) : (
                  <span className="pl-cell">{a.role || '·'}</span>
                )}
                <span className="k">{a.track ? a.track.toUpperCase() : '·'}</span>
                <button
                  className="chip pl-stage"
                  title={
                    nextStage(a.stage) === a.stage ? stageLabel(a.stage) : `Move to ${stageLabel(nextStage(a.stage))}`
                  }
                  onClick={() =>
                    nextStage(a.stage) !== a.stage &&
                    act(advanceApplication(a.id), `${a.company}: ${stageLabel(nextStage(a.stage))}`)
                  }
                >
                  {stageLabel(a.stage)}
                </button>
                <span className={a.stage === 'open' && a.deadline && a.deadline < today ? 'v' : 'k'}>
                  {a.deadline ? dueLabel(a.deadline, today) : '·'}
                </span>
                <span className="k pl-cell">{a.referral ?? '·'}</span>
                {a.stage === 'rejected' || a.stage === 'withdrawn' ? (
                  <span />
                ) : (
                  <button
                    className="k ws-x"
                    aria-label={`Mark rejected: ${a.company}`}
                    onClick={() => act(updateApplication(a.id, { stage: 'rejected' }), `${a.company}: REJECTED`)}
                  >
                    ✕
                  </button>
                )}
              </div>
            ),
          )}
          {data && apps.length === 0 ? (
            <div className="k">{total === 0 ? 'Nothing tracked yet. Add one below.' : 'None at this stage.'}</div>
          ) : null}
        </div>
        <div className="tr pl-row pl-add" onKeyDown={keys(add, () => setDraft(EMPTY))}>
          <input
            className="pl-in"
            value={draft.company}
            placeholder="+ Company"
            onChange={(e) => setDraft({ ...draft, company: e.target.value })}
            aria-label="New application: company"
          />
          <input
            className="pl-in"
            value={draft.role}
            placeholder="Role"
            onChange={(e) => setDraft({ ...draft, role: e.target.value })}
            aria-label="New application: role"
          />
          <TrackSelect value={draft.track} onChange={(track) => setDraft({ ...draft, track })} />
          <input
            className="pl-in"
            value={draft.link}
            placeholder="link"
            onChange={(e) => setDraft({ ...draft, link: e.target.value })}
            aria-label="New application: link"
          />
          <input
            className="pl-in"
            value={draft.deadline}
            placeholder="yyyy-mm-dd"
            onChange={(e) => setDraft({ ...draft, deadline: e.target.value })}
            aria-label="New application: deadline"
          />
          <button className="chip on" onClick={add}>
            Add
          </button>
        </div>
      </div>
    </>
  )
}
