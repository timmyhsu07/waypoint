// The second click does it. What can't be undone asks first, in place: the button turns into the question for a moment.

import { useEffect, useState } from 'react'

export const ASK_MS = 4000
/** Whether the button asks now, and its click. The question goes away by itself, or when the button loses the focus. */
export function useAsk(onYes: () => void): { armed: boolean; ask: () => void; calm: () => void } {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = window.setTimeout(() => setArmed(false), ASK_MS)
    return () => window.clearTimeout(t)
  }, [armed])
  return {
    armed,
    ask: () => {
      if (armed) onYes()
      setArmed(!armed)
    },
    calm: () => setArmed(false),
  }
}
