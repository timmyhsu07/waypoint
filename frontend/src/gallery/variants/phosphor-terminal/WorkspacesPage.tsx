// Workspaces: the selected one as a street up close, every one as a folder on a board, and beside them what the
// selected one can do.

import { useMemo, useRef, useState } from 'react'
import type { TabView } from '../../demo'
import { HOME, track, useMove, type View } from '../../kit/drag'
import type { Hub, Ws } from '../../kit/hub'
import { useKeys } from '../../kit/keys'
import { useSheet } from '../../kit/liveMore'
import { STATUS_WORD, count } from '../../kit/rules'
import { isLate } from '../../kit/todo'
import { aboutOpen, guessTitle } from '../../kit/memory'
import type { Demo } from '../../useDemo'
import { openUrl } from '../../../shell'
import { PageTools } from '../../../styles/pageTools'
import { hostOf, waiting as loading, withScheme } from './live'
import { AllWorkspaces } from './AllWorkspaces'
import { Street } from './Street'
import { Board } from './Board'
import { liveGb, rising } from './levels'
import { AddTodo, AskBtn, Bar, Check, Confirm, Field, Sec, Seg } from './parts'
import { readPlaces, type Box, type Custom } from './settings'

const CARD = { w: 306, h: 226, gap: 14 }
const snap = (n: number) => Math.round(n / 5) * 5

function Card({ d, hub, ws, box, zoom, on, onPlace, addRef }: { d: Demo; hub: Hub; ws: Ws; box: Required<Box>; zoom: number; on: boolean; onPlace: (b: Box) => void; addRef: React.RefObject<HTMLInputElement | null> }) {
  const move = useMove(zoom, (dx, dy) => onPlace({ ...box, x: snap(box.x + dx), y: snap(box.y + dy) }))
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const todos = ws.todos.filter((t) => !t.done)
  return (
    <section
      className="pt-card"
      data-solid
      data-ws={ws.id}
      data-on={on || undefined}
      style={{ left: box.x + (move.delta?.x ?? 0), top: box.y + (move.delta?.y ?? 0), width: size?.w ?? box.w, height: size?.h ?? box.h }}
      onClick={() => !on && !move.wasDrag() && hub.select(ws.id)}
    >
      <header onPointerDown={move.onPointerDown}>
        <button type="button" aria-pressed={on} onClick={(e) => (e.stopPropagation(), !move.wasDrag() && hub.select(ws.id))}>
          {ws.name}
        </button>
        <span>{ws.word}</span>
      </header>
      <p className="pt-card-n">
        {count(ws.windows.length, 'window')}, {count(todos.length, 'to do')}, {count(ws.tabs.length, 'tab')}
      </p>
      <div className="pt-card-body">
        <ul className="pt-lines">
          {ws.windows.map((w) => (
            <li key={w.key} data-status={w.status}>
              <button type="button" title={`${w.title}, ${w.app}`} onClick={() => hub.openWindow(w)}>
                <span>{w.title}</span>
                <i aria-hidden />
                <span>{STATUS_WORD[w.status]}</span>
              </button>
            </li>
          ))}
        </ul>
        <ul className="pt-card-todos">
          {ws.todos.map((t) => (
            <li key={t.id} data-done={t.done || undefined}>
              <Check done={t.done} label={t.text} onClick={() => d.toggleTodo(t.id)} />
              <span>{t.text}</span>
              {(t.urgent || isLate(t)) && !t.done ? <b className="pt-hotb">{t.when}</b> : <span className="pt-num">{t.when}</span>}
            </li>
          ))}
        </ul>
      </div>
      {ws.index >= 0 && <AddTodo d={d} hub={hub} box={ws.name} label={`Add a to do to ${ws.name}`} inputRef={on ? addRef : undefined} />}
      <span
        className="pt-corner"
        aria-hidden
        onPointerDown={(e) => {
          e.stopPropagation()
          const x0 = e.clientX
          const y0 = e.clientY
          const k = zoom
          const at = (m: PointerEvent) => ({ w: snap(Math.max(220, box.w + (m.clientX - x0) / k)), h: snap(Math.max(120, box.h + (m.clientY - y0) / k)) })
          track(
            (m) => setSize(at(m)),
            (m) => {
              setSize(null)
              onPlace({ ...box, ...at(m) })
            },
          )
        }}
      />
    </section>
  )
}

const MODES: { id: TabView['mode']; label: string }[] = [
  { id: 'close', label: 'Close tab' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'live', label: 'Keep open' },
]

