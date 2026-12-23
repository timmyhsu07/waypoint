// Cyber mono: the short tape tear a value gets when it changes.
import { useEffect, useRef, useState, type ReactNode } from 'react'

/** Plays a short horizontal tear when `value` changes (never on first draw, never for reduced motion). */
export function Tear({ value, className, children }: { value: string | number | boolean; className?: string; children: ReactNode }) {
  const last = useRef(value)
  const [n, setN] = useState(0)
  useEffect(() => {
    if (last.current === value) return
    last.current = value
    setN((x) => x + 1)
  }, [value])
  return (
    <span key={n} className={`${className ?? ''}${n ? ' cm-tear' : ''}`}>
      {children}
    </span>
  )
}
