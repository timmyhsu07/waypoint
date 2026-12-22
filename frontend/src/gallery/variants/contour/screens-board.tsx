// Contour: the Workspaces board. Every workspace is a card on the shared canvas (pan, zoom, fit); a card moves by
// its header, resizes by its corner (25 px snap) and keeps its place; a click selects it.

import { useBoxLine } from '../../../styles/drafts'
import { useEffect, useRef, useState } from 'react'
import type { Demo } from '../../useDemo'
import { PanZoom, startDrag } from './canvas'
import { Label } from './parts'
import { CloseForm, ChromeFacts, Internships, LeftOff, NewWorkspace, RenameDelete, SavedTabs, WsNotes, onWs } from './ws-parts'
import { jumpTo, windowsByBox, useX, type Rect } from './xstate'

const SNAP = 25
const snap = (n: number) => Math.round(n / SNAP) * SNAP
const defaultRect = (i: number): Rect => ({ x: 25 + (i % 3) * 375, y: 25 + Math.floor(i / 3) * 525, w: 350, h: 500 })

export function WsBoard({ d, embed }: { d: Demo; embed: boolean }) {
  const xa = useX()
  const { x, set } = xa
  const list = d.view.workspaceList
  const [sel, setSel] = useState<string>(d.view.workspace.id)
  const selected = list.some((w) => w.id === sel) ? sel : list[0]?.id
  const dragged = useRef(false)
  const rects = list.map((w, i) => x.cardRect[w.id] ?? defaultRect(i))

  // A focuses the selected card's add field.
  useEffect(() => {
    if (embed) return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.key.toLowerCase() !== 'a') return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (document.querySelector('.v-contour [role="dialog"]')) return
      const el = document.querySelector<HTMLInputElement>('.v-contour .ct-card[data-selected] .ct-card-add input')
      if (el) {
        e.preventDefault()
        el.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [embed])

  const fit = (w: number, h: number) => {
    const right = Math.max(...rects.map((r) => r.x + r.w)) + 25
    const bottom = Math.max(...rects.map((r) => r.y + r.h)) + 25
    const z = Math.max(0.25, Math.min(1, Math.floor(Math.min(w / right, h / bottom) * 100) / 100))
    return { x: 0, y: 0, z }
  }

  return (
    <div className="ct-board">
      <div className="ct-board-bar">
        <NewWorkspace d={d} />
      </div>
      <PanZoom view={x.boardView} onView={(boardView) => set({ boardView })} fit={fit} label="Workspaces board" keys={!embed} className="ct-boardpz">
        {list.map((w, i) => {
          const r = rects[i]
          return (
            <Card
              key={w.id}
              d={d}
              id={w.id}
              rect={r}
              zoom={x.boardView.z}
              selected={w.id === selected}
              dragged={dragged}
              onSelect={() => {
                setSel(w.id)
                const wi = d.view.workspaces.findIndex((z) => z.id === w.id)
                if (wi >= 0) d.selectWorkspace(wi)
              }}
              onRect={(next) => set((c) => ({ cardRect: { ...c.cardRect, [w.id]: next } }))}
            />
          )
        })}
      </PanZoom>
    </div>
  )
}

function Card({
  d,
  id,
  rect,
  zoom,
  selected,
  dragged,
  onSelect,
  onRect,
}: {
  d: Demo
  id: string
  rect: Rect
  zoom: number
  selected: boolean
  dragged: { current: boolean }
  onSelect: () => void
  onRect: (r: Rect) => void
}) {
  const xa = useX()
  const w = d.view.workspaceList.find((z) => z.id === id)!
  const wins = windowsByBox(d, xa.x)[id] ?? []
  const todos = (d.view.workspaces.find((z) => z.id === id)?.todos ?? []).filter((t) => !xa.x.todoGone[t.id])
  const open = todos.filter((t) => !t.done).length
  const [closing, setClosing] = useState(false)
  const [text, setText] = useBoxLine(d, 'task', id)
  const cur = useRef(rect)
  cur.current = rect

  const move = (e: React.PointerEvent) => {
    let ax = cur.current.x
    let ay = cur.current.y
    onSelect()
    startDrag(e, zoom, (dx, dy) => {
      ax += dx
      ay += dy
      onRect({ ...cur.current, x: snap(ax), y: snap(ay) })
    }, (moved) => {
      dragged.current = moved
      window.setTimeout(() => (dragged.current = false), 0)
    })
  }
  const resize = (e: React.PointerEvent) => {
    let aw = cur.current.w
    let ah = cur.current.h
    startDrag(e, zoom, (dx, dy) => {
      aw = Math.max(250, aw + dx)
      ah = Math.max(250, ah + dy)
      onRect({ ...cur.current, w: snap(aw), h: snap(ah) })
    })
  }
  const add = (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    d.addTodo(`${text.trim()} #${w.name.toLowerCase().replace(/\s+/g, '')}`)
    setText('')
  }

  return (
    <article
      className="ct-card"
      data-nopan
      data-ws={id}
      data-selected={selected || undefined}
      aria-label={w.name}
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
      onPointerDownCapture={() => !selected && onSelect()}
    >
      <header className="ct-card-head" onPointerDown={move}>
        <button type="button" className="ct-card-name" aria-pressed={selected} onClick={() => !dragged.current && onSelect()}>
          {w.name}
        </button>
        <span className="ct-state" data-state={w.word}>
          {w.word}
        </span>
      </header>
      <div className="ct-card-body">
        <p className="ct-meta ct-num">
          {wins.length} windows, {open} to dos, {w.tabs.length} saved tabs
        </p>
        <ul className="ct-sl-wins" aria-label={`${w.name} windows`}>
          {wins.map((win) => (
            <li key={win.key}>
              <button type="button" className="ct-win" data-status={win.status} onClick={() => d.live ? d.flipWindow(win.origWs, win.index) : jumpTo(d, xa, win)}>
                <span className="ct-dot" aria-hidden="true" />
                <span className="ct-win-t">
                  {win.app}: {win.title}
                </span>
                <span className="ct-win-st">{d.live ? (win.mode === 'live' ? 'Hide' : 'Focus') : win.status}</span>
              </button>
            </li>
          ))}
        </ul>
        <ul className="ct-todos">
          {todos.map((t) => (
            <li key={t.id} className="ct-todo" data-done={t.done || undefined}>
              <button type="button" className="ct-todo-main" aria-pressed={t.done} onClick={() => d.toggleTodo(t.id)}>
                <span className="ct-box" aria-hidden="true" />
                <span className="ct-todo-body">
                  <span className="ct-todo-text">{xa.x.todoEdit[t.id] ?? t.text}</span>
                </span>
                <span className="ct-sr">{t.done ? ', done' : ', open'}</span>
              </button>
            </li>
          ))}
        </ul>
        <form className="ct-add ct-card-add" onSubmit={add}>
          <label className="ct-add-row">
            <span className="ct-sr">Add a to do to {w.name}</span>
            <span className="ct-add-prompt" aria-hidden="true">+</span>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a to do" autoComplete="off" spellCheck={false} />
            <kbd aria-hidden="true">A</kbd>
          </label>
        </form>
        <div className="ct-actions">
          <button type="button" className="ct-btn is-small is-primary" onClick={() => onWs(d, id, d.openAll, ['Opened', `${w.name}: its Chrome window and windows`])}>
            Open all
          </button>
          <button type="button" className="ct-btn is-small" aria-expanded={closing} onClick={() => setClosing((c) => !c)}>
            Close…
          </button>
          <button type="button" className="ct-btn is-small" onClick={() => onWs(d, id, d.saveTabs, ['Saved', `${w.tabs.length} tabs to ${w.name}`])}>
            Save tabs
          </button>
          <button type="button" className="ct-btn is-small" onClick={() => onWs(d, id, d.addLastWindow, ['Added', `last window to ${w.name}`])}>
            Add last window
          </button>
        </div>
        {closing ? <CloseForm d={d} id={id} name={w.name} onDone={() => setClosing(false)} /> : null}
        <LeftOff d={d} id={id} />
        <ChromeFacts id={id} />
        <SavedTabs d={d} id={id} />
        <WsNotes d={d} id={id} />
        {id === 'internships' ? <Internships d={d} /> : null}
        <Label as="h3">Workspace</Label>
        <RenameDelete d={d} id={id} name={w.name} fixed={w.fixed} />
      </div>
      <span className="ct-card-grip" onPointerDown={resize} role="separator" aria-label={`Resize ${w.name}`} />
    </article>
  )
}
