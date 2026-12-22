// Requirement-complete controls that deepen the round-two topographic screens without changing shared demo data.

import { useBoxLine } from '../../../styles/drafts'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { hourLabel12, type SampleEvent } from '../../sample'
import { eventKey } from '../../demo'
import { nowOf } from './now'
import type { Demo } from '../../useDemo'
import { useAKey } from './keys'
import { Sec, TodoRow } from './parts'

export function CanvasTools({ d, name }: { d: Demo; name: string }) {
  const [zoom, setZoom] = useState(100)
  const { doAct, live } = d
  const change = (next: number) => {
    const value = Math.max(25, Math.min(200, next))
    setZoom(value)
    doAct('Set', `${name} zoom to ${value}%`)
  }
  useEffect(() => {
    if (live) return
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return
      if (e.key === '+' || e.key === '=') { e.preventDefault(); setZoom((z) => Math.min(200, z + 25)) }
      else if (e.key === '-') { e.preventDefault(); setZoom((z) => Math.max(25, z - 25)) }
      else if (e.key === '0') { e.preventDefault(); setZoom(100) }
    }
    const onWheel = (e: WheelEvent) => { if (e.ctrlKey) setZoom((z) => Math.max(25, Math.min(200, z + (e.deltaY < 0 ? 25 : -25)))) }
    window.addEventListener('keydown', onKey)
    window.addEventListener('wheel', onWheel, { passive: true })
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('wheel', onWheel) }
  }, [doAct, live])
  if (live) return null
  return (
    <div className="tp-canvas-tools" aria-label={`${name} canvas controls`}>
      <button type="button" onClick={() => change(zoom - 25)} aria-label={`Zoom out ${name}`}>−</button>
      <output className="tp-mono">{zoom}%</output>
      <button type="button" onClick={() => change(zoom + 25)} aria-label={`Zoom in ${name}`}>+</button>
      <button type="button" onClick={() => change(100)}>Fit</button>
    </div>
  )
}

