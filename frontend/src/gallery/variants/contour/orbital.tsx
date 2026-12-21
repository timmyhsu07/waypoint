// Contour, Orbital HUD: the same instrument and screens in the app's Orbital theme (amber frame on violet-black,
// green, red and blue as accents, each workspace's own color on its summit).
import type { VariantProps } from '../../types'
import { ContourApp } from './App'

export default function ContourOrbital(props: VariantProps) {
  return <ContourApp {...props} look="orbital" />
}
