// Pieces every page shares: line icons, the day ruler, a reading on its dotted leader, the hatched bar.

import type { ReactNode } from 'react'
import type { Demo } from '../../useDemo'
import { clock12, type Reading } from './levels'

const ICONS = {
  map: 'M3 13l7-4 7 4-7 4zM7 11V5l3-2 3 2v6M10 3v6',
  today: 'M3 5h14v12H3zM3 9h14M7 3v4M13 3v4',
  notes: 'M5 3h7l3 3v11H5zM12 3v3h3M7.5 10h5M7.5 13h5',
  search: 'M9 3a6 6 0 100 12A6 6 0 009 3zM13.5 13.5L18 18',
  tune: 'M3 6h8M15 6h2M13 4v4M3 14h2M9 14h8M7 12v4',
  close: 'M4 4l12 12M16 4L4 16',
  arrow: 'M4 4l12 12M16 7v9H7',
  play: 'M6 4l10 6-10 6z',
  stop: 'M5 5h10v10H5z',
  code: 'M7 5l-5 5 5 5M13 5l5 5-5 5',
  eye: 'M2 10c4-6 12-6 16 0-4 6-12 6-16 0zM10 8a2 2 0 100 4 2 2 0 000-4z',
  live: 'M4 17V6h5v11M9 17V3h7v14M11.5 6h2M11.5 9h2M11.5 12h2M2 17h16',
  asleep: 'M15.5 12.5A7 7 0 117.5 4a6 6 0 008 8.500z',
  left: 'M12 4l-6 6 6 6',
  right: 'M8 4l6 6-6 6',
  alert: 'M10 2.500L18.500 17H1.500zM10 8v4.500M10 14.300v.4',
} as const
export type IconName = keyof typeof ICONS

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg className="pt-icon" viewBox="0 0 20 20" width={size} height={size} aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  )
}

export function Leader({ r }: { r: Reading }) {
  return (
    <div className="pt-read" data-level={r.level}>
      <dt>{r.label}</dt>
      <dd>
        <span className="pt-read-v">{r.value}</span>
        <span className="pt-read-w">{r.word}</span>
      </dd>
    </div>
  )
}

export function Bar({ share, label, level }: { share: number; label: string; level: string }) {
  return (
    <div className="pt-bar" data-level={level} role="img" aria-label={label}>
      <span style={{ width: `${Math.min(100, Math.max(0, share * 100))}%` }} />
    </div>
  )
}

const START = 8
const END = 22
const pct = (h: number) => `${((Math.max(START, Math.min(END, h)) - START) / (END - START)) * 100}%`
const HOURS = Array.from({ length: END - START + 1 }, (_, i) => START + i)

/** The day, 8 AM to 10 PM: its events as hatched blocks over a ruler, the pointer at now. */
export function DayRuler({ d }: { d: Demo }) {
  const { now, week } = d.view
  const events = week.events.filter((e) => e.day === 0).sort((a, b) => a.start - b.start)
  return (
    <section className="pt-day" aria-label={`Today from 8 AM to 10 PM, now ${now.time}`}>
      <div className="pt-day-strip">
        <svg className="pt-day-floor" viewBox="0 0 1400 100" preserveAspectRatio="none" aria-hidden>
          <path
            d={[
              ...[0, 5, 12, 22, 36, 54].map((y) => `M0 ${34 + y}H1400`),
              ...Array.from({ length: 57 }, (_, i) => `M${700 + (i - 28) * 25} 34L${700 + (i - 28) * 66} 100`),
            ].join('')}
          />
        </svg>
        {events.map((e) => (
          <div key={`${e.start}${e.title}`} className="pt-ev" data-past={e.end <= now.hour || undefined} style={{ left: pct(e.start), width: `calc(${pct(e.end)} - ${pct(e.start)})` }}>
            <span className="pt-ev-name">{e.title}</span>
            <span className="pt-ev-block" title={`${clock12(e.start)} to ${clock12(e.end)}`} />
          </div>
        ))}
      </div>
      <div className="pt-ruler" aria-hidden>
        {HOURS.map((h) => (
          <span key={h} className="pt-tick" style={{ left: pct(h) }} data-edge={h === START ? 'l' : h === END ? 'r' : undefined}>
            {h === 12 ? 'Noon' : `${h % 12 || 12}${h === START ? ' AM' : h === END ? ' PM' : ''}`}
          </span>
        ))}
        <svg className="pt-pointer" style={{ left: pct(now.hour) }} viewBox="0 0 22 12" width="22" height="12">
          <path d="M11 1.500L20.500 11H1.500z" />
        </svg>
      </div>
    </section>
  )
}

export function Square({ icon, label, onClick, disabled, pressed, name }: { icon: IconName; label: ReactNode; onClick: () => void; disabled?: boolean; pressed?: boolean; name?: string }) {
  return (
    <button type="button" className="pt-square" onClick={onClick} disabled={disabled} aria-pressed={pressed} aria-label={name}>
      <span className="pt-square-box">
        <Icon name={icon} size={26} />
      </span>
      <span>{label}</span>
    </button>
  )
}