export function TodayRequirements({ d }: { d: Demo }) {
  const EVENTS = d.state.data.events
  const NOW = nowOf(d.state.data)
  const [pickedRaw, setPicked] = useState<SampleEvent | undefined>(EVENTS.find((e) => e.start > NOW.hour) ?? EVENTS[0])
  const picked = pickedRaw ?? d.view.pickedEvent ?? EVENTS.find((e) => e.start > NOW.hour) ?? EVENTS[0]
  const p = d.view.practice
  const done = d.view.todos.filter((t) => t.done)
  const late = d.view.todos.filter((t) => !t.done && t.when.startsWith('Stale'))
  const review = d.view.reviews.find((r) => !r.reviewed) ?? d.view.reviews[0]
  return (
    <div className="tp-require-grid tp-today-requirements">
      <Sec title="Day progress" aside={`${d.view.doneCount.done}/${d.view.doneCount.total} to dos`} id="tp-day-progress-h">
        <div className="tp-meter" role="progressbar" aria-valuenow={d.view.doneCount.done} aria-valuemax={d.view.doneCount.total}>
          <span style={{ width: `${(d.view.doneCount.total ? (d.view.doneCount.done / d.view.doneCount.total) * 100 : 0)}%` }} />
        </div>
        <p className="tp-ink2">{d.view.freeTime.text} ~ when a length is guessed.</p>
        {late.map((t) => <p className="tp-warning" key={t.id}>{t.text} · {t.when}</p>)}
      </Sec>
      <Sec title="Review" aside={review?.due} id="tp-today-review-h">
        {review ? <p><strong>{review.problem}</strong> · {review.pattern}</p> : <p className="tp-ink2">Nothing due.</p>}
        <div className="tp-actions">
          {!d.live && review && <button type="button" className="tp-btn tp-btn-sm" onClick={() => d.doAct('Opened', `${review.problem} on LeetCode`)}>Open ↗</button>}
          <button type="button" className="tp-btn tp-btn-quiet tp-btn-sm" onClick={() => d.go('prep')}>Prep</button>
        </div>
      </Sec>
      <Sec title="Schedule" aside={d.live ? undefined : 'All day · Finals week'} id="tp-today-schedule-h">
        <div className="tp-hour-grid">
          {EVENTS.map((e) => {
            const key = `${e.day}:${e.start}:${e.title}`
            const doneEvent = !!d.state.eventDone[key]
            return (
              <button key={key} type="button" className={`${e.end <= NOW.hour ? 'is-past' : ''}${doneEvent ? ' is-done' : ''}`} onClick={() => { setPicked(e); d.pickEvent(key) }}>
                <span className="tp-mono">{hourLabel12(e.start)}</span><span>{e.title}</span>
              </button>
            )
          })}
        </div>
      </Sec>
      <Sec title="Event details" aside="Picked on the trail" id="tp-today-event-h">
        {picked ? <><p><strong>{picked.title}</strong></p>
        <p className="tp-ink2">{hourLabel12(picked.start)}–{hourLabel12(picked.end)} · {d.view.workspaceList.find((w) => w.id === picked.ws)?.name ?? picked.ws} calendar</p></> : <p className="tp-ink2">No events today.</p>}
      </Sec>
      <Sec title="Done today" aside={`${done.length}`} id="tp-done-today-h">
        {done.length ? <ul className="tp-todos">{done.map((t) => <TodoRow key={t.id} t={t} d={d} />)}</ul> : <p className="tp-ink2">Nothing finished yet.</p>}
      </Sec>
      <Sec title="Week load" aside="12 cells never fill" id="tp-week-load-h">
        <ul className="tp-load-list">{d.view.weekLoad.map((x) => <li key={x.label} className={x.hot ? 'tp-warning' : undefined}><span>{x.label}</span><span className="tp-mono">[{x.bar.padEnd(12, '.')}] {x.text}</span></li>)}</ul>
      </Sec>
      <Sec title="Practice" aside={`${p.hours} / 12 h`} id="tp-today-practice-h">
        <p className="tp-big tp-mono">{p.elapsed}</p>
        <button type="button" className="tp-btn tp-btn-sm" onClick={p.running ? d.practiceStop : d.practiceStart}>{p.running ? 'Stop' : 'Start'}</button>
      </Sec>
      <Sec title="Workspaces at a glance" id="tp-ws-glance-h">
        <ul className="tp-glance">{d.view.workspaceList.map((w, i) => <li key={w.id}><button type="button" onClick={() => i < d.view.workspaces.length ? d.openWorkspace(i) : d.doAct('Opened', w.name)}><span className={`tp-state-dot is-${w.word.toLowerCase()}`} />{w.name}<b>{w.word}</b><span>{d.view.workspaces[i]?.todos.filter((t) => !t.done).length ?? 0}</span></button></li>)}</ul>
      </Sec>
    </div>
  )
}

export function WorkspaceRequirements({ d }: { d: Demo }) {
  const [newName, setNewName] = useState('')
  const selected = d.view.workspace.id
  const [rename, setRename] = useState('')
  const [todo, setTodo] = useBoxLine(d, 'task', d.view.workspace.id)
  const todoRef = useRef<HTMLInputElement>(null)
  useAKey(todoRef, d)
  const selectedWs = d.view.workspaceList.find((w) => w.id === selected) ?? d.view.workspaceList[0]
  const submitNew = (e: FormEvent) => { e.preventDefault(); if (!newName.trim()) return; d.addWorkspace(newName); setNewName('') }
  return (
    <Sec title="Workspace board" aside={<CanvasTools d={d} name="Workspace" />} className="tp-workspace-board" id="tp-ws-board-h">
      <form className="tp-add" onSubmit={submitNew}>
        <input value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setNewName('') }} placeholder="New workspace name" aria-label="New workspace name" />
        <button type="submit" className="tp-btn">+ New workspace</button>
      </form>
      <div className="tp-board" onPointerUp={d.live ? undefined : () => d.doAct('Saved', 'workspace board positions')}>
        {d.view.workspaceList.map((w, i) => {
          const full = d.view.workspaces[i]
          return <button key={w.id} type="button" draggable={!d.live} className={selected === w.id ? 'is-selected' : undefined} onClick={() => d.selectWorkspace(i)} onDragEnd={() => d.doAct('Moved', `${w.name} card`)}>
            <strong>{w.name}</strong><span>{w.word}</span><span>{full?.windows.length ?? 0} windows · {full?.todos.filter((t) => !t.done).length ?? 0} to dos · {w.tabs.length} tabs</span>
          </button>
        })}
      </div>
      {selectedWs && <div className="tp-board-detail">
        <p><strong>{selectedWs.name}</strong>{d.live ? ` · ${selectedWs.word}` : ` · Last opened Today, 4:58 PM · Last closed Sun, 10:14 PM · Chrome window ${selectedWs.word === 'ASLEEP' ? 'closed' : 'open'}`}</p>
        <p className="tp-ink2">Left off{d.live ? '' : ' Today, 4:12 PM'}: {selectedWs.leftOff || 'No note'}</p>
        <form className="tp-add" onSubmit={(e) => { e.preventDefault(); d.addTodo(`${todo} #${selectedWs.name.toLowerCase()}`); setTodo('') }}>
          <input ref={todoRef} value={todo} onChange={(e) => setTodo(e.target.value)} placeholder="Add a to do" aria-label={`Add a to do to ${selectedWs.name}`} />
          <button className="tp-btn tp-btn-quiet" type="submit">Add to do</button>
        </form>
        <div className="tp-actions">
          <input value={rename} onChange={(e) => setRename(e.target.value)} placeholder="Rename workspace" aria-label="Rename workspace" disabled={selectedWs.fixed} />
          <button type="button" className="tp-btn tp-btn-quiet" disabled={selectedWs.fixed || !rename.trim()} onClick={() => { d.renameWorkspace(selectedWs.id, rename); setRename('') }}>Rename</button>
          <button type="button" className="tp-btn tp-btn-quiet" disabled={selectedWs.fixed} onClick={() => d.deleteWorkspace(selectedWs.id)}>Delete… confirm</button>
          {!d.live && <button type="button" className="tp-btn tp-btn-quiet" onClick={() => d.doAct('Created', `note in ${selectedWs.name}`)}>+ New note</button>}
        </div>
        {selectedWs.fixed && <p className="tp-ink2">Fixed workspaces cannot be renamed or deleted.</p>}
      </div>}
    </Sec>
  )
}

