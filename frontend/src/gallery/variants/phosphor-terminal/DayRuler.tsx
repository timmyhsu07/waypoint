// The day, 8 AM to 10 PM: its events as rows of buildings (elevation.ts) over a ruler, the ruler filled up to now. On Today a block
// can be picked; the Map's is for reading.

import { useContext, useMemo } from 'react'
import { eventKey } from '../../demo'
import type { Hub } from '../../kit/hub'
import { blockOf, nameRoom, nameStyle } from '../../kit/strip'
import { Moving } from '../../kit/Moving'
import type { Demo } from '../../useDemo'
import { seedOf } from './designs'
import { eventCity } from './elevation'
import { StripCity } from './Night'
import { City } from './nightview'
import { END, START, clock12, frac } from './levels'

const pct = (h: number) => `${frac(h) * 100}%`
const HOURS = Array.from({ length: END - START + 1 }, (_, i) => START + i)

/** One event's own buildings. */
function EventCity({ id, over }: { id: string; over: boolean }) {
  const draw = useMemo(() => eventCity(seedOf(id), over), [id, over])
  return <Moving className="pt-ev-city" draw={draw} ms={over ? 60000 : 1000} />
}

export function DayRuler({ d, hub, pick }: { d: Demo; hub: Hub; pick?: boolean }) {
  const { now } = hub.v
  const neon = useContext(City).on
  const events = hub.events.filter((e) => e.day === hub.v.now.day).sort((a, b) => a.start - b.start)
  // A letter is about 7 px of a strip that is at least 850 px wide.
  const names = nameRoom(events, frac, (e) => (e.title.length * 7 + 14) / 850)
  const through = Math.round(frac(now.hour) * 100)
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
        <StripCity />
        <i className="pt-beam" style={{ left: pct(now.hour) }} aria-hidden />
        {events.map((e) => {
          const key = eventKey(e)
          const box = blockOf(e, frac)
          const Tag = pick ? 'button' : 'div'
          return (
            <Tag
              key={key}
              {...(pick ? { type: 'button' as const, 'aria-pressed': d.state.pickedEvent === key, onClick: () => d.pickEvent(d.state.pickedEvent === key ? null : key) } : {})}
              className="pt-ev"
              data-past={e.end <= now.hour || undefined}
              data-done={d.state.eventDone[key] || undefined}
              data-ws={e.ws}
              title={`${e.title}, ${clock12(e.start)} to ${clock12(e.end)}`}
              style={{ left: `${box.left * 100}%`, width: `${box.width * 100}%` }}
            >
              <span className="pt-ev-name" style={nameStyle(names.get(e)!, box)}>
                {e.title}
              </span>
              <span className="pt-ev-block">{neon && <EventCity id={key} over={e.end <= now.hour || !!d.state.eventDone[key]} />}</span>
            </Tag>
          )
        })}
      </div>
      <div className="pt-ruler" role="progressbar" aria-label="Day so far" aria-valuemin={0} aria-valuemax={100} aria-valuenow={through}>
        <span className="pt-through" style={{ width: pct(now.hour) }} />
        {HOURS.map((h) => (
          <span key={h} className="pt-tick" style={{ left: pct(h) }} data-edge={h === START ? 'l' : h === END ? 'r' : undefined}>
            {h === 12 ? 'Noon' : `${h % 12 || 12}${h === START ? ' AM' : h === END ? ' PM' : ''}`}
          </span>
        ))}
        <svg className="pt-pointer" style={{ left: pct(now.hour) }} viewBox="0 0 22 12" width="22" height="12" aria-hidden>
          <path d="M11 1.500L20.500 11H1.500z" />
        </svg>
      </div>
    </section>
  )
}
