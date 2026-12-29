// Terminal: the pieces every page is made of. A panel's name stands in its bar, a meter is a row of dots, and an action
// runs the command its tip names.

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { useAddLine } from '../../../styles/drafts'
import { EventRemoval } from '../../kit/EventRemoval'
import { useAsk } from '../../kit/ask'
import { Moving } from '../../kit/Moving'
import type { Draw } from '../../kit/motion'
import { DAY, addDays } from '../../kit/rules'
import { isLate, readLine, toLine, whenWords } from '../../kit/todo'
import { wait, type Ctx, type Todo } from './ctx'
import { ridge } from './dots'
import { clock12, evWhen, hourTick, hours, isUrgent, mondayOf, span, weekHours, wsColor } from './helpers'

export type { Ctx, Todo } from './ctx'

/** A panel: its name in a bar, what it can do beside the name, and what it counts at the right. */
export function Panel({ name, label = name, head, right, focal, className = '', style, children }: { name: string; label?: string; head?: ReactNode; right?: ReactNode; focal?: boolean; className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <section className={`ex-panel ${className}`} data-focal={focal || undefined} aria-label={label} style={style}>
      <header>
        <h2>{name}</h2>
        {head}
        {right !== undefined && <span className="rt">{right}</span>}
      </header>
      {children}
    </section>
  )
}

/** An action. Its tip is the command it runs, which can also be typed. */
export function Cmd({ ctx, cmd, text = cmd, label, main, disabled, on }: { ctx: Ctx; cmd: string; text?: string; label?: string; main?: boolean; disabled?: boolean; on?: boolean }) {
  return (
    <button type="button" className="ex-b" data-main={main || undefined} disabled={disabled} aria-label={label} aria-pressed={on} title={text === cmd ? undefined : cmd} onClick={() => ctx.run(cmd)}>
      {text}
    </button>
  )
}

/** Asks once: the second click within 4 seconds runs the command. `sure` is the question; `yes` adds --yes, for a command that wants it typed. */
export function Sure({ ctx, cmd, text, icon, sure = `${text}?`, label, yes = true, disabled }: { ctx: Ctx; cmd: string; text: string; icon?: ReactNode; sure?: string; label?: string; yes?: boolean; disabled?: boolean }) {
  const line = yes ? `${cmd} --yes` : cmd
  const { armed, ask, calm } = useAsk(() => ctx.run(line))
  const name = label ?? (icon ? text : undefined)
  return (
    <button type="button" className={icon && !armed ? 'ex-ic' : 'ex-b'} disabled={disabled} title={line} data-armed={armed || undefined} aria-label={name && (armed ? `${name}? Click again` : name)} onBlur={calm} onClick={ask}>
      {armed ? sure : (icon ?? text)}
    </button>
  )
}

const ICON = { play: 'M4 2.5l8 5L4 12.5z', edit: 'M2.5 12.5l.8-3.3L10 2.5l2.5 2.5-6.7 6.7z', del: 'M3 4h9M6 4V2.5h3V4M4.2 4l.6 8.5h5.4L10.8 4', flag: 'M4 13V2.5h7l-2 2.75 2 2.75H4' }
export const Icon = ({ of }: { of: keyof typeof ICON }) => (
  <svg viewBox="0 0 15 15" aria-hidden>
    <path d={ICON[of]} />
  </svg>
)

/** A few choices, one lit. */
export function Seg<T extends string | number>({ label, value, of, onPick }: { label: string; value: T | null; of: readonly (readonly [T, string])[]; onPick: (v: T) => void }) {
  return (
    <span className="ex-seg" role="group" aria-label={label}>
      {of.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onPick(v)}>
          {text}
        </button>
      ))}
    </span>
  )
}

/** Lights up for a moment when `value` changes (never on first draw, never for reduced motion). */
export function Tear({ value, className = '', children }: { value: string | number | boolean; className?: string; children: ReactNode }) {
  const last = useRef(value)
  const [n, setN] = useState(0)
  useEffect(() => {
    if (last.current === value) return
    last.current = value
    setN((x) => x + 1)
  }, [value])
  return (
    <span key={n} className={`${className}${n ? ' ex-new' : ''}`}>
      {children}
    </span>
  )
}

