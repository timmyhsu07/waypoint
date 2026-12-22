// Cyber wave: the VHS tear a value gets when it changes.
import { useEffect, useRef, useState, type ReactNode } from 'react'

/** Plays a short horizontal tear when `value` changes (never on first draw, never for reduced motion). */
export function Tear({ value, className, children }: { value: string | number | boolean; className?: string; children: ReactNode }) {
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
    <span key={n} className={`${className ?? ''}${n ? ' cw-tear' : ''}`}>
      {children}
    </span>
  )
}
