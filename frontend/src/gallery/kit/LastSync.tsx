// Y3 (0.19): a page says when its data last came, with a link to the Sync page; the buttons are there.

import type { Demo } from '../useDemo'
import { openSync, syncedText, type SyncId } from './sync'

export function LastSync({ d, id, className }: { d: Demo; id: SyncId; /** The design's own link. */ className: string }) {
  return (
    <span className="last-sync">
      {syncedText(d.view.sync.rows.find((r) => r.id === id))}{' '}
      <button type="button" className={className} title="Open the Sync page" onClick={openSync}>Sync</button>
    </span>
  )
}
