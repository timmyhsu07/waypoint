// Sigil brutalism: the thorn density the Customize panel sets, read by every sigil frame.
import { createContext } from 'react'
import type { Density } from './sigil'

export const DensityContext = createContext<Density>('sparse')
