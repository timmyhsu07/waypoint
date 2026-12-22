// Sigil brutalism, Map: the workspaces as a raw ruled grid. A strip of real counts on top, the selected
// workspace as the page's one yellow block (its windows sleep and wake from here), the other workspaces as
// dense cells to pick from, and Today, the week's load and the log along the bottom.

import { Sigil } from './frame'
import type { WorkspaceView } from '../../demo'
import type { Demo } from '../../useDemo'
import { arrowNav, cells, hourText, pad } from './util'

const MODE_WORD = { live: 'Live', asleep: 'Asleep' } as const
const TAB_WORD = { close: 'Close', sleep: 'Sleep', live: 'Keep live' } as const
const TAB_NEXT = { close: 'sleep', sleep: 'live', live: 'close' } as const

function MemCells({ share, n = 20, label }: { share: number; n?: number; label: string }) {
  return (
    <span className="sb-cells" role="img" aria-label={label}>
      {cells(share, n).map((on, i) => (
        <span key={i} className={on ? 'sb-c sb-c-on' : 'sb-c'} />
      ))}
    </span>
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
    <section className="sb-focal sb-map-focal" aria-label={`${w.name}, selected`}>
      <Sigil pulse={`${w.id}:${w.live}`} />
      <div className="sb-focal-head">
        <span className="sb-mono sb-focal-n">{pad(n, 2)}</span>
        <button type="button" className="sb-focal-title" onClick={inBox} title={`Search inside ${w.name}`}>
          {w.name}
        </button>
        <span className="sb-tag-inv">{w.state}</span>
      </div>
      <p className="sb-focal-sub">{w.sub}</p>
      {leftOff && <p className="sb-focal-left">Left off: {leftOff}</p>}
      <div className="sb-focal-mem">
        <span className="sb-k2">Memory</span>
        <MemCells share={w.memShare} label={`${w.memGb} GB of the 2 GB budget`} />
        <span className="sb-mono">{w.memGb.toFixed(1)} GB</span>
      </div>
      <div className="sb-focal-grid">
        <div>
          <h3 className="sb-k2">
            Windows <span className="sb-mono">{pad(w.live)}/{pad(w.windows.length)} live</span>
          </h3>
          <ul className="sb-rows">
            {w.windows.map((win) => (
              <li key={win.index} className="sb-row sb-row-on-focal">
                <span className="sb-mono">{pad(win.index + 1)}</span>
                <span className="sb-strong">{win.app}</span>
                <span className="sb-ell">{win.title}</span>
                <span className="sb-mono">{win.memGb.toFixed(2)} GB</span>
                <button
                  type="button"
                  className={win.mode === 'live' ? 'sb-mode sb-mode-live' : 'sb-mode'}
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
          <h3 className="sb-k2">
            To dos <span className="sb-mono">{pad(w.todos.filter((t) => !t.done).length)} open</span>
          </h3>
          <ul className="sb-rows">
            {w.todos.length === 0 && <li className="sb-row sb-row-on-focal">No to dos here.</li>}
            {w.todos.map((t) => (
              <li key={t.id} className="sb-row sb-row-on-focal sb-row-todo">
                <label className="sb-check">
                  <input type="checkbox" checked={t.done} onChange={() => d.toggleTodo(t.id)} />
                  <span className={t.done ? 'sb-done' : undefined}>{t.text}</span>
                </label>
                <span className="sb-mono">{t.length}</span>
                <span className={t.urgent && !t.done ? 'sb-tag-inv' : 'sb-mono'}>{t.when}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="sb-focal-tabs">
        <h3 className="sb-k2">
          Saved tabs <span className="sb-mono">{pad(tabs.length)} saved · on close</span>
        </h3>
        <ul className="sb-rows">
          {tabs.length === 0 && <li className="sb-row sb-row-on-focal">No saved tabs.</li>}
          {tabs.map((t) => (
            <li key={t.index} className="sb-row sb-row-tab">
              <span className="sb-mono">{pad(t.index + 1)}</span>
              <span className="sb-ell sb-strong">{t.title}</span>
              <span className="sb-ell sb-mono">{t.site}</span>
              <button
                type="button"
                className={t.mode === 'live' ? 'sb-mode sb-mode-live' : 'sb-mode'}
                onClick={() => d.setTabMode(w.id, t.index, TAB_NEXT[t.mode])}
                aria-label={`${t.title}: ${TAB_WORD[t.mode]} on close. Change`}
              >
                {TAB_WORD[t.mode]}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="sb-focal-bottom">
        <div>
          <h3 className="sb-k2 sb-focal-h">
            Memory by window <span className="sb-mono">{w.memGb.toFixed(2)} GB</span>
          </h3>
          <ul className="sb-membars">
            {w.windows.map((win) => (
              <li key={win.index} className={win.mode === 'live' ? 'sb-membar' : 'sb-membar sb-membar-off'}>
                <span className="sb-ell">{win.app}</span>
                <span className="sb-membar-track">
                  <span style={{ width: `${(win.memGb / Math.max(0.01, w.memGb)) * 100}%` }} />
                </span>
                <span className="sb-mono">{Math.round((win.memGb / Math.max(0.01, w.memGb)) * 100)}%</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="sb-focal-next">
          <span className="sb-k2">Next to do here</span>
          <span className="sb-focal-next-t">{w.next ?? 'Nothing open'}</span>
          {nextTodo && (
            <span className="sb-mono">
              {nextTodo.length} · {nextTodo.when}
            </span>
          )}
          {nextTodo && (
            <button type="button" className="sb-btn-focal" onClick={() => d.startTodo(nextTodo.id)}>
              Start timer
            </button>
          )}
        </div>
      </div>
      <div className="sb-focal-actions">
        <button type="button" className="sb-btn-focal" onClick={d.openAll} disabled={w.live === w.windows.length}>
          Open all
        </button>
        <button type="button" className="sb-btn-focal" onClick={d.park} disabled={w.live === 0}>
          Park
        </button>
        <button type="button" className="sb-btn-focal" onClick={inBox}>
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
    <div className="sb-map">
      <div className="sb-strip">
        {strip.map(([k, n]) => (
          <div key={k} className="sb-strip-cell">
            <span className="sb-strip-n">{n}</span>
            <span className="sb-k2">{k}</span>
          </div>
        ))}
      </div>
      <Focal d={d} w={v.workspace} n={sel + 1} />
      <section className="sb-ws-list" aria-label="Workspaces" data-arrows>
        {all.map((w, i) => (
          <button
            key={w.id}
            type="button"
            className="sb-ws"
            data-row
            onKeyDown={arrowNav}
            aria-pressed={i === sel}
            onClick={() => d.selectWorkspace(i)}
          >
            <span className="sb-ws-n sb-mono">{pad(i + 1, 2)}</span>
            <span className="sb-ws-name">{w.name}</span>
            <span className="sb-ws-state">{w.state}</span>
            <span className="sb-ws-meta">
              <span className="sb-mono">
                {w.live}/{w.windows.length}
              </span>{' '}
              live · <span className="sb-mono">{w.todos.filter((t) => !t.done).length}</span> to dos
              {w.urgent && <span className="sb-due"> · urgent</span>}
            </span>
            <span className="sb-ws-next sb-ell">{w.next ?? 'Nothing open'}</span>
            <MemCells share={w.memShare} n={12} label={`${w.memGb} GB`} />
          </button>
        ))}
      </section>
      <button type="button" className="sb-cell sb-hub" onClick={() => d.go('today')}>
        <span className="sb-k2">Today · {v.now.dateShort}</span>
        <span className="sb-hub-big">Open Today</span>
        <span>
          {next ? (
            <>
              Next: {next.title} <span className="sb-mono">{hourText(next.start)}</span>
            </>
          ) : (
            'No more events today'
          )}
        </span>
        <span>
          <span className="sb-mono">{pad(dueToday)}</span> due today · {v.freeTime.text}
        </span>
      </button>
      <section className="sb-cell sb-load" aria-label="Week load">
        <h3 className="sb-k2">{v.week.label} · hours booked</h3>
        <div className="sb-load-cols">
          {v.weekLoad.map((day) => (
            <div key={day.label} className={day.hot ? 'sb-load-col sb-load-hot' : 'sb-load-col'}>
              <div className="sb-load-bar" style={{ height: `${Math.min(100, (day.hours / 10) * 100)}%` }} />
              <span className="sb-mono">{day.text}</span>
              <span className="sb-k2">{day.label}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="sb-cell sb-log" aria-label="Log">
        <h3 className="sb-k2">Log</h3>
        <ul className="sb-rows">
          {d.state.log.slice(0, 5).map((l, i) => (
            <li key={`${l.time}-${i}`} className="sb-row sb-row-log">
              <span className="sb-mono sb-haze">{l.time}</span>
              <span className="sb-strong">{l.verb}</span>
              <span className="sb-ell">{l.what}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
