import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { Task, WindowRow, Workspace } from '../api'
import { modeLabel } from '../map/boxes'
import { post } from '../shell'
import { DueLine } from '../tasks/DueLine'
import { taskMeta } from '../tasks/labels'
import { moved, resized, type Rect } from '../workspaces/board'
import { fieldKeys, plural } from '../workspaces/fieldKeys'

type Props = {
  w: Workspace
  rect: Rect
  selected: boolean
  windows: WindowRow[]
  tasks: Task[]
  /** The add field's text, kept by the page so it survives a reload. */
  draft: string
  inputRef: (el: HTMLInputElement | null) => void
  onSelect: () => void
  /** On release after a drag or resize: the box's new place, snapped. */
  onPlace: (r: Rect) => void
  onDraft: (text: string) => void
  onAdd: () => void
  onDone: (t: Task) => void
}

/**
 * N1: one workspace on the board. Its header drags it, its corner resizes it (both snap to 25 px and save on
 * release); a click selects it for the panel. It lists its windows (a click focuses an open one or reopens a
 * Closed one), its to dos and an add field.
 */
export function WorkspaceCard(p: Props) {
  const { w, rect, selected } = p
  const [live, setLive] = useState<Rect | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const at = live ?? rect

  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [selected])

  const drag = (kind: 'move' | 'size') => (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    p.onSelect()
    const el = e.currentTarget
    const start = rect
    const sx = e.clientX
    const sy = e.clientY
    let last = start
    el.setPointerCapture(e.pointerId)
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - sx
      const dy = ev.clientY - sy
      last = kind === 'move' ? moved(start, dx, dy) : resized(start, dx, dy)
      setLive(last)
    }
    const up = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      setLive(null)
      if (last.x !== start.x || last.y !== start.y || last.w !== start.w || last.h !== start.h) p.onPlace(last)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }

  const cls = ['wb-card', selected ? 'on' : '', live ? 'moving' : ''].filter((s) => s !== '').join(' ')
  return (
    <div
      ref={ref}
      className={cls}
      style={{ left: at.x, top: at.y, width: at.w, height: at.h }}
      onPointerDown={p.onSelect}
      data-box={w.id}
    >
      <div className="wb-head" onPointerDown={drag('move')} title="Drag to move">
        <span className="wb-name">{w.name}</span>
        <span className={w.state === 'LIVE' ? 'v' : 'k'}>{w.state}</span>
      </div>
      <div className="wb-meta k">
        {plural(w.open + w.closed, 'window')} · {plural(w.todos, 'to do')} · {plural(w.tabs, 'tab')}
      </div>
      <div className="wb-body">
        {p.windows.map((win) => (
          <button
            key={win.id}
            className={win.wid === null ? 'tr wb-win closed' : 'tr wb-win'}
            onClick={() =>
              win.wid !== null
                ? post({ type: 'focus', wid: win.wid, space: win.space })
                : post({ type: 'reopen', bundle_id: win.bundle_id, pointer: win.pointer })
            }
            title={win.wid === null ? 'Reopen' : 'Show'}
          >
            <span className="k wb-app">{win.app}</span>
            <span className="ws-name">{win.title}</span>
            <span className={win.mode === 'bar' ? 'v' : 'k'}>{modeLabel(win.mode)}</span>
          </button>
        ))}
        {p.tasks.map((t) => (
          <div key={t.id} className="tr wb-todo">
            <button className="k ws-x" aria-label={`Done: ${t.title}`} onClick={() => p.onDone(t)}>
              ○
            </button>
            <span className="ws-name">
              <DueLine title={t.title} due={t.due} />
            </span>
            <span className="k">{taskMeta({ box: null, minutes: t.minutes })}</span>
          </div>
        ))}
        {p.windows.length === 0 && p.tasks.length === 0 ? (
          <div className="k wb-empty">Empty · drag a window row onto it on the Map, or add a to do</div>
        ) : null}
      </div>
      <label className="todo-add wb-add">
        <span className="v">+</span>
        <input
          ref={p.inputRef}
          value={p.draft}
          placeholder="Add a to do   Pset 8 fri  60m"
          onChange={(e) => p.onDraft(e.target.value)}
          onKeyDown={fieldKeys(p.onAdd, () => p.onDraft(''))}
          aria-label={`Add a to do to ${w.name}`}
        />
      </label>
      <div className="wb-corner" onPointerDown={drag('size')} title="Drag to resize" aria-hidden="true">
        ◢
      </div>
    </div>
  )
}
