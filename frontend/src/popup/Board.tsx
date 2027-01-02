// The popup's box looks (0.21), while nothing is typed: Boxes and Columns. They only draw; the palette
// has the rows, the selection and the keys. A window's square is filled when it is open.

import { useEffect, useRef, type ReactNode } from 'react'
import type { Action } from '../providers/types'
import { CELL_ROWS, cellRows, type BoardData, type BoxId, type Box, type Entry, type WinEntry } from './rows'
import type { PopupLook } from './looks'
import { Song, type SongControl } from './Song'

type Props = {
  look: PopupLook
  data: BoardData
  at: BoxId
  current?: Entry
  actions: Action[]
  song: SongControl
  onPick: (key: string) => void
  onSelect: (key: string) => void
  onRun: (a: Action) => void
  /** 0.22: the box a dragged window is over; null while nothing is dragged. */
  drag: { over: BoxId | null } | null
  onSort: () => void
  onToggle: (id: BoxId, key: string) => void
}

const gb = (x: number) => (x >= 0.05 ? `${x.toFixed(1)} GB` : '')
const word = (w: WinEntry) => (w.row.mode === 'bar' ? 'Open' : w.row.mode === 'closed' ? 'Closed' : 'Hidden')
const nameOf = (w: WinEntry) => w.row.title.trim() || w.row.app

