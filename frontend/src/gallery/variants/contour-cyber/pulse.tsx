// Contour-cyber: a glowing readout. When its value changes it blooms once (300 ms), then rests; never on first
// draw, and never with reduced motion (the CSS turns the animation off).
import { useEffect, useRef, useState, type ReactNode } from 'react'

export function Readout({ value, className, children }: { value: string | number | boolean; className?: string; children: ReactNode }) {
  const first = useRef(true)
  const [n, setN] = useState(0)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    setN((x) => x + 1)
  }, [value])
  return (
    <span key={n} className={`cc-ro${n ? ' cc-bloom' : ''}${className ? ` ${className}` : ''}`}>
      {children}
    </span>
  )
}
