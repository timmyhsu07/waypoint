// Purple brutalism, Map: the workspaces as a raw ruled grid. A strip of real counts on top, the selected
// workspace as the page's one yellow block (its windows sleep and wake from here), the other workspaces as
// dense cells to pick from, and Today, the week's load and the log along the bottom.

import type { WorkspaceView } from '../../demo'
import type { Demo } from '../../useDemo'
import { arrowNav, cells, hourText, pad } from './util'

const MODE_WORD = { live: 'Live', asleep: 'Asleep' } as const
const TAB_WORD = { close: 'Close', sleep: 'Sleep', live: 'Keep live' } as const
const TAB_NEXT = { close: 'sleep', sleep: 'live', live: 'close' } as const

function MemCells({ share, n = 20, label }: { share: number; n?: number; label: string }) {
  return (
    <span className="pb-cells" role="img" aria-label={label}>
      {cells(share, n).map((on, i) => (
        <span key={i} className={on ? 'pb-c pb-c-on' : 'pb-c'} />
      ))}
    </span>
  )
}

/** Concentric rings, the one ornament; they pulse once when the live count changes. */
function Rings({ pulseKey }: { pulseKey: string }) {
  return (
    <svg className="pb-rings" viewBox="0 0 200 200" aria-hidden="true">
      <g key={pulseKey} className="pb-rings-g">
        {[22, 44, 66, 88].map((r) => (
          <circle key={r} cx="100" cy="100" r={r} />
        ))}
      </g>
    </svg>
  )
}

