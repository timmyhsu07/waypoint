// The Map: the day over the city, every workspace a district with its box, the selected one listed beside it, and
// the five panels as readings that open.

import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { setTips, usePrefs } from '../../../prefs'
import { HOME, track, type View } from '../../kit/drag'
import type { Hub, Win } from '../../kit/hub'
import { STATUS_WORD, count } from '../../kit/rules'
import { about, aboutOpen, guessTitle, memWords } from '../../kit/memory'
import { Moves } from '../../kit/motion'
import { whenWords } from '../../kit/todo'
import { useSmall } from '../../kit/useSmall'
import type { Demo } from '../../useDemo'
import { Board } from './Board'
import { DayRuler } from './DayRuler'
import { clock12, duration, frac, liveGb, nextEvent, rising } from './levels'
import { MapPanels } from './MapPanels'
import { waiting } from './live'
import { Bar, Clock, Icon, IconBtn } from './parts'
import { PLOT_COUNT } from './city'
import { readPlaces, type Custom } from './settings'
import { Sprawl } from './Sprawl'
import Terrain, { VIEW, camera, useTurn } from './Terrain'
import { NEAR, nearView } from './plates'

type Held = { key: string; title: string; x: number; y: number }
const dropAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('.pt-mark[data-ws], .pt-folder[data-ws], .pt-plot[data-ws]')?.dataset.ws ?? null

function Row({ hub, w, hot, onHot, onHold }: { hub: Hub; w: Win; hot: boolean; onHot: (key: string | null) => void; onHold: (h: Held | null) => void }) {
  const dragged = useRef(false)
  const live = w.status === 'open'
  return (
    <li className="pt-win" data-live={live || undefined} data-shut={w.status === 'closed' || undefined} data-hot={hot || undefined} onPointerEnter={() => onHot(w.key)} onPointerLeave={() => onHot(null)}>
      <button type="button" className="pt-win-icon" aria-pressed={live} aria-label={`${live ? 'Hide' : w.status === 'closed' ? 'Reopen' : 'Show'} ${w.title}`} title={live ? 'Hide' : w.status === 'closed' ? 'Reopen' : 'Show'} onClick={() => hub.flip(w)}>
        <Icon name={w.status} />
      </button>
      <button
        type="button"
        className="pt-win-box"
        title={`${w.title}, ${w.app}, ${memWords(w)}`}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          const x0 = e.clientX
          const y0 = e.clientY
          dragged.current = false
          track(
            (m) => {
              if (!dragged.current && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return
              dragged.current = true
              onHold({ key: w.key, title: w.title, x: m.clientX, y: m.clientY })
            },
            (m) => {
              if (!dragged.current) return
              onHold(null)
              const to = dropAt(m.clientX, m.clientY)
              if (to && to !== 'today') hub.fileWindow(w.key, to)
            },
          )
        }}
        onClick={() => !dragged.current && hub.openWindow(w)}
      >
        <span className="pt-win-name">{w.title}</span>
        <span className="pt-win-app">{w.app}</span>
        <i aria-hidden />
        <span className="pt-win-gb">{live ? `${about([w])}${w.memGb.toFixed(2)} GB` : STATUS_WORD[w.status]}</span>
      </button>
    </li>
  )
}

/** The city past the workspaces, seen from the same side as they are. */
function Beyond({ turn: to, view, count: n, traffic }: { turn: number; view: View; count: number; traffic: boolean }) {
  const { turning } = useTurn(to)
  const phone = useSmall()
  const more = n > 5
  const cam = useMemo(() => camera(to, more), [to, more])
  const nv = nearView(Math.min(n, PLOT_COUNT) + 1)
  return <Sprawl cam={cam} view={view} box={phone ? { x: NEAR.x, y: nv.y, w: NEAR.w, h: nv.h } : { x: 0, y: 0, w: VIEW.w, h: VIEW.h }} more={more} away={turning} plots={Math.min(n, PLOT_COUNT)} drive={traffic} />
}

