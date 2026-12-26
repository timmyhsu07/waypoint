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
  cyber: ([, ink, hi, two]) => (
    <>
      {[35, 43, 52, 63, 71, 79, 89, 97].map((x, i) => <R key={x} x={x} y={i ? 11 : 10} w={i ? 5 : 6} h={i ? 1 : 3} f={i ? ink : hi} />)}
      <path d="M3 14.500H141" stroke={ink} opacity={0.6} />
      <R x={3} y={17} w={29} h={75} s={hi} r={1.4} />
      <path d="M8 31a10 10 0 0 1 20 0ZM8 33h20M10 35h16M13 37h10" fill={hi} stroke={hi} strokeWidth={0.6} />
      {lines(9, 44, [14, 9], 2.4, ink)}
      <R x={7} y={76} w={25} h={2.6} f={hi} />
      {[[37, 18, 32], [71, 21, 28], [105, 21, 28], [37, 56, 22], [71, 56, 19]].map(([x, y, h], i) => (
        <g key={i}>
          <R x={x} y={y} w={32} h={h} s={i ? two : hi} r={1} />
          <R x={x} y={y} w={32} h={3} f={i ? two : hi} />
          <R x={x} y={y + 3} w={2.4} h={h * 0.6} f={i ? two : hi} />
          {lines(x + 5, y + 7, [20, 24, 18, 22].slice(0, h > 25 ? 4 : 3), 4, ink)}
        </g>
      ))}
      <path d="M32 53H121M53 50V56M87 49V56" stroke={hi} />
      <R x={0} y={93} w={23} h={5} f={hi} />
    </>
  ),
  cyber_code: ([, ink, hi, two]) => (
    <>
      {[41, 48, 55, 64, 71, 78, 86, 93].map((x, i) => <g key={x}>{i === 0 && <R x={x - 1.4} y={6.6} w={7} h={3} s={hi} r={1} />}<R x={x} y={7.700} w={4} h={0.9} f={i ? ink : hi} /></g>)}
      <R x={3} y={12} w={31} h={76} s={ink} r={2} />
      <R x={7} y={24} w={16} h={5} f={ink} />
      {[8, 12, 15, 17, 18, 18, 17, 15, 12].map((w, i) => <R key={i} x={18 - w / 2} y={38 + i * 2.4} w={w} h={1.700} f={i > 5 ? two : ink} />)}
      {[[37, 13, hi], [71, 13, two], [105, 13, ink], [37, 53, ink], [71, 53, hi]].map(([x, y, s], i) => (
        <g key={i}>
          <R x={x as number} y={y as number} w={32} h={i < 3 ? 22 : 18} s={s as string} />
          {lines((x as number) + 4, (y as number) + 4, [18, 22, 17, 24].slice(0, i < 3 ? 4 : 3), 4, i % 2 ? ink : two)}
        </g>
      ))}
      <path d="M34 38H64V35M34 40.500H98V35M34 43H130V35" stroke={two} fill="none" />
      <R x={3} y={90} w={134} h={4} s={ink} r={1.4} />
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
