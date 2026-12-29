// A design's Map drawn small, in one theme's colors. The panels a click can turn off are left out (PLACES has them).

import type { ReactNode } from 'react'
import type { StyleId } from '../../styles/styles'

type C = [string, string, string, string]
const R = ({ x, y, w, h, s, f = 'none', r = 0 }: { x: number; y: number; w: number; h: number; s?: string; f?: string; r?: number }) => <rect x={x} y={y} width={w} height={h} rx={r} stroke={s} fill={f} />
const lines = (x: number, y: number, ws: number[], gap: number, f: string) => ws.map((w, i) => <rect key={i} x={x} y={y + i * gap} width={w} height={0.9} fill={f} />)
/** A block of the wireframe city: its ground point, half width and height. */
const block = (x: number, y: number, a: number, h: number, s: string, key: number, lit = false) => (
  <g key={key} stroke={s} fill="none">
    <path fill={lit ? s : 'none'} fillOpacity={0.25} d={`M${x - a} ${y - h}l${a} ${-a / 2}l${a} ${a / 2}v${h}l${-a} ${a / 2}l${-a} ${-a / 2}Z`} />
    <path d={`M${x - a} ${y - h}l${a} ${a / 2}l${a} ${-a / 2}M${x} ${y - h + a / 2}v${h}`} />
  </g>
)

const DRAW: Partial<Record<StyleId, (c: C) => ReactNode>> = {
  code_editor: ([, ink, hi, two]) => (
    <>
      <path d="M0 4H144M25 4V95M25 8H144M98 8V79M25 79H144M0 95H144" stroke={ink} opacity={0.35} />
      <R x={0} y={12} w={25} h={2.4} f={ink} />
      {lines(4, 17, [12, 14, 11, 15, 13], 2.6, ink)}
      {lines(4, 34, [13, 14, 16, 13], 2.8, two)}
      {[[31, 13], [66, 13], [48, 32], [31, 51], [66, 51]].map(([x, y], i) => (
        <g key={i}>
          <R x={x} y={y} w={27} h={13} s={i === 2 ? hi : i % 2 ? two : ink} />
          {lines(x + 3, y + 3.4, [17, 13, 15], 2.8, ink)}
        </g>
      ))}
      <path d="M44 26V38H48M79 26V38H75M44 51V41H48M79 51V41H75" stroke={ink} fill="none" />
    </>
  ),
  wireframe: ([, ink, hi, two]) => (
    <>
      {[30, 36.5, 43, 49.5, 56, 62.5, 69, 75.5].map((x, i) => <R key={x} x={x + 20} y={3} w={5.6} h={3.6} s={ink} f={i === 0 ? ink : 'none'} />)}
      <path d="M3 17H98M3 11V17M98 11V17" stroke={ink} />
      <path d="M54 32L92 54L54 76L16 54Z" stroke={ink} opacity={0.4} fill="none" />
      {[[54, 44, 5, 17, hi, 1], [64, 47, 4, 12, hi, 1], [74, 52, 5, 16, two, 0], [40, 49, 4, 9, ink, 0], [30, 54, 5, 12, two, 0], [54, 58, 5, 14, hi, 0], [68, 62, 4, 8, ink, 0], [42, 64, 5, 9, two, 0], [55, 71, 5, 13, ink, 0]].map(([x, y, a, h, s, l], i) => block(x as number, y as number, a as number, h as number, s as string, i, !!l))}
      <R x={103} y={12} w={38} h={26} s={hi} />
      {lines(106, 20, [32, 32, 32, 26], 4, ink)}
      <path d="M3 78H141" stroke={ink} />
      {[3, 19, 35, 51, 67].map((x, i) => <path key={x} d={`M${x} 90V80.5h5l1.6 2h6.400V90Z`} stroke={ink} fill={i === 0 ? ink : 'none'} />)}
      <R x={86} y={80.5} w={42} h={12} s={ink} />
    </>
  ),
  exchange: ([, ink, hi, two]) => (
    <>
      <path d="M0 4.6H144M0 91H144M0 94.500H144M28.8 4.6V86M28.8 33H144M28.8 46H144M67 4.6V33M105.5 4.6V33M86 46V86M0 86H144" stroke={ink} opacity={0.45} />
      <R x={39} y={0} w={9} h={4.6} f={hi} />
      {[30, 50, 60, 70, 80].map((x) => <R key={x} x={x} y={2} w={5} h={0.9} f={ink} />)}
      <path d="M2 9h15v5H2Z" fill={two} />
      {[7, 11, 13, 14, 14, 13].map((w, i) => <path key={i} d={`M${16 - w / 1.4} ${20 + i * 2.6}H${16 + w / 1.4}`} stroke={two} strokeWidth={1.4} strokeDasharray="1.2 0.8" />)}
      {[0, 1, 2].map((i) => <path key={i} d={`M3 ${38 + i * 2.6}H27`} stroke={ink} strokeDasharray="1 2.5" />)}
      {lines(3, 47, [20, 17, 22, 14], 3.4, ink)}
      {[[29, 5], [67.5, 5], [106, 5], [29, 46.5], [86.5, 46.5]].map(([x, y], i) => (
        <g key={i}>
          <R x={x} y={y} w={i < 3 ? 38 : 57} h={0.9} f={i % 2 ? two : hi} />
          <R x={x + 3} y={y + 3.4} w={13} h={2.6} f={i % 2 ? two : hi} />
          {lines(x + 3, y + 9, [24, 19, 26, 21], 3.6, ink)}
        </g>
      ))}
      {[[34, 36, 48], [34, 39, 76], [34, 42, 58]].map(([x, y, to], i) => <path key={y} d={`M28.8 ${y}H${to}V${i ? 46 : 33}`} stroke={i % 2 ? two : hi} data-x={x} />)}
      <R x={0} y={94.5} w={13} h={3.5} f={two} />
    </>
  ),
}

export function Sketch({ style, colors, children }: { style: StyleId; colors: C; children?: ReactNode }) {
  return (
    <svg viewBox="0 0 144 98" aria-hidden fill="none" strokeWidth={0.7} style={{ background: colors[0] }}>
      {DRAW[style]?.(colors)}
      {children}
    </svg>
  )
}
