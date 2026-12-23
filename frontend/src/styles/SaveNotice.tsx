// 0.12: says that a style, theme or look change is applied but not saved. It sits outside every design, takes no
// focus and never shows the value.

import { useSyncExternalStore, type KeyboardEvent } from 'react'
import type { Saves } from './useStyle'
import './SaveNotice.css'

/** Enter and Space press the notice's buttons, not a design's global keys. */
const keep = (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ' ') e.stopPropagation()
}

export default function SaveNotice({ saves }: { saves: Saves }) {
  const { show, retrying } = useSyncExternalStore(saves.subscribe, saves.view)
  // The status region stays mounted, so a screen reader hears the text appear.
  return (
    <div className="save-notice" role="status" onKeyDown={keep}>
      {show && (
        <>
          <span>Applied for this session</span>
          {/* aria-disabled, not disabled: the button keeps the keyboard focus while it saves. */}
          <button type="button" aria-disabled={retrying} onClick={saves.retry}>
            {retrying ? 'Saving…' : 'Retry'}
          </button>
          <button type="button" onClick={saves.dismiss}>
            Dismiss
          </button>
        </>
      )}
    </div>
  )
}
