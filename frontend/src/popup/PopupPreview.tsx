// The popup drawn small, in the look and the color it will have: in Control and on the Settings page (0.21).

import type { ReactNode } from 'react'
import { colorsOf } from '../gallery/control/model'
import { popupColors, popupVars } from '../styles/PopupSkin'
import { STYLES, type StyleId } from '../styles/styles'
import { usePrefs } from '../prefs'
import { colorOf, lookOf, LOOKS } from './looks'

const NAMES = ['Academic', 'Internships', 'Prep', 'RealTorch', 'Research', 'Waypoint']
const hex = (v: string | undefined, or: string) => (v?.startsWith('#') ? v : or)

export function PopupPreview({ style, theme }: { style: StyleId; theme: string }) {
  const { popupLook, popupColor } = usePrefs()
  const look = lookOf(style, popupLook)
  const [s, t] = colorOf(popupColor, style, theme)
  const [from, color] = popupColors(s, t)
  const [bg, ink, bright, two] = colorsOf(from, color)
  const v = popupVars(from, color)
  const sel = hex(v['inv-bg'], bright)
  const line = hex(v.frame, ink)
  const dim = hex(v.dim, ink)
  const ws = (name: string) => hex(v[`ws-${name.toLowerCase()}`], ink)
  const bar = (x: number, y: number, w: number, fill: string, h = 3) => <rect x={x} y={y} width={w} height={h} fill={fill} />
  const word = (x: number, y: number, text: string, fill: string) => <text x={x} y={y} fill={fill}>{text}</text>
  const row = (x: number, y: number, w: number, on: boolean, n: number) => (
    <g key={`${x} ${y}`}>
      {on && <rect x={x} y={y - 4} width={w} height={11} fill={sel} />}
      {bar(x + 8, y, 3, on ? bg : ink)}
      {bar(x + 15, y, w * (n % 2 ? 0.42 : 0.3), on ? bg : dim)}
      {bar(x + w - 26, y, 18, on ? bg : dim)}
    </g>
  )
  const song = (x: number, y: number, w: number) => (
    <g>
      {bar(x, y, w * 0.45, bright)}
      {bar(x, y + 8, w, dim, 1.5)}
      {bar(x, y + 8, w * 0.4, sel, 1.5)}
      {[0, 1, 2].map((i) => <rect key={i} x={x + i * 15} y={y + 14} width={12} height={9} fill="none" stroke={line} />)}
      <path fill={bright} d={`M${x + 8} ${y + 16}v5l-4-2.5zM${x + 19.5} ${y + 16}v5l4-2.5zM${x + 34} ${y + 16}v5l4-2.5z`} />
    </g>
  )
  const DRAW: Record<typeof look, ReactNode> = {
    list: (
      <>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <g key={i}>
            {i === 5 && <rect x={0} y={74} width={300} height={13} fill={sel} />}
            {i === 0 || i === 3 ? <>{word(20, 24 + i * 13, i ? '// windows' : '// boxes', dim)}<path d={`M78 ${21 + i * 13}H288`} stroke={line} /></> : (
              <>
                {bar(20, 19 + i * 13 - (i === 5 ? 1 : 0), 26, i === 5 ? bg : two)}
                {bar(62, 19 + i * 13 - (i === 5 ? 1 : 0), i % 2 ? 120 : 84, i === 5 ? bg : bright)}
              </>
            )}
          </g>
        ))}
        <path d="M0 146H300M0 172H300" stroke={line} />
        {bar(14, 157, 60, bright)}
        {bar(150, 158, 70, dim, 1.5)}
        {[0, 1, 2].map((i) => <rect key={i} x={236 + i * 17} y={154} width={13} height={10} fill="none" stroke={line} />)}
        {bar(0, 173, 40, sel, 16)}
      </>
    ),
    boxes: (
      <>
        <path d="M100 14V177M200 14V177M0 68H300M0 122H300M0 177H300" stroke={line} />
        {NAMES.map((n, i) => {
          const x = (i % 3) * 100
          const y = 14 + Math.floor(i / 3) * 54
          return <g key={n}>{word(x + 8, y + 13, n, ws(n))}{[0, 1].map((k) => row(x, y + 22 + k * 12, 100, i === 5 && k === 1, i + k))}</g>
        })}
        {word(8, 135, 'Unsorted', bright)}
        {row(0, 144, 100, false, 1)}
        {song(108, 131, 84)}
        {[0, 1, 2].map((i) => <g key={i}>{bar(208, 132 + i * 12, 44 - i * 8, two)}</g>)}
      </>
    ),
    columns: (
      <>
        <path d="M68 14V177M220 14V177M220 142H300M0 177H300" stroke={line} />
        {NAMES.map((n, i) => <g key={n}>{word(8, 27 + i * 17, n, ws(n))}<path d={`M0 ${32 + i * 17}H68`} stroke={line} opacity={0.5} /></g>)}
        {word(76, 28, 'Waypoint', ws('Waypoint'))}
        {[0, 1, 2, 3, 4].map((k) => row(68, 40 + k * 13, 152, k === 1, k))}
        {word(76, 122, 'To do', bright)}
        {row(68, 132, 152, false, 1)}
        {bar(228, 24, 50, bright, 4)}
        {[0, 1, 2, 3, 4, 5].map((i) => <g key={i}>{bar(228, 40 + i * 12, 30, i < 3 ? dim : two)}{bar(284, 40 + i * 12, 8, dim)}</g>)}
        {song(228, 149, 64)}
      </>
    ),
  }
  const label = STYLES.find((x) => x.id === s)?.themes.find((x) => x.id === t)?.label
  return (
    <figure className="cx-popup" role="img" aria-label={`The popup: ${LOOKS.find((l) => l.id === look)!.label}, ${label}`}>
      <svg viewBox="-0.5 -0.5 301 190" aria-hidden="true">
        <path d="M6 0H300V183L294 189H0V6Z" fill={bg} stroke={line} />
        <path d="M0 14H300" stroke={line} />
        {bar(20, 6, 96, dim)}
        <circle cx={11} cy={7.5} r={3} fill="none" stroke={bright} />
        {DRAW[look]}
      </svg>
    </figure>
  )
}
