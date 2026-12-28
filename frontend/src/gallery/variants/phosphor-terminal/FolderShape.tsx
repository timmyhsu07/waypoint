// A folder's outline, filled with a lit circuit as far as its share of the memory.

export type FolderItem = { /** What the fill stands for, in words: "1.21 GB". */ full?: string; id: string; name: string; dots: boolean[]; fill: number; tag: string; on: boolean; aria: string; pick: () => void; onTag?: () => void; tagOn?: boolean; tagAria?: string; tagHot?: boolean }

const EDGE = 'M1 73V7L6 1H46L55 13H131V73Z'
/** Traces etched into the fill, with a pad at each end: x and y in the folder's own box. */
const TRACES = ['M8 73V58L16 50H40L46 44V13', 'M20 73V64L26 58H62L70 50V13', 'M34 73V68L40 64H84L92 56V36L98 30V13', 'M104 73V60L112 52V13', 'M131 62H120L114 68H96', 'M131 40H118L108 30H82L74 22H56', 'M1 40H14L22 32H34L40 26V13']
const PADS = [[16, 50], [46, 44], [62, 58], [70, 50], [84, 64], [92, 56], [98, 30], [112, 52], [96, 68], [82, 30], [56, 22], [22, 32], [34, 32]]
const DATA = Array.from({ length: 26 }, (_, i) => [6 + ((i * 37) % 118), 18 + ((i * 23) % 50), i % 3 ? 3 : 6] as const)

export function FolderShape({ id, fill = 0, onClick }: { id: string; fill?: number; onClick?: () => void }) {
  const y = 72 - fill * 55
  // Its surface steps up in the middle, like the lid of a chip.
  const top = `M1 ${y}H34L38 ${y - 4}H82L86 ${y}H131`
  return (
    <svg viewBox="0 0 132 74" preserveAspectRatio="none" aria-hidden onClick={onClick}>
      <defs>
        <clipPath id={`pt-e-${id}`}>
          <path d={EDGE} />
        </clipPath>
        <clipPath id={`pt-f-${id}`} clipPath={`url(#pt-e-${id})`}>
          <path d={`${top}V73H1Z`} />
        </clipPath>
        <linearGradient id={`pt-g-${id}`} x1="0" y1={y - 4} x2="0" y2="73" gradientUnits="userSpaceOnUse">
          <stop offset="0" className="pt-fill-a" />
          <stop offset="1" className="pt-fill-b" />
        </linearGradient>
      </defs>
      <path className="pt-folder-line" d={EDGE} />
      <path className="pt-folder-lid" d="M1 13V7L6 1H46L55 13Z" />
      {fill > 0 && (
        <g clipPath={`url(#pt-f-${id})`}>
          <rect x="0" y={y - 5} width="132" height="80" fill={`url(#pt-g-${id})`} />
          <path className="pt-fill-scan" d={Array.from({ length: 21 }, (_, i) => `M0 ${13.5 + i * 3}H132`).join('')} />
          <path className="pt-fill-trace" d={TRACES.join('')} />
          <path className="pt-fill-data" d={DATA.map(([a, b, w]) => `M${a} ${b}h${w}v2h-${w}z`).join('')} />
          <path className="pt-fill-pad" d={PADS.map(([a, b]) => `M${a - 1.7} ${b - 1.7}h3.400v3.400h-3.400z`).join('')} />
        </g>
      )}
      {fill > 0 && <path className="pt-fill-top" d={top} />}
    </svg>
  )
}