const monthDays = Array.from({ length: 31 }, (_, i) => i + 1)

export function CalendarRequirements({ d }: { d: Demo }) {
  const { events: EVENTS, practiceSeed: PRACTICE_SEED, weekDays: WEEK_DAYS } = d.state.data
  const first = EVENTS.find((e) => e.end > nowOf(d.state.data).hour) ?? EVENTS[0]
  const picked = d.view.pickedEvent ?? (first ? { ...first, key: eventKey(first), done: !!d.state.eventDone[eventKey(first)] } : null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (d.live) return
      const el = document.activeElement
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return
      if (e.key.toLowerCase() === 'w') d.setCalView('week')
      else if (e.key.toLowerCase() === 'm') d.setCalView('month')
      else if (e.key === 'ArrowLeft') d.prevWeek()
      else if (e.key === 'ArrowRight') d.nextWeek()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [d])
  return (
    <div className="tp-require-grid tp-calendar-requirements">
      {!d.live && <Sec title="View" aside="Read only" id="tp-cal-view-h">
        <div className="tp-seg"><button type="button" aria-pressed={d.state.calView === 'week'} onClick={() => d.setCalView('week')}>Week</button><button type="button" aria-pressed={d.state.calView === 'month'} onClick={() => d.setCalView('month')}>Month</button></div>
        <button type="button" className="tp-btn tp-btn-quiet tp-gap-sm" onClick={() => d.doAct('Opened', 'Google Calendar in Chrome')}>Google Calendar ↗</button>
      </Sec>}
      {!d.live && (<Sec title="Month" aside="Dates open their week" id="tp-month-grid-h">
        <div className="tp-month-grid">{monthDays.map((day) => <button key={day} type="button" className={day === 14 ? 'is-today' : undefined} onClick={() => { d.setCalView('week'); d.doAct('Opened', `week of December ${day}`) }}><b>{day}</b>{[14, 15, 18, 20].includes(day) && <span>{day === 14 ? 'Lab sync' : day === 15 ? 'Algorithms final' : 'Event'}</span>}{day === 18 && <small>+2 more</small>}</button>)}</div>
      </Sec>)}
      <Sec title="Next and picked day" id="tp-cal-next-h">
        {(first) && <p><strong>{hourLabel12((first).start)} · {(first).title}</strong></p>}
        <ul className="tp-list">{EVENTS.map((e) => <li key={eventKey(e)}><button className="tp-link" type="button" onClick={() => d.pickEvent(eventKey(e))}>{hourLabel12(e.start)} {e.title}</button></li>)}</ul>
      </Sec>
      <Sec title="Event details" id="tp-cal-event-h">
        {picked ? <><p><strong>{picked.title}</strong> · {hourLabel12(picked.start)}–{hourLabel12(picked.end)}</p>
        <button type="button" className="tp-btn tp-btn-sm" onClick={() => d.toggleEventDone(picked.key)}>{picked.done ? '[NOT DONE]' : '[DONE]'}</button></> : <p className="tp-ink2">No event picked.</p>}
      </Sec>
      <Sec title="Mini month" aside={d.view.miniMonth.label} id="tp-mini-month-h">
        <div className="tp-actions"><button type="button" onClick={() => d.moveMiniMonth(-1)}>←</button><button type="button" onClick={() => d.moveMiniMonth(1)}>→</button></div>
        <div className="tp-mini-head">{'MTWTFSS'.split('').map((x, i) => <span key={i}>{x}</span>)}</div>
        <div className="tp-mini-grid">{Array.from({ length: d.view.miniMonth.lead }, (_, i) => <i key={`lead${i}`} />)}{d.view.miniMonth.cells.map((x) => d.live ? <span key={x.day} className={x.today ? 'is-today' : undefined}>{x.day}</span> : <button key={x.day} type="button" className={x.today ? 'is-today' : undefined} onClick={() => d.doAct('Moved', `week to day ${x.day}`)}>{x.day}{x.dot && (x.day === 15 ? '▪' : '·')}</button>)}</div>
      </Sec>
      <Sec title="Practice lane" aside={`${d.view.practice.hours} / 12 h`} id="tp-cal-practice-h">
        <div className="tp-practice-lane">{PRACTICE_SEED.map((s, i) => <span key={i} style={{ left: `${(s.start / 24) * 100}%`, width: `${Math.max(5, (s.minutes / 60 / 24) * 100)}%` }}>{s.minutes}m</span>)}</div>
        <ul className="tp-list">{d.view.practice.sessions.map((s, i) => <li key={i}>{WEEK_DAYS[s.day] ?? ''} · {hourLabel12(s.start)} · {s.minutes} min</li>)}</ul>
      </Sec>
    </div>
  )
}

