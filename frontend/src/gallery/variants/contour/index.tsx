// Contour: Topographic's land drawn only as contour lines, inside Abstract's instrument frame (white on black).
import type { VariantProps } from '../../types'
import { ContourApp } from './App'

export default function Contour(props: VariantProps) {
  return <ContourApp {...props} look="abstract" />
}
