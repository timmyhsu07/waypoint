// Cybersigil: how thorny the frames are, set from Customize.
import { createContext } from 'react'
import type { Density } from './sigil'

export const DensityContext = createContext<Density>('sparse')