export function PrepRequirements({ d }: { d: Demo }) {
  const [selectedReview, setOpenReview] = useState('')
  const openReview = d.view.reviews.find((r) => r.problem === selectedReview)?.problem ?? d.view.reviews[0]?.problem ?? ''
  const [verdict, setVerdict] = useState<'Accepted' | 'Wrong answer'>('Accepted')
  const [confidence, setConfidence] = useState(3)
  const [note, setNote] = useState<string | null>(null)
  const [writeConfirm, setWriteConfirm] = useState(false)
  return (
    <div className="tp-require-grid tp-prep-requirements">
      <Sec title="Review queue" id="tp-review-queue-h">
        <ul className="tp-list">{d.view.reviews.map((r, i) => <li className="tp-line" key={r.problem}><span><strong>{r.problem}</strong><span className="tp-block tp-ink2">{!d.live && (i % 2 ? 'Medium · ' : 'Hard · ')}{r.pattern}</span></span><span className="tp-actions">{!d.live && <button type="button" className="tp-link" onClick={() => d.doAct('Opened', `${r.problem} on LeetCode`)}>Open ↗</button>}<button type="button" className="tp-link" onClick={() => { setOpenReview(r.problem); document.getElementById('tp-review-form-h')?.scrollIntoView?.() }}>Review</button>{!d.live && <><button type="button" className="tp-link" onClick={() => setNote(r.problem)}>[NOTE]</button><button type="button" className="tp-link" onClick={() => d.review(r.problem)}>Mark done</button></>}</span></li>)}</ul>
      </Sec>
      <Sec title={`Review · ${openReview}`} id="tp-review-form-h">
        <div className="tp-seg"><button type="button" aria-pressed={verdict === 'Accepted'} onClick={() => setVerdict('Accepted')}>Accepted</button><button type="button" aria-pressed={verdict === 'Wrong answer'} onClick={() => setVerdict('Wrong answer')}>Not accepted</button>{!d.live && <button type="button" onClick={() => d.doAct('Used', 'a hint')}>Hint</button>}</div>
        <div className="tp-actions tp-gap-sm">{[1,2,3,4].map((n) => <button key={n} type="button" aria-pressed={confidence === n} onClick={() => setConfidence(n)}>{n}</button>)}<button type="button" className="tp-btn tp-btn-sm" disabled={!openReview} onClick={() => d.reviewResult(openReview, verdict, confidence)}>Save</button></div>
      </Sec>
      {!d.live && <Sec title="Add preview" aside={d.state.prepUrl ? 'Review due tomorrow' : 'Paste a problem link'} id="tp-prep-preview-h">
        <p>{d.state.prepUrl || 'leetcode.com/problems/two-sum'} · {verdict} · confidence {confidence}</p>
      </Sec>}
      <Sec title="Obsidian write back" id="tp-writeback-h">
        {!writeConfirm ? <button type="button" className="tp-btn tp-btn-quiet" onClick={() => setWriteConfirm(true)}>Write done to Obsidian {d.state.writeBack ? 'ON' : 'OFF'}</button> : <div className="tp-actions"><span>Confirm write-back?</span><button type="button" className="tp-btn tp-btn-sm" onClick={() => { d.setWriteBack(!d.state.writeBack); setWriteConfirm(false) }}>Confirm</button><button type="button" onClick={() => setWriteConfirm(false)}>Cancel</button></div>}
      </Sec>
      {!d.live && <Sec title="Attempt details" id="tp-attempt-details-h">
        <ul className="tp-list">{d.view.attempts.map((a, i) => <li className="tp-line" key={`${a.problem}${i}`}><span>{a.day} · {a.problem}<span className="tp-block tp-ink2">{i % 2 ? 'Medium' : 'Hard'} · {a.result} · confidence {Math.max(1, 4-i)} · {d.state.patternEdit[a.problem] ?? 'Intervals'}</span></span><span className="tp-actions"><button type="button" className="tp-link" onClick={() => setNote(a.problem)}>[NOTE]</button><button type="button" className="tp-link" onClick={() => d.review(a.problem)}>Mark done</button><button type="button" className="tp-link" onClick={() => d.editPatterns(a.problem, 'Two pointers')}>Change patterns</button></span></li>)}</ul>
      </Sec>}
      <Sec title="Coverage details" aside="Weakest first" id="tp-coverage-details-h">
        <ul className="tp-load-list">{[...d.state.data.patterns].sort((a,b) => (a.total ? a.solved/a.total : 0)-(b.total ? b.solved/b.total : 0)).slice(0,8).map((p,i) => <li key={p.name}><span>{p.name}</span><span>{p.solved}/{p.total}{!d.live && ` · confidence ${Math.max(1, 4-Math.floor(i/3))} · ${i+1}d ago`}</span></li>)}</ul>
      </Sec>
      {note && <section className="tp-note-overlay" aria-label={`${note} note`}><header><strong>{note} · read only</strong><button type="button" onClick={() => setNote(null)}>[CLOSE]</button></header><p>State the invariant, draw one example, then code the smallest transition.</p></section>}
    </div>
  )
}

