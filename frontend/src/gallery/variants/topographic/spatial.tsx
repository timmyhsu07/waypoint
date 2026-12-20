// Topographic: the two spatial screens. The Map is the whole landscape with a pin per town; Workspaces is
// one town up close, each building a window (height is memory, lit windows are live; its label sleeps or
// wakes it), with a side panel for the same workspace.

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { MEM_BUDGET_GB, NOW, STATS } from '../../sample'
import type { Demo } from '../../useDemo'
import Landscape from './Landscape'
import { stemLengths } from './labels'
import { NowPlaying, Section, TodoRow, Urgent } from './parts'
import { mapFar, mapSafe, townFar, townSafe } from './frames'
import type { Palette, SunSide } from './terrain/palette'
import type { Pins } from './terrain/render'
import type { WindowState } from './terrain/scene'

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

export function MapPins({ d, pins, compact }: { d: Demo; pins: Pins | null; compact: boolean }) {
  if (!pins) return null
  const items: PinItem[] = pins.towns.map((p) => {
    const w = d.view.workspaces[p.town]
    return {
      key: w.id,
      x: p.x,
      y: p.y,
      text: `${w.live}${w.urgent}${w.next}`,
      node: (
        <button type="button" className="tp-pin-card" onClick={() => d.openWorkspace(p.town)}>
          <span className="tp-pin-name">
            {w.name}
            {w.urgent && <Urgent />}
            <span className="tp-pin-mem tp-mono">{w.memGb.toFixed(1)} GB</span>
          </span>
          <span className="tp-pin-meta">
            {w.live} of {w.windows.length} live
          </span>
          {!compact && w.next && <span className="tp-pin-next">Next: {w.next}</span>}
        </button>
      ),
    }
  })
  return <PinLayer pins={pins} items={items} base={compact ? 10 : 16} />
}

export function BuildingPins({ d, pins }: { d: Demo; pins: Pins | null }) {
  if (!pins) return null
  const ws = d.view.workspace
  const items: PinItem[] = []
  for (const p of pins.buildings) {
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
          aria-label={`${win.title}, ${live ? 'live' : 'asleep'}. ${live ? 'Sleep' : 'Wake'} it`}
          onClick={() => d.flipWindow(ws.id, p.index)}
        >
          <span className="tp-sq" aria-hidden="true" />
          <span>{win.title}</span>
          <span className="tp-tag-state">{live ? 'Live' : 'Asleep'}</span>
        </button>
      ),
    })
  }
  return <PinLayer pins={pins} items={items} base={12} />
}

function Headline({ d }: { d: Demo }) {
  const dc = d.view.doneCount
  return (
    <div className="tp-headline">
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
          <dd>{STATS.repliesWaiting}</dd>
        </div>
        <div>
          <dt>Tokens</dt>
          <dd>{STATS.tokensToday}</dd>
        </div>
      </dl>
    </div>
  )
}

function MapSearch({ d }: { d: Demo }) {
  return (
    <label className="tp-search">
      <span className="tp-sr">Search</span>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="7" cy="7" r="4.5" />
        <path d="M10.5 10.5 14 14" />
      </svg>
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
      <kbd className="tp-mono">Ctrl K</kbd>
    </label>
  )
}

function TodoPanel({ d, limit }: { d: Demo; limit?: number }) {
  const dc = d.view.doneCount
  const list = limit ? d.view.todos.slice(0, limit) : d.view.todos
  return (
    <Section
      title="To do"
      className="tp-map-todo"
      aside={
        <span>
          {dc.done} of {dc.total} done
        </span>
      }
    >
      <ul className="tp-todos">
        {list.map((t) => (
          <TodoRow key={t.id} t={t} onToggle={d.toggleTodo} />
        ))}
      </ul>
      <button type="button" className="tp-link" onClick={() => d.go('today')}>
        Open Today
      </button>
    </Section>
  )
}

function TownList({ d }: { d: Demo }) {
  return (
    <Section title="Towns" className="tp-towns">
      <ul className="tp-list">
        {d.view.workspaces.map((w, i) => (
          <li key={w.id}>
            <button type="button" className="tp-row-btn" onClick={() => d.openWorkspace(i)}>
              <span className="tp-row-main">
                {w.name} {w.urgent && <Urgent />}
                <span className="tp-ink3">
                  {' '}
                  {w.live} of {w.windows.length} live
                </span>
              </span>
              <span className="tp-row-sub">{w.next ?? 'Nothing open'}</span>
              <span className="tp-mono tp-row-end">{w.memGb.toFixed(1)} GB</span>
            </button>
          </li>
        ))}
      </ul>
    </Section>
  )
}

