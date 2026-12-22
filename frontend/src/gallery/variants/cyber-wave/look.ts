// Cyber wave: the chosen look, for the canvases that must repaint when it changes.
import { createContext } from 'react'
import type { Settings } from './settings'

export const LookContext = createContext<Settings | null>(null)
