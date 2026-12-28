// Workspaces, All (0.19): every workspace next to the others. The city on top has one block for each, on one memory scale;
// the table under it has a column for each, lined up with its block, and marks the most in every row that counts something.

import { useMemo, useState, type ReactNode } from 'react'
import { useSmall } from '../../kit/useSmall'
import type { Hub, Ws } from '../../kit/hub'
import { aboutOpen, guessTitle } from '../../kit/memory'
import { STATUS_WORD, count } from '../../kit/rules'
import { isLate, lengthMin } from '../../kit/todo'
import type { Demo } from '../../useDemo'
import { duration, liveGb } from './levels'
import { waiting } from './live'
import { Seg } from './parts'
import { Skyline } from './Street'

export type Facts = { ws: Ws; gb: number; guess: string; open: number; todos: number; min: number; urgent: number; first: Ws['todos'][number] | null; tabs: number }
export function factsOf(ws: Ws): Facts {
  const todos = ws.todos.filter((t) => !t.done)
  return {
    ws,
    gb: liveGb(ws.windows),
    guess: aboutOpen(ws.windows),
    open: ws.windows.filter((w) => w.status === 'open').length,
    todos: todos.length,
    min: todos.reduce((n, t) => n + lengthMin(t.length), 0),
    urgent: todos.filter((t) => t.urgent || isLate(t)).length,
    first: todos.find(isLate) ?? todos.find((t) => t.urgent) ?? todos[0] ?? null,
    tabs: ws.tabs.length,
  }
}

const SORTS = [
  { id: 'own', label: 'My order' },
  { id: 'gb', label: 'Memory' },
  { id: 'min', label: 'Work left' },
  { id: 'tabs', label: 'Tabs' },
] as const
export type SortBy = (typeof SORTS)[number]['id']
/** Most first; equal ones keep my order. */
export const sortFacts = (list: Facts[], by: SortBy) => (by === 'own' ? list : [...list].sort((a, b) => b[by] - a[by] || (by === 'min' ? b.todos - a.todos : 0)))

const LABELS = 112

export function AllWorkspaces({ d, hub, onPick }: { d: Demo; hub: Hub; onPick: (id: string) => void }) {
  const [by, setBy] = useState<SortBy>('own')
  const small = useSmall()
  const facts = useMemo(() => sortFacts(hub.workspaces.map(factsOf), by), [hub.workspaces, by])
  const list = useMemo(() => facts.map((f) => f.ws), [facts])
  const most = (k: 'gb' | 'open' | 'min' | 'tabs') => Math.max(0, ...facts.map((f) => f[k]))
  const top = { gb: most('gb'), open: most('open'), min: most('min'), tabs: most('tabs') }
  const sum = (k: 'gb' | 'open' | 'todos' | 'tabs') => facts.reduce((n, f) => n + f[k], 0)
  const guess = aboutOpen(list.flatMap((w) => w.windows))
  const row = (label: string, cell: (f: Facts) => ReactNode, best?: (f: Facts) => boolean) => (
    <div className="pt-cmp-row" role="row" key={label}>
      <span className="pt-cmp-label" role="rowheader">
        {label}
      </span>
      {facts.map((f) => (
        <div key={f.ws.id} role="cell" className="pt-cmp-cell" data-ws={f.ws.id} data-most={(facts.length > 1 && best?.(f)) || undefined}>
          <span className="pt-cmp-who" aria-hidden>
            {f.ws.name}
          </span>
          {cell(f)}
        </div>
      ))}
    </div>
  )
  const meter = (v: number, of: number) => (
    <i className="pt-cmp-bar" aria-hidden>
      <b style={{ width: `${of ? (v / of) * 100 : 0}%` }} />
    </i>
  )
  if (!list.length) return <p className="pt-quiet">{waiting(d, 'workspaces') ?? 'No workspaces yet.'}</p>
  return (
    <div className="pt-all">
      <div className="pt-all-head">
        <p>
          {count(list.length, 'workspace')}: {guess}
          {Math.round(sum('gb') * 100) / 100} GB live in {count(sum('open'), 'open window')}, {count(sum('todos'), 'to do')}, {count(sum('tabs'), 'saved tab')}
        </p>
        <Seg label="Order" value={by} options={[...SORTS]} onPick={setBy} />
      </div>
      <div className="pt-all-scroll pt-scroll" style={{ '--n': list.length } as React.CSSProperties}>
        <div className="pt-all-sky">
          <Skyline list={list} left={small ? 0 : LABELS} onOpen={hub.openWindow} />
        </div>
        <div className="pt-cmp" role="table" aria-label="Workspaces compared">
          {row('Workspace', (f) => (
            <button type="button" className="pt-cmp-name" onClick={() => onPick(f.ws.id)} title={`Open ${f.ws.name}`}>
              <b>{f.ws.name}</b>
              <span>{f.ws.word}</span>
            </button>
          ))}
          {row(
            'Live memory',
            (f) => (
              <>
                <span className="pt-cmp-v" title={guessTitle(f.guess)}>
                  {f.guess}
                  {f.gb} GB
                </span>
                {meter(f.gb, top.gb)}
              </>
            ),
            (f) => f.gb > 0 && f.gb === top.gb,
          )}
          {row(
            'Windows',
            (f) => (
              <>
                <span className="pt-cmp-v">
                  {f.open} of {f.ws.windows.length} open
                </span>
                <span className="pt-cmp-wins">
                  {f.ws.windows.slice(0, 12).map((w) => (
                    <button key={w.key} type="button" data-status={w.status} aria-label={`${w.title}, ${STATUS_WORD[w.status]}`} title={`${w.title}, ${w.app}, ${STATUS_WORD[w.status].toLowerCase()}`} onClick={() => hub.openWindow(w)} />
                  ))}
                </span>
              </>
            ),
            (f) => f.open > 0 && f.open === top.open,
          )}
          {row(
            'Work left',
            (f) => (
              <>
                <span className="pt-cmp-v">
                  {f.todos ? `${count(f.todos, 'to do')}${f.min ? `, ${duration(f.min)}` : ''}` : 'None'}
                  {f.urgent > 0 && <b className="pt-hotb">{f.urgent} urgent</b>}
                </span>
                {meter(f.min, top.min)}
              </>
            ),
            (f) => f.min > 0 && f.min === top.min,
          )}
          {row('Do first', (f) =>
            f.first ? (
              <span className="pt-cmp-first">
                <span>{f.first.text}</span>
                <span className="pt-num">{f.first.when}</span>
              </span>
            ) : (
              <span className="pt-dim">Nothing open</span>
            ),
          )}
          {row(
            'Saved tabs',
            (f) => (
              <>
                <span className="pt-cmp-v">{f.tabs || 'None'}</span>
                {meter(f.tabs, top.tabs)}
              </>
            ),
            (f) => f.tabs > 0 && f.tabs === top.tabs,
          )}
          {row('Left off', (f) => (
            <span className={f.ws.leftOff ? 'pt-cmp-note' : 'pt-dim'}>{f.ws.leftOff || 'No note yet.'}</span>
          ))}
        </div>
      </div>
    </div>
  )
}
