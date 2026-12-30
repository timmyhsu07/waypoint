// The popup's box looks (0.21), while nothing is typed: Boxes, Columns, One box and Recent. They only draw; the palette
// has the rows, the selection and the keys. A window's square is filled when it is open.

import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Action } from '../providers/types'
import { cellRows, type At, type BoardData, type Box, type Entry, type WinEntry } from './board'
import type { PopupLook } from './looks'
import { Song, type SongControl } from './Song'

type Props = {
  look: PopupLook
  data: BoardData
  at: At
  current?: Entry
  actions: Action[]
  song: SongControl
  onPick: (key: string) => void
  onSelect: (key: string) => void
  onAt: (at: At) => void
  onRun: (a: Action) => void
}

const n = (x: number, one: string) => `${x} ${one}${x === 1 ? '' : 's'}`
const gb = (x: number) => (x >= 0.05 ? `${x.toFixed(1)} GB` : '')
const word = (w: WinEntry) => (w.row.mode === 'bar' ? 'Open' : w.row.mode === 'closed' ? 'Closed' : 'Hidden')
const nameOf = (w: WinEntry) => w.row.title.trim() || w.row.app
const place = (w: WinEntry) => (w.row.mode !== 'bar' ? word(w) : w.row.space_index == null ? 'Open' : `Space ${w.row.space_index}`)

export default function Board(p: Props) {
  const { look, data, at, current, song } = p
  const root = useRef<HTMLDivElement>(null)
  const key = current?.item.key
  useEffect(() => {
    root.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' })
  }, [key, at])

  const row = (e: Entry, cls: string, body: ReactNode, opts: { ws?: string; select?: boolean; off?: boolean } = {}) => (
    <button
      key={e.item.key} type="button" role="option" tabIndex={-1} className={cls} data-k={e.item.key} data-ws={opts.ws} data-off={opts.off || undefined}
      aria-selected={e.item.key === key} title={e.item.title}
      onMouseDown={(ev) => ev.preventDefault()} onClick={() => (opts.select ? p.onSelect : p.onPick)(e.item.key)}
    >
      {body}
    </button>
  )
  const win = (w: WinEntry, more?: ReactNode) => row(w, 'pb-win', <><i aria-hidden="true" /><b>{nameOf(w)}</b><span>{w.row.app}</span>{more}</>, { off: w.row.mode !== 'bar' })
  const todo = (t: Entry) => row(t, 'pb-todo', <><i aria-hidden="true" /><b>{t.item.title}</b><span>{t.item.sub}</span></>)
  const wsOf = (w: WinEntry) => data.boxes.find((b) => b.id === (w.row.node_id ?? 'unsorted'))
  const commands = <div className="pb-cmds">{data.commands.map((c) => row(c, 'pb-cmd', c.item.title))}</div>
  const box = data.boxes.find((b) => b.id === at)
  const wrap = (body: ReactNode) => <div ref={root} className={`pb-board pb-${look}`} role="listbox" aria-label="Boxes and windows">{body}</div>

  if (look === 'boxes') {
    const left = 3 - (data.boxes.length % 3)
    const cell = (b: Box) => {
      const rows = cellRows(b)
      return (
        <section key={b.id} className="pb-cell" data-ws={b.ws} aria-label={b.name}>
          {row(b.head, 'pb-head', <><b>{b.name}</b><span>{b.wins.length ? `${b.open} of ${b.wins.length} open` : 'Empty'}</span>{b.gb >= 0.05 ? <span>{gb(b.gb)}</span> : null}</>)}
          {rows.map((w) => win(w))}
          {b.wins.length > rows.length ? <p className="pb-more">{b.wins.length - rows.length} more inside</p> : null}
        </section>
      )
    }
    return wrap(<>
      {data.boxes.map(cell)}
      <section className="pb-cell pb-tail" data-span={left} style={{ gridColumn: `span ${left}` }} aria-label="Song and commands"><Song song={song} />{commands}</section>
    </>)
  }

  if (look === 'columns') {
    const t = box?.todos.find((x) => x.item.key === key)
    const w = data.boxes.flatMap((b) => b.wins).find((x) => x.item.key === key)
    return wrap(<>
      <div className="pb-col">
        {data.boxes.map((b) => row(b.head, 'pb-side', <><b>{b.name}</b><span>{b.wins.length || ''}</span></>, { ws: b.ws, select: true }))}
      </div>
      <div className="pb-col" data-ws={box?.ws}>
        <p className="pb-title"><b>{box?.name}</b><span>{box?.wins.length ? `${box.open} of ${box.wins.length} open` : ''}</span>{box && box.gb >= 0.05 ? <span>{gb(box.gb)}</span> : null}</p>
        {box?.wins.map((x) => win(x))}
        {box && !box.wins.length ? <p className="pb-none">No windows in {box.name}. Pick a window, then ⌘K and Move to box.</p> : null}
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

  if (look === 'single') {
    const wins = at === 'open' ? data.recent : (box?.wins ?? [])
    const tab = (id: At, name: string, count: number, ws?: string) => (
      <button key={id} type="button" tabIndex={-1} aria-pressed={id === at} data-ws={ws} onMouseDown={(e) => e.preventDefault()} onClick={() => p.onAt(id)}>{name}<span>{count}</span></button>
    )
    return wrap(<>
      <div className="pb-tabs">{tab('open', 'Open', data.recent.length)}{data.boxes.map((b) => tab(b.id, b.name, b.wins.length, b.ws))}</div>
      <div className="pb-col">
        {wins.map((w) => win(w, <><em data-ws={wsOf(w)?.ws}>{at === 'open' ? wsOf(w)?.name : ''}</em><span>{place(w)}</span></>))}
        {!wins.length ? <p className="pb-none">{at === 'open' ? 'No open windows.' : `No windows in ${box?.name}.`}</p> : null}
      </div>
      <div className="pb-col pb-info" data-ws={box?.ws}>
        <div>
          <p className="pb-title"><b>{box ? 'To do' : 'To dos by box'}</b><span>{box?.todos.length || ''}</span></p>
          {box
            ? box.todos.map(todo)
            : data.boxes.filter((b) => b.todos.length).map((b) => <p key={b.id} className="pb-count" data-ws={b.ws}><b>{b.name}</b><span>{b.todos.length}</span></p>)}
          {box && !box.todos.length ? <p className="pb-none">Nothing to do here.</p> : null}
        </div>
        <Song song={song} />
      </div>
    </>)
  }

  return wrap(<>
    <div className="pb-col pb-info">
      <Time />
      <Song song={song} />
      {commands}
      <p className="pb-sum">{n(data.recent.length, 'open window')}<br />{gb(data.boxes.reduce((s, b) => s + b.gb, 0)) || 'Memory unknown'}</p>
    </div>
    <div className="pb-tiles">
      {data.recent.map((w) => row(w, 'pb-tile', <><span>{w.row.app}</span><b>{nameOf(w)}</b><span><em>{wsOf(w)?.name}</em>{w.row.space_index == null ? '' : `Space ${w.row.space_index}`}</span></>, { ws: wsOf(w)?.ws }))}
      {!data.recent.length ? <p className="pb-none">No open windows.</p> : null}
    </div>
    <div className="pb-strip">
      {data.boxes.map((b) => row(b.head, 'pb-chip', <><b>{b.name}</b><span>{b.wins.length ? `${b.open} of ${b.wins.length} open` : 'Empty'}</span></>, { ws: b.ws }))}
    </div>
  </>)
}

function Time() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])
  const [time, half] = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).split(' ')
  return <p className="pb-time"><b>{time}<small>{half}</small></b><span>{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span></p>
}