function Focal({ d, w, n }: { d: Demo; w: WorkspaceView; n: number }) {
  const leftOff = d.view.workspaceList.find((x) => x.id === w.id)?.leftOff
  const tabs = d.view.tabs
  const nextTodo = w.todos.find((t) => !t.done)
  const inBox = () => {
    d.setQuery(w.name)
    d.openSwitcher()
  }
  return (
    <section className="pb-focal pb-grain pb-map-focal" aria-label={`${w.name}, selected`}>
      <Rings pulseKey={`${w.id}:${w.live}`} />
      <div className="pb-focal-head">
        <span className="pb-mono pb-focal-n">{pad(n, 2)}</span>
        <button type="button" className="pb-focal-title" onClick={inBox} title={`Search inside ${w.name}`}>
          {w.name}
        </button>
        <span className="pb-tag-inv">{w.state}</span>
      </div>
      <p className="pb-focal-sub">{w.sub}</p>
      {leftOff && <p className="pb-focal-left">Left off: {leftOff}</p>}
      <div className="pb-focal-mem">
        <span className="pb-k2">Memory</span>
        <MemCells share={w.memShare} label={`${w.memGb} GB of the 2 GB budget`} />
        <span className="pb-mono">{w.memGb.toFixed(1)} GB</span>
      </div>
      <div className="pb-focal-grid">
        <div>
          <h3 className="pb-k2">
            Windows <span className="pb-mono">{pad(w.live)}/{pad(w.windows.length)} live</span>
          </h3>
          <ul className="pb-rows">
            {w.windows.map((win) => (
              <li key={win.index} className="pb-row pb-row-on-focal">
                <span className="pb-mono">{pad(win.index + 1)}</span>
                <span className="pb-strong">{win.app}</span>
                <span className="pb-ell">{win.title}</span>
                <span className="pb-mono">{win.memGb.toFixed(2)} GB</span>
                <button
                  type="button"
                  className={win.mode === 'live' ? 'pb-mode pb-mode-live' : 'pb-mode'}
                  onClick={() => d.flipWindow(w.id, win.index)}
                  aria-label={`${win.app} ${win.title}: ${MODE_WORD[win.mode]}. ${win.mode === 'live' ? 'Sleep' : 'Wake'} it`}
                >
                  {MODE_WORD[win.mode]}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="pb-k2">
            To dos <span className="pb-mono">{pad(w.todos.filter((t) => !t.done).length)} open</span>
          </h3>
          <ul className="pb-rows">
            {w.todos.length === 0 && <li className="pb-row pb-row-on-focal">No to dos here.</li>}
            {w.todos.map((t) => (
              <li key={t.id} className="pb-row pb-row-on-focal pb-row-todo">
                <label className="pb-check">
                  <input type="checkbox" checked={t.done} onChange={() => d.toggleTodo(t.id)} />
                  <span className={t.done ? 'pb-done' : undefined}>{t.text}</span>
                </label>
                <span className="pb-mono">{t.length}</span>
                <span className={t.urgent && !t.done ? 'pb-tag-inv' : 'pb-mono'}>{t.when}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="pb-focal-tabs">
        <h3 className="pb-k2">
          Saved tabs <span className="pb-mono">{pad(tabs.length)} saved · on close</span>
        </h3>
        <ul className="pb-rows">
          {tabs.length === 0 && <li className="pb-row pb-row-on-focal">No saved tabs.</li>}
          {tabs.map((t) => (
            <li key={t.index} className="pb-row pb-row-tab">
              <span className="pb-mono">{pad(t.index + 1)}</span>
              <span className="pb-ell pb-strong">{t.title}</span>
              <span className="pb-ell pb-mono">{t.site}</span>
              <button
                type="button"
                className={t.mode === 'live' ? 'pb-mode pb-mode-live' : 'pb-mode'}
                onClick={() => d.setTabMode(w.id, t.index, TAB_NEXT[t.mode])}
                aria-label={`${t.title}: ${TAB_WORD[t.mode]} on close. Change`}
              >
                {TAB_WORD[t.mode]}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="pb-focal-bottom">
        <div>
          <h3 className="pb-k2 pb-focal-h">
            Memory by window <span className="pb-mono">{w.memGb.toFixed(2)} GB</span>
          </h3>
          <ul className="pb-membars">
            {w.windows.map((win) => (
              <li key={win.index} className={win.mode === 'live' ? 'pb-membar' : 'pb-membar pb-membar-off'}>
                <span className="pb-ell">{win.app}</span>
                <span className="pb-membar-track">
                  <span style={{ width: `${(win.memGb / Math.max(0.01, w.memGb)) * 100}%` }} />
                </span>
                <span className="pb-mono">{Math.round((win.memGb / Math.max(0.01, w.memGb)) * 100)}%</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="pb-focal-next">
          <span className="pb-k2">Next to do here</span>
          <span className="pb-focal-next-t">{w.next ?? 'Nothing open'}</span>
          {nextTodo && (
            <span className="pb-mono">
              {nextTodo.length} · {nextTodo.when}
            </span>
          )}
          {nextTodo && (
            <button type="button" className="pb-btn-focal" onClick={() => d.startTodo(nextTodo.id)}>
              Start timer
            </button>
          )}
        </div>
      </div>
      <div className="pb-focal-actions">
        <button type="button" className="pb-btn-focal" onClick={d.openAll} disabled={w.live === w.windows.length}>
          Open all
        </button>
        <button type="button" className="pb-btn-focal" onClick={d.park} disabled={w.live === 0}>
          Park
        </button>
        <button type="button" className="pb-btn-focal" onClick={inBox}>
          Search inside
        </button>
      </div>
    </section>
  )
}

export function MapPage({ d }: { d: Demo }) {
  const v = d.view
  const all = v.workspaces
  const sel = d.state.wsIndex
  const windows = all.reduce((n, w) => n + w.windows.length, 0)
  const live = all.reduce((n, w) => n + w.live, 0)
  const mem = all.reduce((n, w) => n + w.memGb, 0)
  const open = v.todos.filter((t) => !t.done)
  const dueToday = open.filter((t) => t.when === 'Today').length
  const today = v.week.events.filter((e) => e.day === 0)
  const next = today.find((e) => e.start > v.now.hour)
  const strip: [string, string][] = [
    ['Workspaces', pad(all.length)],
    ['Windows', pad(windows)],
    ['Live', pad(live)],
    ['To dos open', pad(open.length)],
    ['Inbox threads', pad(v.mailCounts.all)],
    ['Memory GB', mem.toFixed(1)],
  ]
  return (
    <div className="pb-map">
      <div className="pb-strip">
        {strip.map(([k, n]) => (
          <div key={k} className="pb-strip-cell">
            <span className="pb-strip-n">{n}</span>
            <span className="pb-k2">{k}</span>
          </div>
        ))}
      </div>
      <Focal d={d} w={v.workspace} n={sel + 1} />
      <section className="pb-ws-list" aria-label="Workspaces" data-arrows>
        {all.map((w, i) => (
          <button
            key={w.id}
            type="button"
            className="pb-ws"
            data-row
            onKeyDown={arrowNav}
            aria-pressed={i === sel}
            onClick={() => d.selectWorkspace(i)}
          >
            <span className="pb-ws-n pb-mono">{pad(i + 1, 2)}</span>
            <span className="pb-ws-name">{w.name}</span>
            <span className="pb-ws-state">{w.state}</span>
            <span className="pb-ws-meta">
              <span className="pb-mono">
                {w.live}/{w.windows.length}
              </span>{' '}
              live · <span className="pb-mono">{w.todos.filter((t) => !t.done).length}</span> to dos
              {w.urgent && <span className="pb-due"> · urgent</span>}
            </span>
            <span className="pb-ws-next pb-ell">{w.next ?? 'Nothing open'}</span>
            <MemCells share={w.memShare} n={12} label={`${w.memGb} GB`} />
          </button>
        ))}
      </section>
      <button type="button" className="pb-cell pb-hub" onClick={() => d.go('today')}>
        <span className="pb-k2">Today · {v.now.dateShort}</span>
        <span className="pb-hub-big">Open Today</span>
        <span>
          {next ? (
            <>
              Next: {next.title} <span className="pb-mono">{hourText(next.start)}</span>
            </>
          ) : (
            'No more events today'
          )}
        </span>
        <span>
          <span className="pb-mono">{pad(dueToday)}</span> due today · {v.freeTime.text}
        </span>
      </button>
      <section className="pb-cell pb-load" aria-label="Week load">
        <h3 className="pb-k2">{v.week.label} · hours booked</h3>
        <div className="pb-load-cols">
          {v.weekLoad.map((day) => (
            <div key={day.label} className={day.hot ? 'pb-load-col pb-load-hot' : 'pb-load-col'}>
              <div className="pb-load-bar" style={{ height: `${Math.min(100, (day.hours / 10) * 100)}%` }} />
              <span className="pb-mono">{day.text}</span>
              <span className="pb-k2">{day.label}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="pb-cell pb-log" aria-label="Log">
        <h3 className="pb-k2">Log</h3>
        <ul className="pb-rows">
          {d.state.log.slice(0, 5).map((l, i) => (
            <li key={`${l.time}-${i}`} className="pb-row pb-row-log">
              <span className="pb-mono pb-haze">{l.time}</span>
              <span className="pb-strong">{l.verb}</span>
              <span className="pb-ell">{l.what}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
