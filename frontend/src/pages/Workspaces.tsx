import { useTaskDrafts } from '../styles/drafts'
import { useRememberSelection } from '../styles/selections'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  createNode,
  createTask,
  getNodes,
  getTasks,
  getWindows,
  getWorkspaceItems,
  getWorkspaces,
  placeNode,
  updateTask,
  type Task,
  type WindowRow,
  type Workspace,
  type WorkspaceItem,
} from '../api'
import { CanvasControls } from '../canvas/CanvasControls'
import { useCanvas } from '../canvas/useCanvas'
import { bounds } from '../canvas/view'
import { isoDate } from '../calendar/week'
import { inField, isComposing } from '../keys'
import { parseTask } from '../tasks/parse'
import { emit, onUi } from '../ui'
import { useNow } from '../useNow'
import { boardSize, placeAll, placesToSave, type Rect } from '../workspaces/board'
import { fieldKeys } from '../workspaces/fieldKeys'
import { VRULE } from './rules'
import { SectionHead } from './SectionHead'
import { WorkspaceCard } from './WorkspaceCard'
import { WorkspacePanel, type Act } from './WorkspacePanel'
import './workspaces.css'

type Props = {
  /** Workspaces is the page shown and the palette is closed, so its keys are live. */
  active: boolean
  /** Changes on each show of Waypoint, so the board reloads. */
  shown: number
}

type Board = { spaces: Workspace[]; tasks: Task[]; windows: WindowRow[]; fixed: Set<number> }

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function say(text: string): void {
  emit({ type: 'status', text })
}

/** Rows grouped by box id. */
function byBox<T extends { node_id: number | null }>(rows: T[]): Map<number, T[]> {
  const out = new Map<number, T[]>()
  for (const r of rows) {
    if (r.node_id === null) continue
    out.set(r.node_id, [...(out.get(r.node_id) ?? []), r])
  }
  return out
}

/**
 * N1: the boxes as workspaces on a board: drag a header to move one, drag its corner to resize it (both snap
 * to a 25-px grid and are saved); + New workspace adds one in the first free spot. Each card lists its windows
 * and to dos; the selected one's actions, tabs and times are in the panel at the right (L1-L4, L10). The Map
 * keeps its own automatic layout. Plain code, zero tokens.
 */