export function MapScreen({ d, compact, look }: { d: Demo; compact: boolean; look: Look }) {
  if (compact) {
    return (
      <div className="tp-screen tp-map-m">
        <Landscape view={{ kind: 'map' }} {...look} safe={mapSafe} farFrac={mapFar} className="tp-stage">
          {(pins) => <MapPins d={d} pins={pins} compact />}
        </Landscape>
        <Headline d={d} />
        <MapSearch d={d} />
        <TownList d={d} />
        <TodoPanel d={d} />
        <NowPlaying d={d} />
      </div>
    )
  }
  return (
    <div className="tp-screen tp-map">
      <Headline d={d} />
      <MapSearch d={d} />
      <TodoPanel d={d} limit={6} />
      <NowPlaying d={d} className="tp-map-np" />
    </div>
  )
}

function WorkspacePanel({ d }: { d: Demo }) {
  const ws = d.view.workspace
  const share = ws.memGb / MEM_BUDGET_GB
  return (
    <section className="tp-panel tp-ws-panel" aria-label={`${ws.name} workspace`}>
      <header className="tp-ws-head">
        <h2>{ws.name}</h2>
        <p className="tp-ink3">{ws.sub}</p>
        <p>
          {ws.live} of {ws.windows.length} windows live
        </p>
      </header>
      <div className="tp-mem">
        <div className="tp-mem-line">
          <span>Memory</span>
          <span className="tp-mono">
            {ws.memGb.toFixed(1)} of {MEM_BUDGET_GB} GB
          </span>
        </div>
        <div
          className="tp-meter"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={MEM_BUDGET_GB}
          aria-valuenow={ws.memGb}
          aria-label="Memory against the 2 GB budget"
        >
          <span style={{ width: `${Math.min(100, share * 100)}%` }} />
        </div>
      </div>
      <ul className="tp-wins">
        {ws.windows.map((w) => {
          const live = w.mode === 'live'
          return (
            <li key={w.index}>
              <span className={`tp-sq${live ? ' is-live' : ''}`} aria-hidden="true" />
              <span className="tp-win-title">
                {w.title}
                <span className="tp-ink3"> {w.app}</span>
              </span>
              <span className="tp-mono tp-ink3">{w.memGb.toFixed(2)} GB</span>
              <button
                type="button"
                className={`tp-toggle${live ? ' is-on' : ''}`}
                aria-pressed={live}
                aria-label={`${w.title}: ${live ? 'live' : 'asleep'}`}
                onClick={() => d.flipWindow(ws.id, w.index)}
              >
                {live ? 'Live' : 'Asleep'}
              </button>
            </li>
          )
        })}
      </ul>
      <div className="tp-actions">
        <button type="button" className="tp-btn" onClick={d.openAll}>
          Open all
        </button>
        <button type="button" className="tp-btn tp-btn-quiet" onClick={d.park}>
          Park
        </button>
        <button type="button" className="tp-btn tp-btn-quiet" onClick={d.fileHere}>
          File front window here
        </button>
      </div>
      <h3 className="tp-sub-h">To do</h3>
      {ws.todos.length ? (
        <ul className="tp-todos">
          {ws.todos.map((t) => (
            <TodoRow key={t.id} t={t} onToggle={d.toggleTodo} showWs={false} />
          ))}
        </ul>
      ) : (
        <p className="tp-ink3">No to dos here.</p>
      )}
    </section>
  )
}

function TownStepper({ d }: { d: Demo }) {
  const i = d.state.wsIndex
  const n = d.view.workspaces.length
  return (
    <nav className="tp-stepper" aria-label="Towns">
      <div className="tp-step-row">
        <button type="button" className="tp-icon-btn" aria-label="Previous town" onClick={() => d.selectWorkspace((i - 1 + n) % n)}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M10 3 5 8l5 5" />
          </svg>
        </button>
        <h1 className="tp-town-name">{d.view.workspace.name}</h1>
        <button type="button" className="tp-icon-btn" aria-label="Next town" onClick={() => d.selectWorkspace((i + 1) % n)}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="m6 3 5 5-5 5" />
          </svg>
        </button>
      </div>
      <div className="tp-town-tabs">
        {d.view.workspaces.map((w, k) => (
          <button key={w.id} type="button" aria-pressed={k === i} onClick={() => d.selectWorkspace(k)}>
            {w.name}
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
        <Landscape view={{ kind: 'town', town: d.state.wsIndex }} {...look} safe={townSafe} farFrac={townFar} className="tp-stage tp-stage-town">
          {(pins) => <BuildingPins d={d} pins={pins} />}
        </Landscape>
        <WorkspacePanel d={d} />
      </div>
    )
  }
  return (
    <div className="tp-screen tp-ws">
      <TownStepper d={d} />
      <p className="tp-hint">Click a building's label to sleep or wake that window.</p>
      <WorkspacePanel d={d} />
    </div>
  )
}
