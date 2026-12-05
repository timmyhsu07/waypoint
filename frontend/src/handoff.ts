// C6, B4: hand off to Chrome. Once the extension says the Gmail thread or Google Calendar is showing, the
// app records the hand-off (the next show returns to the page, without the palette) and Hammerspoon
// activates Chrome, which moves macOS to that tab's window and hides Waypoint. A refusal throws its reason
// and nothing else happens.

import { CHROME } from './actions'
import { post as shellPost, type ShellMessage } from './shell'
import { emit as uiEmit, type UiEvent } from './ui'

type Deps = { post: (m: ShellMessage) => void; emit: (e: UiEvent) => void }

export async function handOff(
  open: () => Promise<unknown>,
  status: string,
  deps: Deps = { post: shellPost, emit: uiEmit },
): Promise<void> {
  await open()
  deps.emit({ type: 'handoff', status })
  deps.post({ type: 'activate', bundle_id: CHROME })
}
