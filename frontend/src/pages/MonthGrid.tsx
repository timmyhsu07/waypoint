import type { CSSProperties } from 'react'
import type { CalDay, CalEvent } from '../api'
import { chips } from '../calendar/month'
import { clock } from '../time'

/** A calendar's own color, used only when it is a plain hex color. */
const HEX = /^#[0-9a-f]{3,8}$/i
const DOW = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']

type Props = {
  /** YYYY-MM-01 of the month shown. */
  month: string
  /** Every day of the grid, in order (monthGrid), each with its events once loaded. */
  days: { date: string; day: CalDay | undefined }[]
  today: string
  pickedKey: string | null
  pickedDay: string | null
  onPick: (e: CalEvent) => void
  /** The day's whole list in the right column (+N more, or a click on the cell). */
  onDay: (date: string) => void
  /** A click on the date number: that week in the Week view. */
  onWeek: (date: string) => void
}

function chipStyle(e: CalEvent): CSSProperties | undefined {
  const color = HEX.test(e.color) ? e.color : undefined
  if (!color) return undefined
  return e.all_day ? { background: color, borderColor: color } : ({ '--dot': color } as CSSProperties)
}

/** B7: the Month view. Each day shows up to 3 events (2 in a six-week month) as chips, then "+N more". */
export function MonthGrid({ month, days, today, pickedKey, pickedDay, onPick, onDay, onWeek }: Props) {
  const max = days.length > 35 ? 2 : 3
  return (
    <div className="mon">
      <div className="mon-head">
        {DOW.map((d) => (
          <div key={d} className="cal-day k">
            {d}
          </div>
        ))}
      </div>
      <div className="mon-grid" style={{ gridTemplateRows: `repeat(${days.length / 7}, minmax(0, 1fr))` }}>
        {days.map(({ date, day }) => {
          const inMonth = date.slice(0, 7) === month.slice(0, 7)
          const n = Number(date.slice(8))
          const { shown, more } = day ? chips(day, max) : { shown: [], more: 0 }
          const cls = ['mon-cell', inMonth ? '' : 'out', date === pickedDay ? 'on' : ''].filter(Boolean).join(' ')
          return (
            <div key={date} className={cls} onClick={() => onDay(date)}>
              <button
                className={date === today ? 'mon-date inv' : 'mon-date'}
                title="Open this week"
                onClick={(ev) => {
                  ev.stopPropagation()
                  onWeek(date)
                }}
              >
                {n === 1 ? `${date.slice(5, 7)}.01` : n}
              </button>
              {shown.map((e) => {
                const key = `${e.calendar_id}/${e.id}`
                const cls = [
                  'mon-chip',
                  e.all_day ? 'all' : '',
                  e.declined ? 'declined' : '',
                  pickedKey === key ? 'on' : '',
                ]
                return (
                  <button
                    key={key}
                    className={cls.filter(Boolean).join(' ')}
                    style={chipStyle(e)}
                    onClick={(ev) => {
                      ev.stopPropagation()
                      onPick(e)
                    }}
                  >
                    {e.all_day ? null : <i>{clock(new Date(e.start))}</i>}
                    {e.summary || '(no title)'}
                  </button>
                )
              })}
              {more > 0 ? (
                <button
                  className="mon-more k"
                  onClick={(ev) => {
                    ev.stopPropagation()
                    onDay(date)
                  }}
                >
                  +{more} more
                </button>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}
