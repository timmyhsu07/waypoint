// Control's "Neon city" for the drawings: signs, traffic and skylines (elevation.ts), or none.

import { createContext } from 'react'

/** `motion`: whether anything in it moves. */
export const City = createContext<{ on: boolean; motion?: boolean }>({ on: false })