/** A name and what it is, at both ends of a line. */
export function Row({ k, className = '', children }: { k: ReactNode; className?: string; children?: ReactNode }) {
  return (
    <div className={`ex-row ${className}`}>
      <span className="t">{k}</span>
      <span className="m">{children}</span>
    </div>
  )
}

/** A row of dots, lit as far as it goes; `c` is the workspace's color around it. */
export const Meter = ({ share, color = 'am' }: { share: number; color?: string }) => (
  <span className="ex-meter" aria-hidden style={{ '--n': `${Math.round(Math.max(0, Math.min(1, share || 0)) * 100)}%`, ...(color === 'c' ? {} : { '--c': `var(--${color})` }) } as CSSProperties} />
)

export const Pic = ({ draw, ms = 200, className = '', font }: { draw: Draw; ms?: number; className?: string; font?: string }) => (
  <div className={`ex-pic ${className}`}>
    <Moving draw={draw} ms={ms} font={font} />
  </div>
)

/** One line that runs `cmd(text)` on Enter; Esc clears it, then leaves it. */
export function Field({ label, name = '+', hint, cmd, start = '', inputRef, read, autoFocus, onDone, ok = (t) => !!t, line, keep, children }: {
  label: string
  /** The word or sign before the field. */
  name?: string
  /** What stands in the empty field; else its label. */
  hint?: string
  cmd: (text: string) => void
  start?: string
  inputRef?: RefObject<HTMLInputElement | null>
  /** What the line will do, read back under it. */
  read?: (text: string) => { text: string; bad?: boolean } | null
  autoFocus?: boolean
  onDone?: () => void
  ok?: (text: string) => boolean
  /** Text the app keeps when the design changes; without it the field keeps its own. */
  line?: [string, (text: string) => void]
  /** The text stays until the command itself empties it. */
  keep?: boolean
  children?: ReactNode
}) {
  const id = useId()
  const own = useState(start)
  const [text, setText] = line ?? own
  const r = text.trim() ? read?.(text.trim()) : null
  const good = ok(text.trim()) && !r?.bad
  return (
    <form
      className="ex-field"
      onSubmit={(e) => {
        e.preventDefault()
        if (!good) return
        cmd(text.trim())
        if (!keep) setText('')
        onDone?.()
      }}
    >
      <label htmlFor={id}>{name}</label>
      <input
        id={id}
        ref={inputRef}
        aria-label={label}
        placeholder={hint ?? label}
        value={text}
        autoFocus={autoFocus}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Escape' || e.nativeEvent.isComposing) return
          if (onDone) onDone()
          else setText('')
        }}
      />
      {good && text.trim() !== start && (
        <button type="submit" aria-label={`${label}: run`}>
          Enter
        </button>
      )}
      {r && (
        <span className={`read${r.bad ? ' bad' : ''}`} role="status">
          {r.text}
        </span>
      )}
      {children}
    </form>
  )
}

/** Adds a to do from one line, with what it will save underneath. `box` and `day` stand in when the line names none. */
export function AddTodo({ ctx, box, day, inputRef, label = 'Add a to do', hint }: { ctx: Ctx; box?: string; day?: string; inputRef?: RefObject<HTMLInputElement | null>; label?: string; hint?: string }) {
  const { boxes, v } = ctx.hub
  const line = useAddLine(ctx.d, box, !!day)
  const full = (t: string) => {
    const r = readLine(t, boxes, v.now.iso)
    if (!r.ok) return t
    return [t, box && !r.typed.box ? `#${box.replace(/\s+/g, '')}` : '', day && !r.typed.when ? day : ''].filter(Boolean).join(' ')
  }
  return (
    <Field
      label={label}
      hint={hint ?? 'Add a to do'}
      line={line}
      inputRef={inputRef}
      cmd={(t) => ctx.run(`add ${full(t)}`)}
      read={(t) => {
        const r = readLine(full(t), boxes, v.now.iso)
        if (!r.ok) return { text: r.error, bad: true }
        const x = r.typed
        return { text: [x.title, x.box ?? (ctx.d.live ? '' : 'Prep'), x.when ? `due ${x.when}` : 'no date', x.length, x.urgent ? 'high' : x.low ? 'low' : ''].filter(Boolean).join(', ') }
      }}
    />
  )
}