const NOTE_TABS = ['links', 'outline', 'both', 'recent', 'history', 'stats'] as const

export function NotesRequirements({ d }: { d: Demo }) {
  const [todo, setTodo] = useState('')
  const ref = useRef<HTMLInputElement>(null)
  useAKey(ref, d)
  const [pageName, setPageName] = useState('')
  const [autoDate, setAutoDate] = useState(true)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [external, setExternal] = useState(true)
  const panels = d.view.notePanels
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key)
      if (!e.metaKey && !e.ctrlKey && n >= 1 && n <= 6 && !(document.activeElement instanceof HTMLInputElement) && !(document.activeElement instanceof HTMLTextAreaElement)) d.setNotesTab(NOTE_TABS[n-1])
      if (!d.live && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); d.doAct('Saved', d.view.note.title) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [d])
  const body: Record<(typeof NOTE_TABS)[number], ReactNode> = {
    links: d.live ? <ul>{panels.links.map((l) => <li key={l.label}>{l.label} · {l.site}</li>)}</ul> : <><ul className="tp-list">{panels.links.map((l) => <li className="tp-line" key={l.label}><button type="button" className="tp-link" onClick={() => d.doAct('Opened', l.label)}>{l.label}</button><span className="tp-actions"><button type="button" onClick={() => d.doAct('Edited', l.label)}>Edit</button><button type="button" onClick={() => d.doAct('Deleted', l.label)}>Delete</button></span></li>)}</ul><button type="button" className="tp-btn tp-btn-sm" onClick={() => d.doAct('Added', 'link with title and address')}>+ Link</button></>,
    outline: d.live ? <ul>{panels.outline.map((h,i) => <li key={i}>{h}</li>)}</ul> : <ul className="tp-list">{panels.outline.map((h,i) => <li key={h}><button type="button" className="tp-link" style={{ paddingLeft: i ? 16 : 0 }} onClick={() => d.doAct('Jumped', `to ${h}`)}>{h}</button></li>)}</ul>,
    both: d.live ? <><h3>Links here</h3>{panels.backlinks.join(', ')}<h3>Links out</h3>{panels.linksOut.map((x) => x.name).join(', ')}</> : <><h3>Links here</h3>{panels.backlinks.map((x) => <button type="button" className="tp-link tp-block" key={x}>{x}</button>)}<h3>Links out</h3>{panels.linksOut.map((x) => <button type="button" className="tp-link tp-block" key={x.name} onClick={() => x.missing && d.doAct('Created', x.name)}>{x.name}{x.missing ? ' · + create' : ''}</button>)}</>,
    recent: <ul className="tp-list">{panels.recent.slice(0,8).map((x) => <li key={x.id}><button type="button" className="tp-link" onClick={() => d.selectNote(x.id)}>{x.title} · {x.edited} ago</button></li>)}</ul>,
    history: <><p>Last commit {panels.history[0]?.time} · {panels.history.length} commits</p><ul className="tp-list">{panels.history.slice(0,5).map((x,i) => <li key={i}>{x.time} · {x.note}</li>)}</ul></>,
    stats: <dl className="tp-kv"><div><dt>Words</dt><dd>{panels.stats.words}</dd></div><div><dt>Open checklist</dt><dd>{panels.stats.open}</dd></div><div><dt>Done checklist</dt><dd>{panels.stats.done}</dd></div><div><dt>Last saved</dt><dd>{d.view.note.edited}</dd></div></dl>,
  }
  return (
    <div className="tp-require-grid tp-notes-requirements">
      <Sec title="This week" aside={`${d.view.doneCount.done}/${d.view.doneCount.total} done`} id="tp-note-week-h">
        <form className="tp-add" onSubmit={(e) => { e.preventDefault(); d.addTodo(todo); setTodo('') }}><input ref={ref} value={todo} onChange={(e) => setTodo(e.target.value)} placeholder="Add; no day means Sunday" /><button className="tp-btn tp-btn-sm">Add</button></form>
        <div className="tp-meter"><span style={{ width: `${d.view.doneCount.total ? (d.view.doneCount.done/d.view.doneCount.total)*100 : 0}%` }} /></div>
        <ul className="tp-todos">{d.view.todos.filter((t) => ['Today','Tue','Wed','Thu','Fri','Sat','Sun'].includes(t.when)).map((t) => <TodoRow key={t.id} t={t} d={d} />)}</ul>
      </Sec>
      {!d.live && <Sec title="Page actions" aside={`Last commit ${d.state.data.noteCommits[0]?.time ?? 'none'}`} id="tp-note-actions-h">
        <form className="tp-add" onSubmit={(e) => { e.preventDefault(); d.doAct('Created', `${autoDate ? `${new Date(d.state.data.now).toISOString().slice(0, 10)} ` : ''}${pageName}`); setPageName('') }}><input value={pageName} onChange={(e) => setPageName(e.target.value)} placeholder="New page title" /><label><input type="checkbox" checked={autoDate} onChange={(e) => setAutoDate(e.target.checked)} /> Auto-date</label><button className="tp-btn tp-btn-sm">+ New page</button><button type="button" onClick={() => d.doAct('Added', 'Academic week')}>+ Add week</button></form>
        <button type="button" className="tp-btn tp-btn-quiet tp-gap-sm" onClick={() => deleteConfirm ? d.doAct('Deleted', d.view.note.title) : setDeleteConfirm(true)}>{deleteConfirm ? 'Confirm delete' : 'Delete page'}</button>
      </Sec>}
      {!d.live && external && <Sec title="Changed outside Waypoint" id="tp-note-conflict-h"><div className="tp-actions"><button type="button" className="tp-btn tp-btn-sm" onClick={() => { setExternal(false); d.doAct('Reloaded', d.view.note.title) }}>Reload</button><button type="button" className="tp-btn tp-btn-quiet tp-btn-sm" onClick={() => { setExternal(false); d.doAct('Kept', 'my note') }}>Keep mine</button></div></Sec>}
      <Sec title="Note compass" aside="Keys 1–6" className="tp-note-compass" id="tp-note-compass-h">
        <div className="tp-note-tabs" role="tablist">{NOTE_TABS.map((tab,i) => <button key={tab} type="button" role="tab" aria-selected={d.state.notesTab === tab} onClick={() => d.setNotesTab(tab)}>{i+1} {tab === 'both' ? 'Both ways' : tab}</button>)}</div>
        <div className="tp-note-tab-body">{body[d.state.notesTab]}</div>
      </Sec>
    </div>
  )
}

