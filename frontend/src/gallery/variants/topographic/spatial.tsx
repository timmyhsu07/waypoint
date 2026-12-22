// Topographic: the two spatial screens. The Map is the whole landscape with a pin per town (its windows as
// rows you can sleep or wake) and the Control panels down the right; Workspaces is one town up close, each
// building a window (height is memory, lit windows are live; its label sleeps or wakes it), with the
// workspace's whole panel beside it: windows, saved tabs and what Close does with each, links, to dos.

import { useBoxLine } from '../../../styles/drafts'
import { useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { TabMode } from '../../sample'
import type { Demo } from '../../useDemo'
import Landscape from './Landscape'
import { stemLengths } from './labels'
import { ICON } from './icons'
import { Icon, NowPlaying, Section, TodoRow, Urgent } from './parts'
import { nowOf } from './now'
import { townSlots } from './terrain/world'
import { mapFar, mapSafeWide, townFar, townSafe } from './frames'
import type { PanelId } from './panels'
import type { Palette, SunSide } from './terrain/palette'
import type { Pins } from './terrain/render'
import type { WindowState } from './terrain/scene'
import { TokenRidge } from './tokens'
import { CanvasTools, WorkspaceRequirements } from './requirements-ui'

export type Look = {
  palette: Palette
  sun: SunSide
  contours: boolean
  states: WindowState[][]
}

const pct = (v: number) => `${(v * 100).toFixed(3)}%`

type PinItem = {
  key: string
  x: number
  y: number
  text: string
  node: ReactNode
  className?: string
}

/** Pins over the landscape, with stems lengthened where labels would overlap. */
function PinLayer({ pins, items, base }: { pins: Pins; items: PinItem[]; base: number }) {
  const refs = useRef<(HTMLDivElement | null)[]>([])
  const [stems, setStems] = useState<number[]>([])
  const sig = items.map((i) => `${i.key}:${i.x.toFixed(4)}:${i.y.toFixed(4)}:${i.text}`).join('|')
  useLayoutEffect(() => {
    const boxes = items.map((it, i) => {
      const el = refs.current[i]
      return {
        x: it.x * pins.W,
        y: it.y * pins.H,
        w: el?.offsetWidth ?? 0,
        h: el?.offsetHeight ?? 0,
      }
    })
    const next = stemLengths(boxes, base)
    setStems((prev) => (prev.length === next.length && prev.every((v, i) => v === next[i]) ? prev : next))
    // sig stands for the items' keys, places and text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, pins.W, pins.H, base])
  return (
    <div className="tp-pins">
      {items.map((it, i) => (
        <div key={it.key} className={`tp-pin ${it.className ?? ''}`} style={{ left: pct(it.x), top: pct(it.y) }}>
          <div
            ref={(el) => {
              refs.current[i] = el
            }}
            className="tp-pin-body"
          >
            {it.node}
          </div>
          <span className="tp-pin-stem" style={{ height: stems[i] ?? base }} aria-hidden="true" />
        </div>
      ))}
    </div>
  )
}

/** A window as a row: a lit square when live; clicking sleeps or wakes it. */
function WinRow({ d, ws, w, compact }: { d: Demo; ws: Demo['view']['workspace']; w: Demo['view']['workspace']['windows'][number]; compact?: boolean }) {
  const live = w.mode === 'live'
  const closed = !live && w.index % 2 === 1
  const state = live ? 'Open' : closed ? 'Closed' : 'Hidden'
  return (
    <li>
      <button
        type="button"
        className={`tp-win-row${live ? ' is-live' : ''}${compact ? ' is-big' : ''}`}
        draggable={!d.live}
        onDragStart={(e) => e.dataTransfer.setData('text/waypoint-window', `${ws.id}:${w.index}`)}
        aria-pressed={live}
        aria-label={`${w.title}, ${w.app}: ${live ? 'open' : 'asleep'}. ${live ? 'Sleep' : 'Wake'} it`}
        title={`${w.title}: ${live ? 'open' : 'asleep'}`}
        onClick={() => d.flipWindow(ws.id, w.index)}
      >
        <span className="tp-sq" aria-hidden="true" />
        <span className="tp-win-name">{w.app} · {w.title}</span>
        <span className="tp-win-state">{d.live ? (live ? 'Open' : 'Hidden') : `${state} · Space ${w.index + 1}`}</span>
      </button>
    </li>
  )
}

export function MapPins({ d, pins, compact }: { d: Demo; pins: Pins | null; compact: boolean }) {
  if (!pins) return null
  const slots = townSlots(d.view.workspaces)
  const items: PinItem[] = pins.towns.flatMap((p) => {
    const w = d.view.workspaces[slots[p.town]]
    if (!w) return []
    return [{
      key: w.id,
      x: p.x,
      y: p.y,
      text: `${w.windows.map((x) => x.mode[0]).join('')}${w.urgent}${w.next}`,
      node: compact ? (
        <button type="button" className="tp-pin-card tp-pin-mini" onClick={() => d.openWorkspace(slots[p.town])}>
          <span className="tp-pin-name">
            {w.name}
            {w.urgent && <Urgent />}
          </span>
        </button>
      ) : (
        <div className="tp-pin-card" onDragOver={(e) => e.preventDefault()} onDrop={d.live ? undefined : (e) => { e.preventDefault(); d.doAct('Filed', `${e.dataTransfer.getData('text/waypoint-window')} into ${w.name}`) }}>
          <button type="button" draggable={!d.live} className="tp-pin-head" onDragEnd={() => d.doAct('Moved', `${w.name} on Map`)} onClick={() => d.openSwitcher()} aria-label={`Open ${w.name} in the palette`}>
            <span className="tp-pin-name">
              {w.name}
              {w.urgent && <Urgent />}
            </span>
            <span className="tp-pin-mem tp-mono">{w.windows.length} win · {w.windows.length - w.live} {d.live ? 'hidden' : 'closed'} · {w.todos.filter((t) => !t.done).length} to do</span>
          </button>
          <ul className="tp-pin-wins" aria-label={`${w.name} windows`}>
            {w.windows.map((x) => (
              <WinRow key={x.index} d={d} ws={w} w={x} />
            ))}
          </ul>
          {w.next && <span className="tp-pin-next">Next: {w.next}</span>}
        </div>
      ),
    }]
  })
  return <PinLayer pins={pins} items={items} base={compact ? 10 : 14} />
}

export function BuildingPins({ d, pins }: { d: Demo; pins: Pins | null }) {
  if (!pins) return null
  const ws = d.view.workspace
  const items: PinItem[] = []
  // A workspace past the land's towns has no buildings to label yet.
  for (const p of townSlots(d.view.workspaces).includes(d.state.wsIndex) ? pins.buildings : []) {
    const win = ws.windows[p.index]
    if (!win) continue
    const live = win.mode === 'live'
    items.push({
      key: `${ws.id}-${p.index}`,
      x: p.x,
      y: p.y,
      text: `${win.title}${live}`,
      className: 'tp-bpin',
      node: (
        <button
          type="button"
          className={`tp-tag${live ? ' is-live' : ''}`}
          aria-pressed={live}
          aria-label={`${win.title}, ${live ? 'open' : 'asleep'}. ${live ? 'Sleep' : 'Wake'} it`}
          onClick={() => d.flipWindow(ws.id, p.index)}
        >
          <span className="tp-sq" aria-hidden="true" />
          <span>{win.title}</span>
          <span className="tp-tag-state">{live ? 'Open' : 'Asleep'}</span>
        </button>
      ),
    })
  }
  return <PinLayer pins={pins} items={items} base={12} />
}

function Headline({ d }: { d: Demo }) {
  const dc = d.view.doneCount
  const { stats: STATS, events: EVENTS } = d.state.data
  const NOW = nowOf(d.state.data)
  return (
    <div className="tp-headline" draggable={!d.live} onDragEnd={() => d.doAct('Moved', 'Today hub on Map')}>
      <p className="tp-date">{NOW.dateLong}</p>
      <dl className="tp-stats">
        <div>
          <dt>Free time</dt>
          <dd>{STATS.freeHours.toFixed(1)} h</dd>
        </div>
        <div>
          <dt>Done</dt>
          <dd>
            {dc.done}/{dc.total}
          </dd>
        </div>
        <div>
          <dt>Replies waiting</dt>
            <dd>{STATS.repliesWaiting} unread</dd>
        </div>
        <div>
          <dt>Tokens</dt>
          <dd>{STATS.tokensToday}</dd>
        </div>
      </dl>
      <button type="button" className="tp-link tp-headline-link" onClick={() => d.go('today')}>
        Open Today · {EVENTS.filter((e) => e.end > NOW.hour).length} events left
      </button>
    </div>
  )
}

function MapSearch({ d }: { d: Demo }) {
  return (
    <label className="tp-search">
      <span className="tp-sr">Search</span>
      <Icon d={ICON.search} />
      <input
        type="search"
        placeholder="Search workspaces, windows, to dos, mail"
        value=""
        onChange={(e) => {
          d.setQuery(e.target.value)
          d.openSwitcher()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') d.openSwitcher()
        }}
      />
      <kbd className="tp-mono">Cmd K</kbd>
    </label>
  )
}

function TodoPanel({ d, limit }: { d: Demo; limit?: number }) {
  const dc = d.view.doneCount
  const list = limit ? d.view.todos.slice(0, limit) : d.view.todos
  return (
    <Section title="To do" className="tp-map-todo" aside={`${dc.done} of ${dc.total} done`}>
      <ul className="tp-todos">
        {list.map((t) => (
          <TodoRow key={t.id} t={t} d={d} />
        ))}
      </ul>
      <button type="button" className="tp-link" onClick={() => d.go('today')}>
        All to dos on Today
      </button>
    </Section>
  )
}

function TownList({ d }: { d: Demo }) {
  return (
    <Section title="Workspaces" className="tp-towns">
      <ul className="tp-town-list">
        {d.view.workspaces.map((w, i) => (
          <li key={w.id}>
            <button type="button" className="tp-row-btn" onClick={() => d.openWorkspace(i)}>
              <span className="tp-row-main">
                {w.name} {w.urgent && <Urgent />}
                <span className="tp-ink2"> {w.state}</span>
              </span>
              <span className="tp-row-sub">{w.next ?? 'Nothing open'}</span>
              <span className="tp-mono tp-row-end">{w.memGb.toFixed(1)} GB</span>
            </button>
            <ul className="tp-pin-wins">
              {w.windows.map((x) => (
                <WinRow key={x.index} d={d} ws={w} w={x} compact />
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </Section>
  )
}

// ---- the Map's Control panels

function StatsPanel({ d }: { d: Demo }) {
  const dc = d.view.doneCount
  const { stats: STATS, events: EVENTS } = d.state.data
  const left = EVENTS.filter((e) => e.end > nowOf(d.state.data).hour).length
  const flagged = Object.values(d.state.priority).filter(Boolean).length
  const live = d.view.workspaces.reduce((s, w) => s + w.live, 0)
  const rows: [string, string, string][] = [
    ['Events', String(left), 'left today'],
    ['Done', `${dc.done}/${dc.total}`, 'to dos'],
    ['Inbox', String(flagged), 'flagged'],
    ['Windows', String(live), 'open'],
    ['Memory', STATS.memoryGb.toFixed(1), `GB in ${d.view.workspaces.length} workspaces`],
  ]
  return (
    <Section title="Stats" aside={<button type="button" className="tp-panel-close" onClick={() => d.setPanel('stats', false)} aria-label="Close Stats">×</button>} className="tp-cp">
      <dl className="tp-leaders">
        {rows.map(([k, v, u]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>
              <span className="tp-mono">{v}</span> <span className="tp-ink2">{u}</span>
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}

function TokensPanel({ d }: { d: Demo }) {
  const [range, setRange] = useState(14)
  const [pickedDay, setDay] = useState<number | null>(null)
  const day = Math.min(pickedDay ?? Infinity, d.state.data.tokens14d.length)
  const TOKENS_14D = d.state.data.tokens14d
  const dayLabel = (i: number) => {
    const dt = new Date(d.state.data.now - (TOKENS_14D.length - 1 - i) * 86400000)
    return `${dt.toLocaleString('en-US', { month: 'short' })} ${dt.getDate()}`
  }
  return (
    <Section title="Tokens" aside={<><button type="button" className="tp-panel-close" onClick={() => d.setPanel('tokens', false)} aria-label="Close Tokens">×</button></>} className="tp-cp">
      <div className="tp-seg tp-seg-sm">{(d.live ? [7,14] : [7,14,30]).map((n) => <button type="button" key={n} aria-pressed={range === n} onClick={() => setRange(n)}>{n}D</button>)}</div>
      <TokenRidge values={TOKENS_14D.slice(-Math.min(range, 14))} capK={d.state.capK} height={66} />
      <label className="tp-token-day">Day <select value={day} onChange={(e) => setDay(Number(e.target.value))}>{TOKENS_14D.map((_, i) => <option key={i} value={i + 1}>{dayLabel(i)}</option>)}</select></label>
      <p className="tp-ink2">{TOKENS_14D[day - 1] ?? 0}K{d.live ? '' : ' · Parse event 45% · Story check 35% · Other 20%'}</p>
    </Section>
  )
}

function StatusPanel({ d }: { d: Demo }) {
  const rows = d.state.data.status
  const bad = rows.filter((s) => !s.ok).length
  return (
    <Section title="Status" aside={<>{bad ? `${bad} needs a look` : 'All up'}<button type="button" className="tp-panel-close" onClick={() => d.setPanel('status', false)} aria-label="Close Status">×</button></>} className="tp-cp">
      <ul className="tp-status-list">
        {rows.map((s) => (
          <li key={s.name} className={s.ok ? 'is-ok' : 'is-bad'}>
            <span className="tp-status-mark" aria-hidden="true" />
            <span>{s.name}</span>
            <span className="tp-ink2">
              {s.ok ? '' : 'Down: '}
              {s.detail}
            </span>
            {(!d.live || /google|gmail|calendar|ollama|model/i.test(s.name)) && <button type="button" className="tp-link" onClick={() => /google|gmail/i.test(s.name) ? d.go('inbox') : /calendar/i.test(s.name) ? d.go('calendar') : /ollama|model/i.test(s.name) ? d.go('models') : /hammerspoon|window/i.test(s.name) ? d.doAct('Swept', 'all Spaces') : d.doAct('Opened', s.name)}>{/hammerspoon|window/i.test(s.name) ? 'Sweep' : 'Open'}</button>}
          </li>
        ))}
      </ul>
    </Section>
  )
}

function LogPanel({ d }: { d: Demo }) {
  const logs = d.state.log.slice(0, 6)
  return (
    <Section title="Log" aside={<button type="button" className="tp-panel-close" onClick={() => d.setPanel('log', false)} aria-label="Close Log">×</button>} className="tp-cp">
      <ul className="tp-log">
        {logs.map((l, i) => (
          <li key={`${l.time}${l.what}${i}`}>
            <span className="tp-mono tp-ink2">{l.time}</span>
            <span>
              {l.verb} {l.what}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function ControlPanels({ d, panels }: { d: Demo; panels: PanelId[] }) {
  if (panels.length === 0) return null
  return (
    <div className="tp-control" aria-label="Map panels">
      {panels.includes('stats') && <StatsPanel d={d} />}
      {panels.includes('tokens') && <TokensPanel d={d} />}
      {panels.includes('now') && <NowPlaying d={d} className="tp-cp" onClose={() => d.setPanel('playing', false)} />}
      {panels.includes('status') && <StatusPanel d={d} />}
      {panels.includes('log') && <LogPanel d={d} />}
    </div>
  )
}

export function MapScreen({ d, compact, look, panels }: { d: Demo; compact: boolean; look: Look; panels: PanelId[] }) {
  if (compact) {
    return (
      <div className="tp-screen tp-map-m">
        <Landscape view={{ kind: 'map', towns: look.states.length }} {...look} safe={mapSafeWide} farFrac={mapFar} className="tp-stage">
          {(pins) => <MapPins d={d} pins={pins} compact />}
        </Landscape>
        <Headline d={d} />
        <CanvasTools d={d} name="Map" />
        <MapSearch d={d} />
        <TownList d={d} />
        <TodoPanel d={d} />
        <ControlPanels d={d} panels={panels} />
      </div>
    )
  }
  return (
    <div className={`tp-screen tp-map${panels.length ? ' has-panels' : ''}`} onPointerUp={d.live ? undefined : (e) => { if (e.target === e.currentTarget) d.doAct('Panned', 'Map canvas') }}>
      <Headline d={d} />
      <CanvasTools d={d} name="Map" />
      <MapSearch d={d} />
      <TodoPanel d={d} limit={6} />
      <ControlPanels d={d} panels={panels} />
    </div>
  )
}


// ---- Workspaces

const STATE_NOTE: Record<string, string> = {
  Live: 'Every window open',
  Mixed: 'Some windows asleep',
  Asleep: 'Every window asleep',
}

function StateWord({ state }: { state: 'Live' | 'Mixed' | 'Asleep' }) {
  return (
    <span className={`tp-state is-${state.toLowerCase()}`} title={STATE_NOTE[state]}>
      <span className="tp-state-mark" aria-hidden="true" />
      {state}
    </span>
  )
}

const MODES: [TabMode, string][] = [
  ['close', 'Close'],
  ['sleep', 'Sleep'],
  ['live', 'Keep live'],
]

function CloseForm({ d }: { d: Demo }) {
  const [note, setNote] = useBoxLine(d, 'close', d.view.workspace.id)
  const ws = d.view.workspace
  const last = d.state.wsLeftOff[ws.id]
  const submit = (e: FormEvent) => {
    e.preventDefault()
    d.closeWorkspace(note)
    setNote('')
  }
  return (
    <form className="tp-close" onSubmit={submit}>
      <label htmlFor="tp-close-note" className="tp-close-label">
        Close with a note for next time
      </label>
      <div className="tp-add">
        <input id="tp-close-note" className="tp-input" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { setNote(''); e.currentTarget.blur() } }} placeholder="Where you stopped, in one line" />
        <button type="submit" className="tp-btn tp-btn-quiet">
          Close…
        </button>
      </div>
      <p className="tp-help">
        {last ? (
          <>
            Last closed with: <q>{last}</q>
          </>
        ) : (
          'Saves the Chrome window, parks each tab by its mode, minimizes the window.'
        )}
      </p>
    </form>
  )
}

function Story({ d }: { d: Demo }) {
  const [sheet, setSheet] = useState('')
  const STORY_CHECK = d.state.data.storyCheck
  return (
    <div className="tp-story">
      <div className="tp-sub-row">
        <h3 className="tp-sub-h">Suggested internships</h3>
        <button type="button" className="tp-btn tp-btn-quiet tp-btn-sm" onClick={d.checkStory}>
          Check zero2sudo
        </button>
      </div>
      <p className="tp-help">
        Last check {STORY_CHECK.last}: {STORY_CHECK.frames} story frames, {STORY_CHECK.found} internships. Only on a click.
      </p>
      {!d.live && <label className="tp-sheet-link">Sheet link <input value={sheet} onChange={(e) => setSheet(e.target.value)} onBlur={() => d.doAct('Linked', 'internship Sheet')} /></label>}
      <ul className="tp-sugg">
        {d.view.suggestions.map((s) => (
          <li key={s.company} className={s.state ? `is-${s.state}` : undefined}>
            <span className="tp-line-main">
              <strong className="tp-co">{s.company}</strong> <span className="tp-ink2">{s.role}{d.live ? '' : `, ${s.place}`}. Deadline {s.deadline}</span>
            </span>
            {s.state ? (
              <span className="tp-ink2">{s.state === 'added' ? 'Added to the Sheet' : 'Skipped'}</span>
            ) : (
              <span className="tp-actions">
                <button type="button" className="tp-btn tp-btn-sm" onClick={() => d.addSuggestion(s.index)}>
                  Add
                </button>
                <button type="button" className="tp-btn tp-btn-quiet tp-btn-sm" onClick={() => d.skipSuggestion(s.index)}>
                  Skip
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function WorkspacePanel({ d }: { d: Demo }) {
  const ws = d.view.workspace
  const MEM_BUDGET_GB = d.state.data.memBudgetGb
  const share = MEM_BUDGET_GB > 0 ? ws.memGb / MEM_BUDGET_GB : 0
  const tabs = d.view.tabs
  return (
    <section className="tp-panel tp-ws-panel" aria-label={`${ws.name} workspace`}>
      <header className="tp-ws-head">
        <div className="tp-ws-title">
          <h2>{ws.name}</h2>
          <StateWord state={ws.state} />
        </div>
        <p className="tp-ink2">
          {ws.sub}. {ws.live} of {ws.windows.length} windows open.
        </p>
        <div className="tp-mem">
          <div className="tp-mem-line">
            <span>Memory</span>
            <span className="tp-mono">
              {ws.memGb.toFixed(1)} of {MEM_BUDGET_GB} GB
            </span>
          </div>
          <div className="tp-meter" role="meter" aria-valuemin={0} aria-valuemax={MEM_BUDGET_GB} aria-valuenow={ws.memGb} aria-label="Memory against the 2 GB budget">
            <span style={{ width: `${Math.min(100, share * 100)}%` }} />
          </div>
        </div>
      </header>
      <div className="tp-actions tp-ws-actions">
        <button type="button" className="tp-btn" onClick={d.openAll}>
          Open all
        </button>
        <button type="button" className="tp-btn tp-btn-quiet" onClick={d.saveTabs}>
          Save tabs
        </button>
        <button type="button" className="tp-btn tp-btn-quiet" onClick={d.addLastWindow}>
          Add last window
        </button>
        <button type="button" className="tp-btn tp-btn-quiet" onClick={d.fileHere}>
          File front window here
        </button>
      </div>
      <CloseForm d={d} />
      <div className="tp-ws-grid">
        <div>
          <h3 className="tp-sub-h">Windows</h3>
          <ul className="tp-wins">
            {ws.windows.map((w) => {
              const live = w.mode === 'live'
              return (
                <li key={w.index}>
                  <span className={`tp-sq${live ? ' is-live' : ''}`} aria-hidden="true" />
                  <span className="tp-win-title">
                    {w.title}
                    <span className="tp-ink2"> {w.app}</span>
                  </span>
                  <span className="tp-mono tp-ink2">{w.memGb.toFixed(2)}</span>
                  <button
                    type="button"
                    className={`tp-toggle${live ? ' is-on' : ''}`}
                    aria-pressed={live}
                    aria-label={`${w.title}: ${live ? 'open' : 'asleep'}`}
                    onClick={() => d.flipWindow(ws.id, w.index)}
                  >
                    {live ? 'Open' : 'Asleep'}
                  </button>
                </li>
              )
            })}
          </ul>
          <h3 className="tp-sub-h">To do</h3>
          {ws.todos.length ? (
            <ul className="tp-todos">
              {ws.todos.map((t) => (
                <TodoRow key={t.id} t={t} d={d} showWs={false} />
              ))}
            </ul>
          ) : (
            <p className="tp-ink2">No to dos here.</p>
          )}
          <h3 className="tp-sub-h">Links</h3>
          <ul className="tp-links">
            {(d.state.data.wsLinks[ws.id] ?? []).map((l) => (
              <li key={l.label}>
                <span>{l.label}</span>
                <span className="tp-mono tp-ink2">{l.site}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="tp-sub-h">Saved tabs</h3>
          <p className="tp-help tp-help-top">What Close does with each tab.</p>
          <ul className="tp-tabs">
            {tabs.map((t) => (
              <li key={t.index}>
                <span className="tp-tab-title">
                  {d.live ? <span>{t.title}</span> : <button type="button" className="tp-link" onClick={() => d.doAct('Opened', t.title)}>{t.title}</button>}
                  <span className="tp-mono tp-ink2 tp-block">{t.site}</span>
                </span>
                <span className="tp-seg tp-seg-sm" role="radiogroup" aria-label={`When closing: ${t.title}`}>
                  {MODES.map(([m, label]) => (
                    <button key={m} type="button" role="radio" aria-checked={t.mode === m} aria-pressed={t.mode === m} onClick={() => d.setTabMode(ws.id, t.index, m)}>
                      {label}
                    </button>
                  ))}
                </span>
                <button type="button" className="tp-link" onClick={() => d.forgetTab(ws.id, t.index)}>Forget</button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {ws.id === 'internships' && <Story d={d} />}
    </section>
  )
}

function TownStepper({ d }: { d: Demo }) {
  const i = d.state.wsIndex
  const n = d.view.workspaces.length
  return (
    <nav className="tp-stepper" aria-label="Workspaces">
      <div className="tp-step-row">
        <button type="button" className="tp-icon-btn" aria-label="Previous workspace" onClick={() => n > 0 && d.selectWorkspace((i - 1 + n) % n)}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M10 3 5 8l5 5" />
          </svg>
        </button>
        <h1 className="tp-town-name">{d.view.workspace.name}</h1>
        <button type="button" className="tp-icon-btn" aria-label="Next workspace" onClick={() => n > 0 && d.selectWorkspace((i + 1) % n)}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="m6 3 5 5-5 5" />
          </svg>
        </button>
      </div>
      <div className="tp-town-tabs">
        {d.view.workspaces.map((w, k) => (
          <button key={w.id} type="button" aria-pressed={k === i} onClick={() => d.selectWorkspace(k)}>
            <span>{w.name}</span>
            <span className="tp-town-state">{w.state}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}

export function WorkspacesScreen({ d, compact, look }: { d: Demo; compact: boolean; look: Look }) {
  if (compact) {
    return (
      <div className="tp-screen tp-ws-m">
        <TownStepper d={d} />
        <Landscape view={{ kind: 'town', town: Math.max(0, townSlots(d.view.workspaces).indexOf(d.state.wsIndex)) }} {...look} safe={townSafe} farFrac={townFar} className="tp-stage tp-stage-town">
          {(pins) => <BuildingPins d={d} pins={pins} />}
        </Landscape>
        <WorkspacePanel d={d} />
        <WorkspaceRequirements d={d} />
      </div>
    )
  }
  return (
    <div className="tp-screen tp-ws">
      <TownStepper d={d} />
      <p className="tp-hint">Each building is a window: height is memory, lit is open. Click a label to sleep or wake it.</p>
      <WorkspacePanel d={d} />
      <WorkspaceRequirements d={d} />
    </div>
  )
}