export default function Workspaces({ active, shown }: Props) {
  const now = useNow()
  const today = isoDate(now)
  const [board, setBoard] = useState<Board | null>(null)
  const [sel, setSel] = useState<number | null>(null)
  useRememberSelection(active, 'workspaces', sel)
  const [items, setItems] = useState<{ box: number; items: WorkspaceItem[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const [naming, setNaming] = useState<string | null>(null)
  const [drafts, setDrafts] = useTaskDrafts()
  const [view, setView] = useState({ w: 900, h: 600 })
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const inputs = useRef(new Map<number, HTMLInputElement>())

  const refresh = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    let live = true
    Promise.all([getWorkspaces(), getTasks('open'), getWindows(), getNodes()])
      .then(([spaces, tasks, windows, nodes]) => {
        if (!live) return
        const fixed = new Set(nodes.filter((n) => n.fixed).map((n) => n.id))
        setBoard({ spaces, tasks, windows, fixed })
        setError(null)
        setSel((cur) => (cur !== null && spaces.some((w) => w.id === cur) ? cur : (spaces[0]?.id ?? null)))
      })
      .catch((e: unknown) => live && setError(errorText(e)))
    return () => {
      live = false
    }
  }, [shown, version])

  useEffect(() => {
    if (sel === null) return
    let live = true
    getWorkspaceItems(sel)
      .then((list) => live && setItems({ box: sel, items: list }))
      .catch((e: unknown) => live && setError(errorText(e)))
    return () => {
      live = false
    }
  }, [sel, shown, version])

  // The board's visible size: boxes not yet placed fill its width, and it scrolls past the last box.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const measure = () => setView({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // A page event with a box (the switcher, the Map) selects that box.
  useEffect(
    () =>
      onUi((ev) => {
        if (ev.type === 'page' && ev.page === 'workspaces' && ev.box !== undefined) setSel(ev.box)
      }),
    [],
  )

  // A focuses the selected box's to-do field (not while typing in a field).
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (isComposing(e) || inField(e) || e.metaKey || e.ctrlKey || e.altKey) return
      if ((e.key === 'a' || e.key === 'A') && sel !== null) {
        e.preventDefault()
        inputs.current.get(sel)?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, sel])

  const spaces = board?.spaces
  const rects = useMemo(() => placeAll(spaces ?? [], view.w), [spaces, view.w])
  const size = boardSize([...rects.values()], view)
  const content = useMemo(() => bounds([...rects.values()]), [rects])
  const canvas = useCanvas({ content: board ? content : null })
  const { viewportRef, reveal } = canvas
  const selRect = sel === null ? undefined : rects.get(sel)
  useEffect(() => {
    if (selRect) reveal(selRect)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, reveal])
  const attach = useCallback(
    (el: HTMLDivElement | null) => {
      scrollRef.current = el
      viewportRef(el)
    },
    [viewportRef],
  )
  const tasksBy = useMemo(() => byBox(board?.tasks ?? []), [board])
  const windowsBy = useMemo(() => byBox(board?.windows ?? []), [board])

  const act: Act = useCallback(
    (p, done) => {
      p.then((r) => {
        say(done(r))
        refresh()
      }).catch((e: unknown) => say(errorText(e)))
    },
    [refresh],
  )

  const place = (id: number, r: Rect) => {
    // The first drag also pins the boxes not yet placed, so they don't fill the gap it leaves.
    const saves = new Map(placesToSave(spaces ?? [], rects, id, r))
    setBoard((b) => b && { ...b, spaces: b.spaces.map((w) => ({ ...w, ...saves.get(w.id) })) })
    Promise.all([...saves].map(([box, at]) => placeNode(box, at))).catch((e: unknown) => {
      say(errorText(e))
      refresh()
    })
  }

  const addBox = () => {
    const name = naming?.trim() ?? ''
    if (!name) return setNaming(null)
    createNode(name)
      .then((n) => {
        setNaming(null)
        setSel(n.id)
        say(`Made ${n.name}`)
        refresh()
      })
      .catch((e: unknown) => say(errorText(e)))
  }

  const addTodo = (box: number) => {
    if (!spaces) return
    const r = parseTask(drafts[box] ?? '', spaces, today)
    if (!r.ok) return say(r.error)
    act(createTask({ ...r.task, node_id: r.task.node_id ?? box }), () => {
      setDrafts((d) => ({ ...d, [box]: '' }))
      emit({ type: 'tasks' })
      return 'Added to do'
    })
  }

  const done = (t: Task) =>
    act(updateTask(t.id, { status: 'done' }), () => {
      emit({ type: 'tasks' })
      return 'To do done'
    })

  const cur = spaces?.find((w) => w.id === sel) ?? null
  return (
    <>
      <div className="pane wb-pane" style={{ flex: 1 }}>
        <SectionHead ix="01" title="Workspaces" meta={spaces ? String(spaces.length) : undefined} />
        <div className="sb wb-bar">
          {naming === null ? (
            <button className="chip on" onClick={() => setNaming('')}>
              + New workspace
            </button>
          ) : (
            <label className="todo-add wb-new">
              <span className="v">+</span>
              <input
                autoFocus
                value={naming}
                maxLength={60}
                placeholder="Name · Enter makes it, Esc cancels"
                onChange={(e) => setNaming(e.target.value)}
                onKeyDown={fieldKeys(addBox, () => setNaming(null))}
                aria-label="New workspace name"
              />
            </label>
          )}
          <span className="k">Drag a header to move a box · drag its corner ◢ to resize</span>
          {error ? <span className="v">{error}</span> : null}
        </div>
        <div
          className="wb-scroll"
          ref={attach}
          onPointerDown={canvas.onPointerDown}
          style={{
            backgroundSize: `${25 * canvas.view.zoom}px ${25 * canvas.view.zoom}px`,
            backgroundPosition: `${canvas.view.x - 12.5 * canvas.view.zoom}px ${canvas.view.y - 12.5 * canvas.view.zoom}px`,
          }}
        >
          <CanvasControls percent={canvas.percent} onZoomIn={canvas.zoomIn} onZoomOut={canvas.zoomOut} onFit={canvas.fit} />
          <div className="wb-board" style={{ width: size.w, height: size.h, ...canvas.layerStyle }}>
            {(spaces ?? []).map((w) => {
              const rect = rects.get(w.id)
              if (!rect) return null
              return (
                <WorkspaceCard
                  key={w.id}
                  w={w}
                  rect={rect}
                  zoom={canvas.view.zoom}
                  selected={w.id === sel}
                  windows={windowsBy.get(w.id) ?? []}
                  tasks={tasksBy.get(w.id) ?? []}
                  draft={drafts[w.id] ?? ''}
                  inputRef={(el) => {
                    if (el) inputs.current.set(w.id, el)
                    else inputs.current.delete(w.id)
                  }}
                  onSelect={() => setSel(w.id)}
                  onPlace={(r) => place(w.id, r)}
                  onDraft={(text) => setDrafts((d) => ({ ...d, [w.id]: text }))}
                  onAdd={() => addTodo(w.id)}
                  onDone={done}
                />
              )
            })}
          </div>
        </div>
      </div>
      <div className="asc vr" aria-hidden="true">
        {VRULE}
        <span className="end">╩</span>
      </div>
      <div className="pane ws-side" style={{ flex: '0 0 320px' }}>
        {cur ? (
          <WorkspacePanel
            key={cur.id}
            cur={cur}
            fixed={board?.fixed.has(cur.id) ?? false}
            spaces={spaces ?? []}
            tasks={tasksBy.get(cur.id) ?? []}
            today={today}
            items={items?.box === cur.id ? items.items : null}
            now={now}
            shown={shown + version}
            act={act}
            onDone={done}
            onDeleted={() => setSel(null)}
          />
        ) : (
          <>
            <SectionHead ix="02" title="No workspace" />
            <div className="sb k">Make one with + New workspace.</div>
          </>
        )}
      </div>
    </>
  )
}