export default function Board(p: Props) {
  const { look, data, at, current, song } = p
  const root = useRef<HTMLDivElement>(null)
  const key = current?.item.key
  useEffect(() => {
    root.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' })
  }, [key, at])

  const row = (e: Entry, cls: string, body: ReactNode, opts: { ws?: string; select?: boolean; off?: boolean; drop?: BoxId } = {}) => (
    <button
      key={e.item.key} type="button" role="option" tabIndex={-1} className={cls} data-k={e.item.key} data-ws={opts.ws} data-off={opts.off || undefined}
      data-drop={opts.drop} data-over={(opts.drop !== undefined && p.drag?.over === opts.drop) || undefined}
      aria-selected={e.item.key === key} title={e.item.title}
      onMouseDown={(ev) => ev.preventDefault()} onClick={() => (opts.select ? p.onSelect : p.onPick)(e.item.key)}
    >
      {body}
    </button>
  )
  const win = (w: WinEntry) => row(w, 'pb-win', <><i aria-hidden="true" /><b>{nameOf(w)}</b><span>{w.row.app}</span></>, { off: w.row.mode !== 'bar' })
  const todo = (t: Entry) => row(t, 'pb-todo', <><i aria-hidden="true" /><b>{t.item.title}</b><span>{t.item.sub}</span></>)
  const commands = <div className="pb-cmds">{data.commands.map((c) => row(c, 'pb-cmd', c.item.title))}</div>
  const box = data.boxes.find((b) => b.id === at)
  const over = (id: BoxId) => p.drag?.over === id || undefined
  // While a window is dragged, Unsorted can be dropped on even when it is empty and has no place of its own.
  const spare = p.drag !== null && !data.boxes.some((b) => b.id === 'unsorted')
  const sort = (n: number) => <button type="button" className="pb-sort" tabIndex={-1} title="Sort these one after another, ⌘S" onMouseDown={(e) => e.preventDefault()} onClick={p.onSort}>Sort {n} <kbd>⌘S</kbd></button>
  const wrap = (body: ReactNode) => <div ref={root} className={`pb-board pb-${look}`} role="listbox" aria-label="Boxes and windows">{body}</div>

  if (look === 'boxes') {
    const left = 3 - (data.boxes.length % 3)
    const cell = (b: Box) => {
      const rows = cellRows(b)
      return (
        <section key={b.id} className="pb-cell" data-ws={b.ws} data-drop={b.id} data-over={over(b.id)} aria-label={b.name}>
          <div className="pb-top">
            {row(b.head, 'pb-head', <><b>{b.name}</b><span>{b.wins.length ? `${b.open} of ${b.wins.length} open` : 'Empty'}</span>{b.gb >= 0.05 ? <span>{gb(b.gb)}</span> : null}{b.head.item.hint ? <kbd>{b.head.item.hint}</kbd> : null}</>)}
            {b.id === 'unsorted' ? sort(b.wins.length) : null}
          </div>
          <div className="pb-windows">{rows.map((w) => win(w))}</div>
          {b.wins.length > CELL_ROWS + 1 && (
            <button type="button" className="pb-more" aria-expanded={b.expanded}
              onMouseDown={e => e.preventDefault()}
              onClick={e => {
                const button = e.currentTarget
                p.onToggle(b.id, b.wins[b.expanded ? CELL_ROWS - 1 : CELL_ROWS].item.key)
                requestAnimationFrame(() => button.scrollIntoView?.({ block: 'nearest' }))
              }}>
              {b.expanded ? 'Show less' : `${b.wins.length - rows.length} more inside`}
            </button>
          )}
        </section>
      )
    }
    return wrap(<>
      {data.boxes.map(cell)}
      <section className="pb-cell pb-tail" data-span={left} style={{ gridColumn: `span ${left}` }} aria-label="Song and commands"><Song song={song} />{commands}{spare ? <p className="pb-spare" data-drop="unsorted" data-over={over('unsorted')}>Unsorted</p> : null}</section>
    </>)
  }

  const t = box?.todos.find((x) => x.item.key === key)
  const w = data.boxes.flatMap((b) => b.wins).find((x) => x.item.key === key)
  return wrap(<>
    <div className="pb-col">
      {data.boxes.map((b) => row(b.head, 'pb-side', <><b>{b.name}</b><span>{b.wins.length || ''}</span>{b.head.item.hint ? <kbd>{b.head.item.hint}</kbd> : null}</>, { ws: b.ws, select: true, drop: b.id }))}
      {spare ? <p className="pb-side" data-drop="unsorted" data-over={over('unsorted')}><b>Unsorted</b></p> : null}
    </div>
    <div className="pb-col" data-ws={box?.ws}>
      <p className="pb-title"><b>{box?.name}</b><span>{box?.wins.length ? `${box.open} of ${box.wins.length} open` : ''}</span>{box && box.gb >= 0.05 ? <span>{gb(box.gb)}</span> : null}{box?.id === 'unsorted' ? sort(box.wins.length) : null}</p>
      {box?.wins.map((x) => win(x))}
      {box && !box.wins.length ? <p className="pb-none">No windows in {box.name}. Drag one here, or pick one and press {box.head.item.hint ?? '⌘K'}.</p> : null}
      {box?.todos.length ? <p className="pb-title"><b>To do</b><span>{box.todos.length}</span></p> : null}
      {box?.todos.map(todo)}
    </div>
    <div className="pb-col pb-info">
      <div>
        <p className="pb-what"><b>{w ? nameOf(w) : (t?.item.title ?? box?.name)}</b></p>
        <dl>
          {(w
            ? [['App', w.row.app], ['State', `${word(w)}${w.row.locked ? ', locked' : ''}`], ['Space', w.row.space_index == null ? '' : String(w.row.space_index)], ['Memory', w.row.mem_mb ? `${Math.round(w.row.mem_mb)} MB` : '']]
            : t
              ? [['To do in', box?.name ?? ''], ['Due', t.item.sub ?? '']]
              : [['Windows', String(box?.wins.length ?? 0)], ['Open', String(box?.open ?? 0)], ['To dos', String(box?.todos.length ?? 0)], ['Memory', gb(box?.gb ?? 0)]]
          ).map(([k, v]) => (v ? <div key={k}><dt>{k}</dt><dd>{v}</dd></div> : null))}
        </dl>
        <div className="pb-acts">
          {p.actions.map((a) => (
            <button key={a.id} type="button" tabIndex={-1} disabled={!!a.disabled} title={a.disabled} onMouseDown={(e) => e.preventDefault()} onClick={() => p.onRun(a)}>{a.label}<kbd>{a.key}</kbd></button>
          ))}
        </div>
      </div>
      <Song song={song} />
    </div>
  </>)
}
