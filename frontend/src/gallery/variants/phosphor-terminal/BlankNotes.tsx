// Notes: one blank page, notes.md, in a window of its own. Nothing stands beside it. The old notes are NotesPage.tsx.

import { useMemo } from 'react'
import type { Hub } from '../../kit/hub'
import { painter, PLAIN_INKS } from '../../kit/inks'
import { Pad } from '../../kit/Pad'
import { useBlank } from '../../kit/useBlank'
import type { Demo } from '../../useDemo'
import { waiting } from './live'

const flat = (theme: string) => painter(theme, { go: 'var(--head)', dim: 'var(--dim)', hot: 'var(--hot)' })

export function BlankNotes({ d, hub, theme }: { d: Demo; hub: Hub; theme: string }) {
  const { blank, v } = hub
  const b = useBlank({ page: blank, now: v.now, save: hub.savePage, flush: hub.flushNotes, reload: () => hub.reloadPage(blank.id), keep: () => hub.keepMine(blank.id) })
  const paint = useMemo(() => flat(theme), [theme])
  return (
    <div className="pt-blank">
      <header>
        <h1>Notes</h1>
        <button type="button" className="pt-btn" data-main disabled={!b.ready} onClick={b.insert}>
          Add template
        </button>
        <span className="pt-dim" role="status">{b.ready ? b.says : ''}</span>
        {b.retry && (
          <button type="button" className="pt-btn" onClick={b.retry}>
            Retry
          </button>
        )}
        <span className="pt-gap" />
        <span className="pt-dim">{b.items}</span>
      </header>
      <article className="pt-window">
        {b.conflict && (
          <div className="pt-outside">
            <span>The file was changed outside Waypoint.</span>
            <button type="button" className="pt-btn" onClick={() => hub.reloadPage(blank.id)}>
              Reload
            </button>
            <button type="button" className="pt-btn" onClick={() => hub.keepMine(blank.id)}>
              Keep mine
            </button>
          </div>
        )}
        {b.ready ? <Pad key={b.open} {...b.pad} inks={PLAIN_INKS} paint={paint} sign={{ still: true }} /> : <p className="pt-quiet">{waiting(d, 'notes') ?? 'Loading…'}</p>}
      </article>
    </div>
  )
}
