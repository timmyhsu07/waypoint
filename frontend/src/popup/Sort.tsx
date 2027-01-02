// 0.22: Sort shows the windows of Unsorted one at a time beside the numbered boxes. 1 to 9 files it and goes on, the right
// arrow skips it, Esc ends. The palette has the keys; this only draws. Rail: the boxes at the right of a list, to drop on.

import type { WindowRow } from '../api'
import type { BoxRef } from './move'
import type { BoxId } from './rows'

/** What is left, how many were filed and how many skipped. */
export type SortRun = { queue: number[]; filed: number; skipped: number }

const isLeft = (row: WindowRow | undefined) => row !== undefined && row.node_id === null
/** The windows still to do: one that was closed or filed elsewhere meanwhile is passed over. */
export const leftOf = (s: SortRun, row: (id: number) => WindowRow | undefined): number[] => s.queue.filter((id) => isLeft(row(id)))
const without = (s: SortRun, id: number) => s.queue.filter((x) => x !== id)
export const filed = (s: SortRun, id: number): SortRun => ({ ...s, queue: without(s, id), filed: s.filed + 1 })
export const skipped = (s: SortRun, id: number): SortRun => ({ ...s, queue: without(s, id), skipped: s.skipped + 1 })
/** Undone: it comes up again now. Not saved: it comes up again at the end. */
export const undone = (s: SortRun, id: number): SortRun => ({ ...s, queue: [id, ...without(s, id)], filed: Math.max(0, s.filed - 1) })
export const refused = (s: SortRun, id: number): SortRun => ({ ...s, queue: [...without(s, id), id], filed: Math.max(0, s.filed - 1) })
export const sumUp = (s: SortRun) => `${s.filed} filed${s.skipped ? `, ${s.skipped} skipped` : ''}`

const STATE = { bar: 'Open', stored: 'Hidden', closed: 'Closed' } as Record<string, string>

type Props = { row: WindowRow; left: number; boxes: BoxRef[]; onFile: (box: BoxRef) => void; onSkip: () => void; onEnd: () => void }

export function Sort({ row, left, boxes, onFile, onSkip, onEnd }: Props) {
  const facts = [row.app, STATE[row.mode] ?? '', row.space_index == null || row.mode === 'closed' ? '' : `Space ${row.space_index}`].filter(Boolean)
  const keep = (e: { preventDefault(): void }) => e.preventDefault()
  return (
    <div className="ps" role="group" aria-label="Sort Unsorted">
      <div className="ps-win" aria-live="polite">
        <p className="ps-left">{left === 1 ? 'The last one' : `${left} left`}</p>
        <p className="ps-name">{row.title.trim() || row.app}</p>
        <p className="ps-facts">{facts.join(', ')}</p>
        <p className="ps-keys">
          <button type="button" tabIndex={-1} onMouseDown={keep} onClick={onSkip}>Skip <kbd>→</kbd></button>
          <button type="button" tabIndex={-1} onMouseDown={keep} onClick={onEnd}>End <kbd>Esc</kbd></button>
        </p>
      </div>
      <div className="ps-boxes">
        {boxes.map((b, i) => (
          <button key={b.id} type="button" tabIndex={-1} className="ps-box" data-ws={b.name.toLowerCase()} onMouseDown={keep} onClick={() => onFile(b)}>
            <kbd>{i < 9 ? i + 1 : ''}</kbd><b>{b.name}</b>
          </button>
        ))}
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