/** When a to do is due. What is late or marked high stands on red. */
export const When = ({ t }: { t: Todo }) => (
  <span className="ex-when" data-hot={isUrgent(t) || undefined}>
    {isLate(t) ? whenWords(t.when) : t.when}
  </span>
)

const lengthWords = (l: string) => l.replace(/m$/, ' min').replace(/(\d)h$/, '$1 h')

/** A to do: done, its workspace and length, when, and the timer, edit and delete. `brief` leaves only the first and when. */
export function TodoRow({ ctx, t, brief, place = true }: { ctx: Ctx; t: Todo; brief?: boolean; place?: boolean }) {
  const [editing, setEditing] = useState(false)
  if (editing)
    return (
      <li className="ex-todo">
        <Field label={`Edit ${t.text}`} name="" start={toLine(t)} autoFocus cmd={(line) => ctx.run(`edit ${t.n} ${line}`)} onDone={() => setEditing(false)} read={(l) => { const r = readLine(l, ctx.hub.boxes, ctx.hub.v.now.iso); return r.ok ? null : { text: r.error, bad: true } }} />
      </li>
    )
  const about = [place && t.wsName ? <i key="w" style={wsColor(t.ws)}>{t.wsName}</i> : null, t.length ? lengthWords(t.length) : null].filter(Boolean)
  return (
    <li className="ex-todo" data-done={t.done || undefined}>
      <button type="button" className="ck" role="checkbox" aria-checked={t.done} aria-label={t.text} title={`done ${t.n}`} onClick={() => ctx.run(`done ${t.n}`)} />
      <div className="tt">
        <b title={t.text}>{t.text}</b>
        {!brief && about.length > 0 && <span>{about.map((x, i) => [i > 0 && ', ', x])}</span>}
      </div>
      <When t={t} />
      {!brief && (
        <span className="ics">
          {!t.done && (
            <button type="button" className="ex-ic" aria-label={`Start the focus timer on ${t.text}`} title={`timer ${t.n}`} onClick={() => ctx.run(`timer ${t.n}`)}>
              <Icon of="play" />
            </button>
          )}
          <button type="button" className="ex-ic" aria-label={`Edit ${t.text}`} title={`edit ${t.n}`} onClick={() => setEditing(true)}>
            <Icon of="edit" />
          </button>
          <Sure ctx={ctx} cmd={`rm ${t.n}`} text="Delete" icon={<Icon of="del" />} yes={false} label={`Delete ${t.text}`} />
        </span>
      )}
    </li>
  )
}

/** The next event, or the one picked. */
export function NextPanel({ ctx, className, list }: { ctx: Ctx; className?: string; list?: boolean }) {
  const { v, events } = ctx.hub
  const { hour: now, day: today } = v.now
  const picked = v.pickedEvent
  const e = picked ?? events.filter((x) => x.day === today && x.kind === 'event' && x.start > now).sort((a, b) => a.start - b.start)[0]
  // An event of another week is named by its date.
  const away = e?.week && e.week !== mondayOf(v.now) ? addDays(e.week, e.day) : null
  const until = !e ? undefined : away ? `${DAY[e.day]} ${away.getDate()}` : e.day !== today ? evWhen(e, today).split(' ')[0] : e.start > now ? `in ${span(Math.round((e.start - now) * 60))}` : e.end > now ? 'on now' : 'over'
  // Live, what Google has; what it lacks is left out.
  const about = e && [`Until ${hourTick(e.end)}`, ctx.d.live ? e.calendar && `in ${e.calendar}` : `in the ${v.workspaces.find((w) => w.id === e.ws)?.name} calendar`, e.place].filter(Boolean).join(', ')
  return (
    <Panel name={picked ? 'Event' : 'Next'} label={picked ? 'Event' : 'Next event'} right={until} className={`ex-next ${className ?? ''}`}>
      {!e ? (
        <p className="dim">{wait(ctx, 'week') ?? 'Nothing else today'}</p>
      ) : (
        <>
          <p className="big">{clock12(e.start)}</p>
          <p className="ttl">{e.title}</p>
          <p className="dim">{about}</p>
          {picked && (
            <div className="ex-bs">
              <Cmd ctx={ctx} cmd="event done" text={picked.done ? 'Not done' : 'Done'} on={picked.done} />
              <Cmd ctx={ctx} cmd="event remove" text="Remove" />
              <Cmd ctx={ctx} cmd="event off" text="Back to next" />
            </div>
          )}
        </>
      )}
      <EventRemoval d={ctx.d} btn="ex-b" quiet="dim" list={list} />
    </Panel>
  )
}

