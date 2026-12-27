// A short line that explains a page. One switch, Tips, takes them all away (prefs.ts).

import type { ReactNode } from 'react'
import { usePrefs } from '../../prefs'

export function Tip({ children, className }: { children: ReactNode; className?: string }) {
  return usePrefs().tips ? <span className={className}>{children}</span> : null
}