export function MapPage({ d, hub, c, onBox }: { d: Demo; hub: Hub; c: Custom; onBox: (id: string) => void }) {
  const { tips } = usePrefs()
  const { on: moves } = useContext(Moves)
  const { v, workspaces: list, ws: sel } = hub
  const [turn, setTurn] = useState(0)
  const [hot, setHot] = useState<string | null>(null)
  const [view, setView] = useState<View>(HOME)
  const [held, setHeld] = useState<Held | null>(null)
  const over = held ? dropAt(held.x, held.y) : null
  const sig = JSON.stringify(list.map((w) => [w.id, w.name, w.windows.map((x) => [x.key, x.status, Math.round(x.memGb * 20)]), w.todos.map((t) => [t.id, t.done, t.urgent, t.length])]))
  const live = liveGb(sel?.windows ?? [])
  const guess = aboutOpen(sel?.windows ?? [])
  const next = nextEvent(hub)
  const todo = sel?.todos.find((t) => !t.done)
  const wsWait = waiting(d, 'workspaces')
  const now = v.now.hour
  const places = useMemo(() => readPlaces(c.values.places), [c.values.places])
  // A box's place is kept for each side of the city it is seen from, so a turn never puts two on one spot.
  const side = ((turn % 4) + 4) % 4
  const here = useMemo(() => Object.fromEntries(Object.entries(places).flatMap(([k, p]) => (k.endsWith(`@${side}`) ? [[k.split('@')[0], p]] : []))), [places, side])
  const facts = {
    todos: hub.todos.filter((t) => !t.done).length,
    events: hub.events.filter((e) => e.day === v.now.day && e.end > now).length,
    unread: hub.mail.filter((m) => hub.unread(m.id)).length,
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.key !== '[' && e.key !== ']')) return
      const t = e.target
      if (t instanceof HTMLInputElement && t.value !== '') return
      e.preventDefault()
      setTurn((n) => n + (e.key === ']' ? 1 : -1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const pointed = useMemo(() => {
    if (!hot || hot === 'today') return null
    return list.flatMap((w) => w.windows).find((w) => w.key === hot) ?? null
  }, [hot, list])
  const step = (by: number) => hub.select(list[(list.findIndex((w) => w.id === sel?.id) + by + list.length) % list.length].id)

  return (
    <div className="pt-map">
      <div className="pt-map-main">
        <DayRuler d={d} hub={hub} />
        <Board
          view={view}
          onView={setView}
          label="Map"
          className="pt-hero"
          under={c.values.towers && c.values.detail && <Beyond turn={turn} view={view} count={list.length} traffic={c.values.cars} />}
          tools={
            <span className="pt-turn" role="group" aria-label="Rotate the map">
              <svg className="pt-compass" viewBox="-30 -20 60 40" width="50" height="33" aria-hidden>
                <g style={{ transform: `scaleY(.55) rotate(${37 + turn * 90}deg)` }}>
                  <path d="M-26 0H26M0-26V26" />
                  <path d="M-14-14L14 14M14-14L-14 14" className="pt-compass-thin" />
                  <circle cx="0" cy="-26" r="3.500" />
                </g>
              </svg>
              <button type="button" onClick={() => setTurn(turn - 1)} aria-label="Rotate left" title="Rotate left">
                <Icon name="turnLeft" size={18} />
              </button>
              <button type="button" onClick={() => setTurn(turn + 1)} aria-label="Rotate right" title="Rotate right">
                <Icon name="turnRight" size={18} />
              </button>
            </span>
          }
        >
          <Terrain
            workspaces={list}
            sig={sig}
            done={hub.todos.length - facts.todos}
            total={hub.todos.length}
            facts={facts}
            next={next ? { ws: next.ws, label: `Next, ${clock12(next.start)}` } : null}
            selected={sel?.id ?? ''}
            turn={turn}
            hot={hot}
            showTodos={c.values.todos_on_map}
            detail={c.values.detail}
            towers={c.values.towers}
            traffic={c.values.cars}
            moves={moves}
            clock={v.now.time}
            day={Math.round(frac(now) * 200) / 200}
            places={here}
            over={over}
            onHot={setHot}
            onSelect={hub.select}
            onWindow={(ws, key) => {
              const w = list.find((x) => x.id === ws)?.windows.find((x) => x.key === key)
              hub.select(ws)
              if (w) hub.openWindow(w)
            }}
            onOpen={(id) => {
              hub.select(id)
              d.go('workspaces')
            }}
            onPlace={(id, x, y) => c.set('places', JSON.stringify({ ...places, [`${id}@${side}`]: { x, y } }))}
            onToday={() => d.go('today')}
          />
        </Board>
        <p className="pt-point">
          {pointed ? (
            <>
              <b>{pointed.title}</b>
              <br />
              {pointed.app}, {memWords(pointed)}, {STATUS_WORD[pointed.status].toLowerCase()}
            </>
          ) : hot === 'today' ? (
            <>
              <b>Today</b>
              <br />
              {hub.todos.length - facts.todos} of {hub.todos.length} to dos done
            </>
          ) : (
            <>
              {tips && (
                <>
                  {c.values.detail ? 'Height is memory. A lit sign is an open window.' : 'Height is memory.'}
                  <br />
                  {c.values.detail ? 'Low blocks are open to dos. Parked cars are saved tabs.' : 'Low blocks are open to dos.'}
                  {c.values.detail && (
                    <>
                      <br />
                      The train is the time, 8 AM to 10 PM.
                    </>
                  )}{' '}
                  <button type="button" className="pt-tip-close" onClick={() => setTips(false)} aria-label="Close tips" title="Close tips. Control or Settings brings them back">
                    Close
                  </button>
                </>
              )}
              {list.length > PLOT_COUNT && (
                <span className="pt-more-ws">+{list.length - PLOT_COUNT} more workspaces not drawn.</span>
              )}
            </>
          )}
        </p>
      </div>

      <aside className="pt-map-side">
        {sel ? (
          <section className="pt-district" data-ws={sel.id} aria-label={`${sel.name} district`}>
            <div className="pt-district-tab">
              <button type="button" onClick={() => step(-1)} aria-label="Previous workspace">
                <Icon name="left" size={18} />
              </button>
              <button type="button" onClick={() => step(1)} aria-label="Next workspace">
                <Icon name="right" size={18} />
              </button>
            </div>
            <header className="pt-district-head">
              <h1>
                <button type="button" onClick={() => d.go('workspaces')} title={`Open ${sel.name}`}>
                  {sel.name}
                </button>
              </h1>
              <IconBtn icon="search" label={`Search in ${sel.name}`} onClick={() => onBox(sel.id)} />
              <span>{sel.sub}</span>
            </header>
            <ul className="pt-wins">
              {sel.windows.slice(0, 5).map((w) => (
                <Row key={w.key} hub={hub} w={w} hot={hot === w.key} onHot={setHot} onHold={setHeld} />
              ))}
              {sel.windows.length > 5 && (
                <li>
                  <button type="button" className="pt-tb" onClick={() => onBox(sel.id)}>
                    +{sel.windows.length - 5} more
                  </button>
                </li>
              )}
              {sel.windows.length === 0 && <li className="pt-quiet">{wsWait ?? 'No windows filed here.'}</li>}
            </ul>
            <div className="pt-district-mem">
              <span>Live memory</span>
              <Bar share={live / v.memBudgetGb} level={rising(live / v.memBudgetGb, 0.6, 0.85)} label={`${guess && 'about '}${live} of ${v.memBudgetGb} GB`} />
              <span className="pt-mono" title={guessTitle(guess)}>
                {guess}{live} of {v.memBudgetGb} GB
              </span>
            </div>
            <div className="pt-district-next">
              {todo ? (
                <>
                  <p>
                    {todo.text}
                    <small>
                      {whenWords(todo.when)}, {todo.length}
                    </small>
                  </p>
                  <button type="button" className="pt-btn" onClick={() => hub.focusOn(todo)}>
                    Start
                  </button>
                  <button type="button" className="pt-btn" onClick={() => d.toggleTodo(todo.id)}>
                    Done
                  </button>
                </>
              ) : (
                <p>{waiting(d, 'todos') ?? 'No open to dos here.'}</p>
              )}
            </div>
          </section>
        ) : (
          <p className="pt-quiet">{wsWait ?? 'No workspaces yet.'}</p>
        )}

        <MapPanels d={d} hub={hub} c={c} />

        <p className="pt-clock">
          <span className="pt-clock-next">{next ? `${next.title} in ${duration((next.start - now) * 60)}` : (waiting(d, 'week') ?? 'Nothing more today')}</span>
          <strong>
            <Clock time={v.now.time.split(' ')[0]} />
            <em>{v.now.time.split(' ')[1]}</em>
          </strong>
        </p>
      </aside>
      {held && (
        <div className="pt-held" style={{ left: held.x, top: held.y }}>
          {held.title}
          {over && over !== 'today' && ` to ${list.find((w) => w.id === over)?.name}`}
        </div>
      )}
      <span className="pt-sr" role="status">
        {sel && `${sel.name}, ${count(sel.windows.length, 'window')}`}
      </span>
    </div>
  )
}
