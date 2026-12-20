import { useEffect, useMemo, useState } from 'react'
import {
  getNodes,
  getPractice,
  getTasks,
  getWeek,
  getWorkspaces,
  startPractice,
  stopPractice,
  type CalEvent,
  type NodeRow,
  type Practice,
  type Task,
  type Workspace,
} from '../api'
import { freeTime, weekLoad } from '../panels/sidepanels'
import { emit } from '../ui'
import { SectionHead } from './SectionHead'
import './todaypanels.css'

type Props = {
  /** The first number to use for these heads ("05", or "06" when Event shows). */
  first: number
  now: Date
  /** Changes when Today reloads, so these reload with it. */
  refresh: string
}

const pad = (n: number) => String(n).padStart(2, '0')
const hours = (min: number) => `${(Math.round(min / 6) / 10).toFixed(1).replace(/\.0$/, '')}h`

function elapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  return `${h > 0 ? `${h}:${pad(m)}` : String(m)}:${pad(r)}`
}

const STATE_CLASS: Record<string, string> = { LIVE: 'ws-live', MIXED: 'ws-mixed', ASLEEP: 'ws-dim', EMPTY: 'ws-dim' }

/** SP-T1 to SP-T4: Free time, Week load, Practice and Workspaces, under Next event. */
export function TodayPanels({ first, now, refresh }: Props) {
  const [events, setEvents] = useState<CalEvent[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [practice, setPractice] = useState<Practice | null>(null)
  const [spaces, setSpaces] = useState<Workspace[]>([])
  const [fixed, setFixed] = useState<Set<number>>(new Set())
  const [tick, setTick] = useState(() => Date.now())

  useEffect(() => {
    let live = true
    const d = new Date()
    const start = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    getWeek(start, 7)
      .then((w) => live && setEvents(w.days.flatMap((x) => x.events)))
      .catch(() => {})
    getTasks('open')
      .then((t) => live && setTasks(t))
      .catch(() => {})
    getPractice()
      .then((p) => live && setPractice(p))
      .catch(() => {})
    Promise.all([getWorkspaces(), getNodes()])
      .then(([w, n]: [Workspace[], NodeRow[]]) => {
        if (!live) return
        setSpaces(w)
        setFixed(new Set(n.filter((x) => x.fixed).map((x) => x.id)))
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [refresh])

  const running = practice?.running ?? false
  useEffect(() => {
    if (!running) return
    const first = window.setTimeout(() => setTick(Date.now()), 0)
    const t = window.setInterval(() => setTick(Date.now()), 1000)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(t)
    }
  }, [running])

  const free = useMemo(() => freeTime(now, events, tasks), [now, events, tasks])
  const load = useMemo(() => weekLoad(now, events, tasks), [now, events, tasks])
  const ordered = useMemo(
    () => [...spaces.filter((s) => fixed.has(s.id)), ...spaces.filter((s) => !fixed.has(s.id))],
    [spaces, fixed],
  )

  const toggle = () => {
    ;(running ? stopPractice() : startPractice())
      .then(() => getPractice())
      .then(setPractice)
      .catch(() => getPractice().then(setPractice).catch(() => {}))
  }

  const wk = practice?.week
  return (
    <>
      <SectionHead ix={pad(first)} title="Free time" />
      <div className="sb">
        <div>{free.text}</div>
      </div>
      <SectionHead ix={pad(first + 1)} title="Week load" />
      <div className="sb tp-load">
        {load.map((r) => (
          <div key={r.date} className="tp-row">
            <span>{r.label}</span>
            <span>{r.bar}</span>
            <span className={r.hot ? 'tp-hot' : 'k'}>{r.text}</span>
          </div>
        ))}
      </div>
      <SectionHead ix={pad(first + 2)} title="Practice" />
      <div className="sb">
        <div className="prep-hours">
          <button className={running ? 'chip on' : 'chip'} onClick={toggle}>
            {running ? '[STOP]' : '[START]'}
          </button>
          <span className="k">{running && practice?.started_ms != null ? elapsed(tick - practice.started_ms) : ''}</span>
        </div>
        {wk ? <div className="k">{`${hours(wk.minutes)} / ${Math.round(wk.target[0] / 60)}h`}</div> : null}
      </div>
      <SectionHead ix={pad(first + 3)} title="Workspaces" meta={String(ordered.length)} />
      <div className="sb">
        {ordered.map((s) => (
          <button key={s.id} className="tp-ws" onClick={() => emit({ type: 'page', page: 'workspaces', box: s.id })}>
            <span className={STATE_CLASS[s.state]}>■</span>
            <span className="tp-name">{s.name}</span>
            <span className="k">{s.state}</span>
            <span className="k">{s.todos}</span>
          </button>
        ))}
      </div>
    </>
  )
}
