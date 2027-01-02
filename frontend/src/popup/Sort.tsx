// Sort uses the entire window inventory, independent of search and the condensed board.
import { useLayoutEffect, useRef } from 'react'
import type { WindowRow } from '../api'
import { UNSORTED, type BoxRef } from './move'
import type { BoxId } from './rows'

export type SortRun = { source: BoxRef; selected: number | null; filed: number; skipped: number[] }

export const pick = (s: SortRun, selected: number): SortRun => ({
  ...s, selected, skipped: s.skipped.filter(id => id !== selected),
})

/** Continue from the chosen row, wrapping around without moving the rows on screen. */
export function advance(s: SortRun, rows: WindowRow[], id: number, skip: boolean): SortRun {
  const at = rows.findIndex(row => row.id === id)
  const next = [...rows.slice(at + 1), ...rows.slice(0, at)].find(row => !s.skipped.includes(row.id))
  return {
    ...s,
    selected: next?.id ?? id,
    filed: s.filed + (skip ? 0 : 1),
    skipped: skip ? [...s.skipped, id] : s.skipped,
  }
}

export const undone = (s: SortRun, id: number): SortRun => ({ ...pick(s, id), filed: Math.max(0, s.filed - 1) })
export const sumUp = (s: SortRun) => `${s.filed} filed${s.skipped.length ? `, ${s.skipped.length} skipped` : ''}`

const STATE = { bar: 'Open', stored: 'Hidden', closed: 'Closed' } as Record<string, string>

type Props = {
  rows: WindowRow[]
  selected?: number
  source: BoxRef
  onBrowse: (box: BoxRef) => void
  skipped: number[]
  boxes: BoxRef[]
  onPick: (id: number) => void
  onFile: (box: BoxRef) => void
  onSkip: () => void
  onEnd: () => void
}

export function Sort({ rows, selected, source, onBrowse, skipped, boxes, onPick, onFile, onSkip, onEnd }: Props) {
  const browsing = source.id !== null
  const active = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    active.current?.scrollIntoView?.({ block: 'nearest' })
  }, [selected])
  const keep = (e: { preventDefault(): void }) => e.preventDefault()
  return (
    <div className="ps" role="group" aria-label="Sort Unsorted">
      <div className="ps-win">
        <div className="ps-keys">
          <strong title={source.name}>{source.name} · {rows.length}</strong>
          {!browsing && rows.length > 0 && <button type="button" onMouseDown={keep} onClick={onSkip}>Skip <kbd>→</kbd></button>}
          <button type="button" onMouseDown={keep} onClick={onEnd}>End <kbd>Esc</kbd></button>
        </div>
        <div className="ps-rows" role="group" aria-label={`${source.name} windows`}>
          {!rows.length && <p className="ps-empty">{browsing ? 'No windows in this box.' : 'Unsorted is empty. Click a box name to see its windows.'}</p>}
          {rows.map(row => {
            const title = row.title.trim() || row.app
            const facts = [skipped.includes(row.id) && 'Skipped', row.app, STATE[row.mode],
              row.space_index != null && row.mode !== 'closed' && `Space ${row.space_index}`].filter(Boolean).join(' · ')
            return (
              <button key={row.id} type="button" className="ps-row" aria-pressed={selected === row.id}
                ref={selected === row.id ? active : null} title={`${title} — ${facts}`} onMouseDown={keep} onClick={() => onPick(row.id)}>
                <b className="ps-name">{title}</b>
                <span className="ps-facts">{facts}</span>
              </button>
            )
          })}
        </div>
      </div>
      <div className="ps-targets">
        <strong>Browse boxes</strong>
        <div className="ps-boxes">
          {[UNSORTED, ...boxes].map((b, i) => {
            const current = source.id === b.id
            return (
              <div key={b.id ?? 'unsorted'} className="ps-category" data-ws={b.name.toLowerCase()}>
                <button type="button" className="ps-browse" aria-pressed={current}
                  title={`View ${b.name}`} onMouseDown={keep} onClick={() => onBrowse(b)}>
                  <b>{b.name}</b>
                </button>
                {!current && <button type="button" className="ps-box" aria-label={`Move to ${b.name}`}
                  disabled={selected === undefined} onMouseDown={keep} onClick={() => onFile(b)}>
                  Move {i <= 9 && <kbd>{i}</kbd>}
                </button>}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export function Rail({ boxes, over, from }: { boxes: BoxRef[]; over: BoxId | null; from: number | null }) {
  return (
    <div className="ps-rail" data-rail="" role="group" aria-label="Drop on a box">
      {boxes.map((b) => {
        const id: BoxId = b.id ?? 'unsorted'
        return (
          <div key={id} className="ps-drop" data-drop={id} data-over={over === id || undefined} data-from={b.id === from || undefined} data-ws={b.name.toLowerCase()}>
            <b>{b.name}</b>{b.id === from ? <span>is here</span> : null}
          </div>
        )
      })}
    </div>
  )
}