/** The hours of the week, a peak a day. */
export function WeekPanel({ ctx, className }: { ctx: Ctx; className?: string }) {
  const { events, v } = ctx.hub
  const today = v.now.day
  const { todos } = ctx
  const days = useMemo(() => weekHours(events, todos, today), [events, todos, today])
  // The clock ticks and lists come anew without a change: the picture is drawn again only when an hour differs.
  const key = JSON.stringify(days)
  const draw = useMemo(() => ridge(JSON.parse(key) as typeof days), [key])
  const loading = wait(ctx, 'week', 'todos')
  const total = days.reduce((n, d) => n + d.events + d.todos, 0)
  return (
    <Panel name="Week load" right={loading ?? hours(total)} className={`ex-week ${className ?? ''}`}>
      <Pic draw={draw} ms={60_000} className="ridge" />
      <ol>
        {days.map((d, i) => (
          <li key={i} data-today={i === today || undefined} title={`${hours(d.events)} in the calendar, ${hours(d.todos)} of to dos`}>
            <b>{DAY[i]}</b>
            <span>{loading ? '' : hours(d.events + d.todos)}</span>
          </li>
        ))}
      </ol>
      <p className="key">
        <span style={{ '--c': 'var(--am)' } as CSSProperties}>calendar</span>
        <span style={{ '--c': 'var(--hi)' } as CSSProperties}>to dos, on the day they are due</span>
      </p>
    </Panel>
  )
}

/** Hours practiced this week against the goal. */
export function PracticeLine({ ctx }: { ctx: Ctx }) {
  const p = ctx.hub.v.prep
  return (
    <span className="ex-line" role="meter" aria-label="Practice this week" aria-valuemin={0} aria-valuemax={p.targetHigh} aria-valuenow={p.hours}>
      {hours(p.hours)} <Meter share={p.hours / p.targetHigh} /> {p.targetHigh} h
    </span>
  )
}
/** The one practice timer, shown on Today, Calendar and Prep. */
export function PracticeButton({ ctx }: { ctx: Ctx }) {
  const { running } = ctx.hub.v.prep
  return <Cmd ctx={ctx} cmd="practice" main text={running ? 'Stop practice' : 'Start practice'} label={running ? 'Stop the practice timer' : 'Start the practice timer'} />
}
export function PracticePanel({ ctx, children }: { ctx: Ctx; children?: ReactNode }) {
  const p = ctx.hub.v.prep
  const loading = wait(ctx, 'prep')
  return (
    <Panel name="Practice" right={loading ? undefined : p.run}>
      {loading ? (
        <p className="dim">{loading}</p>
      ) : (
        <>
          <PracticeLine ctx={ctx} />
          <p className="dim">
            The goal is {p.target} to {p.targetHigh} h a week
          </p>
          <div className="ex-bs">
            <PracticeButton ctx={ctx} />
          </div>
          {children}
        </>
      )}
    </Panel>
  )
}

/** The track, how far it is, and its buttons. */
export function Playing({ ctx }: { ctx: Ctx }) {
  const np = ctx.hub.v.nowPlaying
  const none = ctx.d.live && !np.title
  return (
    <div className="ex-playing">
      {none ? (
        <p className="dim">Nothing playing</p>
      ) : (
        <>
          <p className="ttl">{np.title}</p>
          <p className="dim">{[np.artist, np.album].filter(Boolean).join(', ')}</p>
          <span className="ex-line">
            {np.pos} <Meter share={np.progress} /> {np.length}
          </span>
        </>
      )}
      <div className="ex-bs">
        <Cmd ctx={ctx} cmd="prev" text="Previous" label="Previous track" />
        <Cmd ctx={ctx} cmd={np.playing ? 'pause' : 'play'} text={np.playing ? 'Pause' : 'Play'} main />
        <Cmd ctx={ctx} cmd="next" text="Next" label="Next track" />
        <Cmd ctx={ctx} cmd="spotify" text="Spotify" label="Open Spotify" />
      </div>
    </div>
  )
}