function Detail({ d, hub, ws }: { d: Demo; hub: Hub; ws: Ws }) {
  const { v } = hub
  const [closing, setClosing] = useState(false)
  const [naming, setNaming] = useState(false)
  const chrome = d.state.data.wsTimes?.[ws.id]?.chrome ?? ws.windows.some((w) => w.app === 'Chrome' && w.status !== 'closed')
  const allOpen = ws.windows.length > 0 && ws.windows.every((w) => w.status === 'open')
  const kit = ws.index >= 0
  const live = liveGb(ws.windows)
  const guess = aboutOpen(ws.windows)
  return (
    <aside className="pt-detail pt-scroll" data-ws={ws.id} aria-label={`${ws.name} details`}>
      <header className="pt-detail-head">
        {naming ? (
          <Field
            label="New name"
            hideLabel
            button="Save"
            start={ws.name}
            focus
            keep
            onCancel={() => setNaming(false)}
            onRun={(name) => {
              d.renameWorkspace(ws.id, name)
              setNaming(false)
            }}
          />
        ) : (
          <h1 className="pt-neon">{ws.name}</h1>
        )}
        {ws.sub && <p className="pt-dim">{ws.sub}</p>}
        <div className="pt-district-mem">
          <span>Live memory</span>
          <Bar share={live / v.memBudgetGb} level={rising(live / v.memBudgetGb, 0.6, 0.85)} label={`${guess && 'about '}${live} of ${v.memBudgetGb} GB`} />
          <span className="pt-mono" title={guessTitle(guess)}>
            {guess}{live} of {v.memBudgetGb} GB
          </span>
        </div>
        <div className="pt-btns">
          <button type="button" className="pt-btn" onClick={() => hub.openAll(ws)} disabled={d.live ? allOpen && !ws.tabs.length : allOpen || !ws.windows.length}>
            Open all
          </button>
          <button type="button" className="pt-btn" aria-expanded={closing} onClick={() => setClosing(!closing)}>
            Close…
          </button>
          <button type="button" className="pt-btn" disabled={d.live && !kit} onClick={() => (kit ? d.saveTabs() : d.doAct('Saved', `0 tabs to ${ws.name}`))}>
            Save tabs
          </button>
          <button type="button" className="pt-btn" disabled={d.live && !kit} onClick={() => (kit ? d.addLastWindow() : d.doAct('Added', `last window to ${ws.name}`))}>
            Add last window
          </button>
          {!ws.fixed && (
            <>
              <button type="button" className="pt-btn" onClick={() => setNaming(true)}>
                Rename
              </button>
              <Confirm label="Delete…" sure={`Delete ${ws.name}?`} onYes={() => d.deleteWorkspace(ws.id)} />
            </>
          )}
        </div>
        {closing && (
          <Field
            label="Where you left off"
            button="Close it"
            focus
            onCancel={() => setClosing(false)}
            onRun={(note) => {
              hub.closeAll(ws, note)
              setClosing(false)
            }}
          />
        )}
      </header>

      <Sec title="Left off" aside={hub.closed[ws.id] ? `Written ${hub.closed[ws.id]}` : undefined}>
        <p>{ws.leftOff || (loading(d, 'workspaces') ?? 'No note yet.')}</p>
        <p className="pt-dim">
          {!(d.live && loading(d, 'workspaces')) &&
            `${hub.opened[ws.id] ? `Opened ${hub.opened[ws.id]}` : d.live ? 'Not opened yet' : 'Not opened here today'}, ${hub.closed[ws.id] ? `closed ${hub.closed[ws.id]}` : d.live ? 'not closed yet' : 'not closed today'}. `}
          Chrome window {chrome ? 'open' : 'not open'}.
        </p>
      </Sec>

      {ws.id === 'internships' && <Story d={d} hub={hub} />}

      <Sec title="Saved tabs" aside={ws.tabs.length ? 'When I close this workspace' : undefined}>
        {ws.tabs.length === 0 && <p className="pt-quiet">{loading(d, 'workspaces') ?? 'No saved tabs.'}</p>}
        <ul className="pt-tabs">
          {ws.tabs.map((t, i) => (
            <li key={`${t.title}${i}`}>
              {d.live ? (
                <span title={t.site}>{t.title}</span>
              ) : (
                <button type="button" className="pt-tb" onClick={() => d.doAct('Opened', `tab ${t.title}`)}>
                  {t.title}
                </button>
              )}
              <Seg label={`${t.title}, when I close this workspace`} value={t.mode} options={MODES} onPick={(m) => d.setTabMode(ws.id, i, m)} />
              <AskBtn text="Remove" label={`Remove ${t.title}`} onYes={() => d.forgetTab(ws.id, i)} />
            </li>
          ))}
        </ul>
      </Sec>

      <Sec title="Notes and links">
        <ul className="pt-lines">
          {hub.pages
            .filter((n) => n.folder === ws.name)
            .map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => (hub.openPage(n.id), d.go('notes'))}>
                  <span>{n.title}</span>
                  <i aria-hidden />
                  <span>Edited {n.edited}</span>
                </button>
              </li>
            ))}
          {hub.linksOf(ws.id).map((l, i) => (
            <li key={`${l.url}${i}`}>
              <button type="button" onClick={() => (d.live ? openUrl(withScheme(l.url)) : d.doAct('Opened', l.label))}>
                <span>{l.label} ↗</span>
                <i aria-hidden />
                <span>{hostOf(l.url)}</span>
              </button>
            </li>
          ))}
        </ul>
        <Field label="New note" button="Add" onRun={(t) => hub.addPage(t, ws.name, `workspaces/${ws.id}/${t.toLowerCase().replace(/\s+/g, '-')}.md`)} />
      </Sec>
    </aside>
  )
}

