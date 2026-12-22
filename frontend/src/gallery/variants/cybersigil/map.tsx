// Cybersigil, Map: the five workspaces each in a sigil frame, ringed around a center frame for Today. Below,
// the recent log and the week's load in their own frames. A workspace's header selects it (drawn bright, the
// Violet theme's one accent); a window row puts the window to sleep or wakes it.

import { eventKey, type WorkspaceView } from '../../demo'
import type { Demo } from '../../useDemo'
import { Divider, Frame } from './frame'
import { hour12 } from './util'

const AREA: Record<string, string> = { research: 'res', academic: 'aca', internships: 'int', realtorch: 'rt', prep: 'prep' }

function Workspace({ d, w, i, selected }: { d: Demo; w: WorkspaceView; i: number; selected: boolean }) {
  const hid = `cs-ws-${w.id}`
  return (
    <div className="cs-cell" style={{ gridArea: AREA[w.id] }}>
      <Frame active={selected} accent={selected} labelledBy={hid} className="cs-ws">
        <button type="button" className="cs-ws-head" aria-pressed={selected} onClick={() => d.selectWorkspace(i)}>
          <span id={hid} className="cs-h2">
            {w.name}
          </span>
          <span className={`cs-label cs-state cs-state-${w.state.toLowerCase()}`}>{w.state}</span>
        </button>
        <p className="cs-t2 cs-ws-sub">
          {w.sub} · <span className="cs-num">{w.memGb.toFixed(1)} GB</span> · {w.live} of {w.windows.length} live
        </p>
        <ul className="cs-wins" aria-label={`${w.name} windows`}>
          {w.windows.map((win) => (
            <li key={win.index}>
              <button
                type="button"
                className="cs-win"
                data-mode={win.mode}
                aria-label={`${win.app}, ${win.title}, ${win.mode === 'live' ? 'open. Put to sleep' : 'asleep. Wake'}`}
                onClick={() => d.flipWindow(w.id, win.index)}
              >
                <span className="cs-win-app">{win.app}</span>
                <span className="cs-win-t">{win.title}</span>
                <span className="cs-label">{win.mode === 'live' ? 'Open' : 'Asleep'}</span>
              </button>
            </li>
          ))}
        </ul>
        <ul className="cs-ws-todos" aria-label={`${w.name} to dos`}>
          <li className="cs-label">
            To dos · {w.todos.filter((t) => !t.done).length} open
          </li>
          {w.todos.slice(0, w.windows.length >= 4 ? 1 : 3).map((t) => (
            <li key={t.id}>
              <label className="cs-check">
                <input type="checkbox" checked={t.done} onChange={() => d.toggleTodo(t.id)} />
                <span className={t.done ? 'cs-struck' : ''}>{t.text}</span>
                <span className="cs-t2 cs-num">{t.when}</span>
                {t.urgent && !t.done && <span className="cs-label cs-high">High</span>}
              </label>
            </li>
          ))}
          {w.todos.length === 0 && <li className="cs-t2">Nothing open.</li>}
        </ul>
      </Frame>
    </div>
  )
}

function TodayHub({ d }: { d: Demo }) {
  const v = d.view
  const now = v.now.hour
  const events = v.week.events.filter((e) => e.day === 0).sort((a, b) => a.start - b.start)
  const due = v.todos.filter((t) => t.when === 'Today')
  return (
    <div className="cs-cell" style={{ gridArea: 'today' }}>
      <Frame className="cs-hub" labelledBy="cs-hub-h">
        <div className="cs-hub-top">
          <span className="cs-label">Today</span>
          <h1 id="cs-hub-h" className="cs-title">
            {v.now.dateLong}
          </h1>
          <p className="cs-t2 cs-num">
            Now {v.now.time} · {v.freeTime.text}
          </p>
        </div>
        <Divider />
        <h2 className="cs-label">Events</h2>
        <ul className="cs-hub-ev">
          {events.map((e) => {
            const done = !!d.state.eventDone[eventKey(e)]
            const past = e.end <= now
            return (
              <li key={eventKey(e)} data-past={past || undefined}>
                <span className="cs-num cs-t2">{hour12(e.start)}</span>
                <span className={done ? 'cs-struck' : ''}>{e.title}</span>
                <span className="cs-t3">{past ? 'Over' : e.start > now ? 'Ahead' : 'Now'}</span>
              </li>
            )
          })}
          {events.length === 0 && <li className="cs-t3">No events.</li>}
        </ul>
        <h2 className="cs-label">
          Due today · {v.doneCount.done} of {v.doneCount.total} to dos done
        </h2>
        <ul className="cs-checks">
          {due.map((t) => (
            <li key={t.id}>
              <label className="cs-check">
                <input type="checkbox" checked={t.done} onChange={() => d.toggleTodo(t.id)} />
                <span className={t.done ? 'cs-struck' : ''}>{t.text}</span>
                <span className="cs-t3 cs-num">{t.length}</span>
              </label>
            </li>
          ))}
          {due.length === 0 && <li className="cs-t3">Nothing due today.</li>}
        </ul>
        <h2 className="cs-label">Coming up this week</h2>
        <ul className="cs-checks">
          {v.todos
            .filter((t) => t.when !== 'Today' && !t.done)
            .slice(0, 4)
            .map((t) => (
              <li key={t.id}>
                <label className="cs-check">
                  <input type="checkbox" checked={t.done} onChange={() => d.toggleTodo(t.id)} />
                  <span>{t.text}</span>
                  <span className="cs-t2 cs-num">
                    {t.wsName} · {t.when}
                  </span>
                </label>
              </li>
            ))}
        </ul>
        <div className="cs-hub-foot">
          <button type="button" className="cs-btn" onClick={() => d.go('today')}>
            Open Today
          </button>
          <button type="button" className="cs-btn" onClick={() => d.go('notes')}>
            Open this week's note
          </button>
        </div>
      </Frame>
    </div>
  )
}

export function MapPage({ d }: { d: Demo }) {
  const ws = d.view.workspaces
  return (
    <div className="cs-map">
      {ws.map((w, i) => (
        <Workspace key={w.id} d={d} w={w} i={i} selected={d.state.wsIndex === i} />
      ))}
      <TodayHub d={d} />
      <div className="cs-cell" style={{ gridArea: 'log' }}>
        <Frame label="Recent" className="cs-small">
          <h2 className="cs-label">Recent</h2>
          <ul className="cs-log">
            {d.state.log.slice(0, 4).map((l, i) => (
              <li key={i}>
                <span className="cs-num cs-t3">{l.time}</span>
                <span className="cs-t2">{l.verb}</span>
                <span>{l.what}</span>
              </li>
            ))}
          </ul>
        </Frame>
      </div>
      <div className="cs-cell" style={{ gridArea: 'week' }}>
        <Frame label="This week's load" className="cs-small">
          <h2 className="cs-label">This week, hours planned</h2>
          <ul className="cs-load">
            {d.view.weekLoad.map((l) => (
              <li key={l.label} data-hot={l.hot || undefined}>
                <span className="cs-t2">{l.label}</span>
                <span className="cs-bar" aria-hidden="true">
                  <span style={{ width: `${Math.min(100, (l.hours / 10) * 100)}%` }} />
                </span>
                <span className="cs-num">{l.text}</span>
              </li>
            ))}
          </ul>
        </Frame>
      </div>
    </div>
  )
}