/** The key is read from the field only when Save is pressed, passed to saveKey and cleared: never kept in state. */
function KeyForm({ d }: { d: Demo }) {
  const ref = useRef<HTMLInputElement>(null)
  const clear = () => { if (ref.current) ref.current.value = '' }
  const save = (e: FormEvent) => {
    e.preventDefault()
    const text = ref.current?.value ?? ''
    if (d.live && !text.trim()) return
    d.saveKey(d.live ? text : true)
    clear()
  }
  return (
    <form className="tp-add" onSubmit={save}>
      <input ref={ref} type="password" placeholder="Paste API key" aria-label="Anthropic API key" autoComplete="off" />
      <button className="tp-btn tp-btn-sm">Save</button>
      <button type="button" onClick={() => { clear(); d.removeKey() }}>Remove</button>
    </form>
  )
}

export function ModelsRequirements({ d }: { d: Demo }) {
  const [open, setOpen] = useState<string | null>(null)
  const { accounts: ACCOUNTS, runs: RUNS } = d.state.data
  return (
    <div className="tp-require-grid tp-model-requirements">
      <Sec title="Account details" id="tp-model-account-h">
        <ul className="tp-list">{ACCOUNTS.map((a,i) => <li key={a.name}><button type="button" className="tp-row-btn" onClick={() => setOpen(open === a.name ? null : a.name)}><span>{a.name} · {a.connected ? 'Connected' : 'Offline'}</span>{!d.live && <span>{12-i} calls · {(2.4-i*.2).toFixed(1)}K tokens · ${i === 1 ? '0.18' : '0.00'}</span>}</button>{open === a.name && <p className="tp-ink2">{a.via} · {a.note} <button type="button" onClick={() => d.testAccount(a.name)}>Test</button></p>}</li>)}</ul>
      </Sec>
      <Sec title="Anthropic API key" aside={d.state.keySaved ? 'Saved in Keychain' : 'Not saved'} id="tp-api-key-h">
        <KeyForm d={d} />
      </Sec>
      <Sec title="Model order" id="tp-model-order-h">
        {d.view.jobs.filter((_, index) => d.live || index !== 1).map((j) => <details key={j.job} open><summary>{j.job}</summary><ol className="tp-model-order">{j.models.map((m,i) => <li key={m}>{i === 0 ? <button type="button" onClick={() => d.cycleModel(j.job)}>{m}</button> : <span>{m}</span>}<button type="button" disabled={i === 0} onClick={() => d.jobUp(j.job,i)}>Up</button><button type="button" onClick={() => d.jobRemove(j.job,i)}>Remove</button></li>)}</ol><div className="tp-actions"><button type="button" onClick={() => d.jobBackup(j.job)}>+ Backup</button><button type="button" onClick={() => d.jobReset(j.job)}>Reset</button></div></details>)}
      </Sec>
      <Sec title="Spend and failures" aside={d.live ? undefined : '$0.18 API spend today'} id="tp-model-runs-h">
        <p className={d.state.capK <= d.state.data.tokensTodayK ? 'tp-warning' : 'tp-ink2'}>{d.state.capK <= d.state.data.tokensTodayK ? 'Over daily token cap' : 'Under daily token cap'}</p>
        <ul className="tp-list">{RUNS.filter((_, index) => d.live || index !== 2).map((r,i) => <li className={!d.live && i === 2 ? 'tp-warning' : undefined} key={i}>{r.time} · {r.job} · {r.via}{d.live ? '' : ` · ${i === 2 ? 'Failed' : 'OK'}`}</li>)}</ul>
      </Sec>
    </div>
  )
}