function Story({ d, hub }: { d: Demo; hub: Hub }) {
  const { v } = hub
  const undecided = v.suggestions.filter((s) => s.state === null).length
  const wait = loading(d, 'internships')
  const sheet = useSheet(d)
  const linked = d.live ? !!sheet?.linked : !!hub.sheet
  return (
    <Sec title="Suggested internships" aside={wait ? undefined : `${undecided} waiting`}>
      <div className="pt-pair">
        <span className="pt-dim">
          {wait ?? (v.storyCheck.last ? `${v.storyCheck.last}: ${v.storyCheck.found} found in ${v.storyCheck.frames} frames` : 'Not checked yet.')}
        </span>
        <button type="button" className="pt-btn" onClick={d.checkStory}>
          Check zero2sudo
        </button>
      </div>
      <ul className="pt-sugg">
        {v.suggestions.map((s) => (
          <li key={s.index}>
            <span>
              {s.company}
              <small>
                {[s.role, s.place, s.deadline === 'Rolling' ? 'rolling' : s.deadline && `by ${s.deadline}`].filter(Boolean).join(', ')}
              </small>
            </span>
            {s.state ? (
              <span className="pt-dim">{s.state === 'added' ? 'In the Sheet' : 'Skipped'}</span>
            ) : (
              <span className="pt-btns">
                <button type="button" className="pt-btn" onClick={() => d.addSuggestion(s.index)}>
                  Add
                </button>
                <button type="button" className="pt-btn" onClick={() => d.skipSuggestion(s.index)}>
                  Skip
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      {hub.canSheet ? <Field label={linked ? 'Google Sheet link, linked' : 'Google Sheet link'} button="Save" start={hub.sheet} keep={!d.live} onRun={hub.setSheet} /> : <PageTools className="pt-btn" />}
    </Sec>
  )
}

/** All stays on when this page is left and opened again, unless a workspace was picked elsewhere in between. */
let allAt: string | null = null

export function WorkspacesPage({ d, hub, c }: { d: Demo; hub: Hub; c: Custom }) {
  const { ws, workspaces } = hub
  const [view, setView] = useState<View>(HOME)
  const [adding, setAdding] = useState(false)
  const [all, setAll] = useState(() => allAt !== null && allAt === (ws?.id ?? ''))
  const show = (id: string | null) => {
    allAt = id === null ? (ws?.id ?? '') : null
    setAll(id === null)
    if (id !== null) hub.select(id)
  }
  const addRef = useRef<HTMLInputElement>(null)
  useKeys(d, { a: () => addRef.current?.focus() })
  const own = useMemo(() => readPlaces(c.values.board), [c.values.board])
  const boxes = workspaces.map((w, i): Required<Box> => {
    const o = own[w.id]
    return { x: o?.x ?? (i % 3) * (CARD.w + CARD.gap), y: o?.y ?? Math.floor(i / 3) * (CARD.h + CARD.gap), w: o?.w ?? CARD.w, h: o?.h ?? CARD.h }
  })
  const tabs = (
    <div className="pt-wstabs" role="group" aria-label="Workspaces">
      <button type="button" aria-pressed={all} onClick={() => show(null)}>
        All
      </button>
      {workspaces.map((w) => (
        <button key={w.id} type="button" data-ws={w.id} aria-pressed={!all && w.id === ws?.id} onClick={() => show(w.id)}>
          {w.name}
        </button>
      ))}
    </div>
  )
  if (all)
    return (
      <div className="pt-works" data-all>
        {tabs}
        <AllWorkspaces d={d} hub={hub} onPick={show} />
      </div>
    )
  return (
    <div className="pt-works">
      <div className="pt-works-main">
        {tabs}
        <div className="pt-close-up">
          {ws ? <Street ws={ws} onOpen={hub.openWindow} /> : <p className="pt-quiet">{loading(d, 'workspaces') ?? 'No workspaces yet.'}</p>}
        </div>
        <Board
          view={view}
          onView={setView}
          label="Workspaces board"
          className="pt-shelf"
          tools={
            adding ? (
              <Field
                label="Workspace name"
                hideLabel
                button="Add"
                focus
                onCancel={() => setAdding(false)}
                onRun={(name) => {
                  hub.addWorkspace(name)
                  setAdding(false)
                }}
              />
            ) : (
              <button type="button" className="pt-btn" onClick={() => setAdding(true)}>
                + New workspace
              </button>
            )
          }
        >
          {workspaces.map((w, i) => (
            <Card key={w.id} d={d} hub={hub} ws={w} box={boxes[i]} zoom={view.z} on={w.id === ws?.id} onPlace={(b) => c.set('board', JSON.stringify({ ...own, [w.id]: b }))} addRef={addRef} />
          ))}
        </Board>
      </div>
      {ws ? <Detail key={ws.id} d={d} hub={hub} ws={ws} /> : <aside className="pt-detail" />}
    </div>
  )
}
