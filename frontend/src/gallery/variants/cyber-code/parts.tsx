// Cyber code: the pieces every page is made of. An action is written as the command it runs.

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { useAddLine } from '../../../styles/drafts'
import { useAsk } from '../../kit/ask'
import { DAY, addDays } from '../../kit/rules'
import { readLine, toLine } from '../../kit/todo'
import { wait, type Ctx, type Todo } from './ctx'
import { bar, clock12, evWhen, hourTick, isUrgent, mondayOf, span, whenText } from './helpers'

export type { Ctx, Todo } from './ctx'

/** A thin rounded frame with a vertical label in a hairline box on its left side. */
export function Frame({ tag, label, focal, className = '', style, children }: { tag: string; label: string; focal?: boolean; className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <section className={`cc-frame ${className}`} data-focal={focal || undefined} aria-label={label} style={{ '--tag': tag.length, ...style } as CSSProperties}>
      <span className="cc-tag" aria-hidden>
        {tag}
      </span>
      <div className="cc-body">{children}</div>
    </section>
  )
}

/** An action, written as the command it runs; `text` is the short form where the row already says the rest. */
export function Cmd({ ctx, cmd, text, label, disabled, on }: { ctx: Ctx; cmd: string; text?: string; label?: string; disabled?: boolean; on?: boolean }) {
  return (
    <button type="button" className="cc-cmd" disabled={disabled} aria-label={label} aria-pressed={on} title={text ? cmd : undefined} onClick={() => ctx.run(cmd)}>
      {(text ?? cmd).length > 2 && <i aria-hidden>▸ </i>}
      {text ?? cmd}
    </button>
  )
}

/** Asks once: the second click within 4 seconds runs the command. `sure` is the question; `yes` adds --yes, for a command that wants it typed. */
export function Sure({ ctx, cmd, text, sure = `sure? ${text}`, label, yes = true, disabled }: { ctx: Ctx; cmd: string; text: string; sure?: string; label?: string; yes?: boolean; disabled?: boolean }) {
  const line = yes ? `${cmd} --yes` : cmd
  const { armed, ask, calm } = useAsk(() => ctx.run(line))
  return (
    <button
      type="button"
      className="cc-cmd"
      disabled={disabled}
      title={line}
      data-armed={armed || undefined}
      aria-label={label && (armed ? `${label}? Click again` : label)}
      onBlur={calm}
      onClick={ask}
    >
      <i aria-hidden>▸ </i>
      {armed ? <b className="hot">{sure}</b> : text}
    </button>
  )
}

/** A few choices, one lit. */
export function Seg<T extends string | number>({ label, value, of, onPick }: { label: string; value: T | null; of: readonly (readonly [T, string])[]; onPick: (v: T) => void }) {
  return (
    <span className="cc-seg" role="group" aria-label={label}>
      {of.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onPick(v)}>
          {text}
        </button>
      ))}
    </span>
  )
}

/** Plays a short tape tear when `value` changes (never on first draw, never for reduced motion). */
export function Tear({ value, className = '', children }: { value: string | number | boolean; className?: string; children: ReactNode }) {
  const last = useRef(value)
  const [n, setN] = useState(0)
  useEffect(() => {
    if (last.current === value) return
    last.current = value
    setN((x) => x + 1)
  }, [value])
  return (
    <span key={n} className={`${className}${n ? ' cc-tear' : ''}`}>
      {children}
    </span>
  )
}

/** key: value, as a line of the buffer. */
export function KV({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="cc-kv">
      <span className="k">{k}</span>
      <span className="p">: </span>
      <span>{children}</span>
    </div>
  )
}

export function Head({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="cc-head">
      <h2>{title}</h2>
      {children}
    </div>
  )
}

/** A bar of text cells: filled, then the rest. */
export function Bar({ share, cells, className }: { share: number; cells: number; className?: string }) {
  const [on, off] = bar(share, cells)
  return (
    <span aria-hidden className="cc-bar">
      <span className={className}>{on}</span>
      <span className="off">{off}</span>
    </span>
  )
}

/** One line that runs `cmd(text)` on Enter; Esc clears it, then leaves it. */
export function Field({ label, name, cmd, start = '', inputRef, read, autoFocus, onDone, ok = (t) => !!t, line, keep, children }: {
  label: string
  /** The word shown before the field. */
  name: string
  cmd: (text: string) => void
  start?: string
  inputRef?: RefObject<HTMLInputElement | null>
  /** What the line will do, read back under it. */
  read?: (text: string) => { text: string; bad?: boolean } | null
  autoFocus?: boolean
  onDone?: () => void
  ok?: (text: string) => boolean
  /** Text the app keeps when the layout changes; without it the field keeps its own. */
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
      className="cc-field"
      onSubmit={(e) => {
        e.preventDefault()
        if (!good) return
        cmd(text.trim())
        if (!keep) setText('')
        onDone?.()
      }}
    >
      <label htmlFor={id} className="k">
        {name}
      </label>
      <input
        id={id}
        ref={inputRef}
        aria-label={label}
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
      <button type="submit" className="cc-cmd" disabled={!good} aria-label={`${label}: run`}>
        <i aria-hidden>↵</i>
      </button>
      {r && (
        <span className={`read ${r.bad ? 'hot' : 'com'}`} role="status">
          {r.text}
        </span>
      )}
      {children}
    </form>
  )
}

/** Adds a to do from one line, with what it will save underneath. `box` and `day` stand in when the line names none. */
export function AddTodo({ ctx, box, day, inputRef, label = 'Add a to do' }: { ctx: Ctx; box?: string; day?: string; inputRef?: RefObject<HTMLInputElement | null>; label?: string }) {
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
      name="+ add"
      line={line}
      inputRef={inputRef}
      cmd={(t) => ctx.run(`add ${full(t)}`)}
      read={(t) => {
        const r = readLine(full(t), boxes, v.now.iso)
        if (!r.ok) return { text: `// ${r.error}`, bad: true }
        const x = r.typed
        return { text: `// ${[x.title, x.box ?? (ctx.d.live ? '' : 'Prep'), x.when ? `due ${x.when}` : 'no date', x.length, x.urgent ? 'high' : x.low ? 'low' : ''].filter(Boolean).join(', ')}` }
      }}
    />
  )
}

/** A to do as a numbered line: done, timer, edit in place, delete. */
export function TodoLine({ ctx, t, onEdit, editing }: { ctx: Ctx; t: Todo; editing: boolean; onEdit: (on: boolean) => void }) {
  if (editing)
    return (
      <li className="cc-tline">
        <Field label={`Edit ${t.text}`} name={`edit ${t.n}`} start={toLine(t)} autoFocus cmd={(line) => ctx.run(`edit ${t.n} ${line}`)} onDone={() => onEdit(false)} read={(l) => { const r = readLine(l, ctx.hub.boxes, ctx.hub.v.now.iso); return r.ok ? null : { text: `// ${r.error}`, bad: true } }} />
      </li>
    )
  return (
    <li className="cc-tline">
      <button type="button" className="cc-line" role="checkbox" aria-checked={t.done} aria-label={t.text} onClick={() => ctx.run(`done ${t.n}`)}>
        <span className="gut">{t.n}</span>
        <span className="osd">{t.done ? '[x]' : '[ ]'}</span>
        <span className={t.done ? 'dn' : ''}>{t.text}</span>
      </button>
      <span className="k">#{ctx.tag(t.ws)}</span>
      <span>{t.length}</span>
      <span className={isUrgent(t) ? 'hot' : 'com'}>{whenText(t.when)}</span>
      <span className="cc-acts">
        {!t.done && <Cmd ctx={ctx} cmd={`timer ${t.n}`} text="timer" label={`Start the focus timer on ${t.text}`} />}
        <button type="button" className="cc-cmd" title={`edit ${t.n}`} aria-label={`Edit ${t.text}`} onClick={() => onEdit(true)}>
          <i aria-hidden>▸ </i>edit
        </button>
        <Sure ctx={ctx} cmd={`rm ${t.n}`} text="delete" sure="delete?" yes={false} label={`Delete ${t.text}`} />
      </span>
    </li>
  )
}

/** The next event, or the one picked. */
export function EventLines({ ctx }: { ctx: Ctx }) {
  const { v, events } = ctx.hub
  const now = v.now.hour
  const picked = v.pickedEvent
  const today = v.now.day
  const e = picked ?? events.filter((x) => x.day === today && x.kind === 'event' && x.start > now).sort((a, b) => a.start - b.start)[0]
  if (!e) return <div className="com">{wait(ctx, 'week') ?? '// nothing else today'}</div>
  // An event of another week is named by its date.
  const away = e.week && e.week !== mondayOf(v.now) ? addDays(e.week, e.day) : null
  const until = away ? `${DAY[e.day]} ${away.getDate()}` : e.day !== today ? evWhen(e, today).split(' ')[0] : e.start > now ? `in ${span(Math.round((e.start - now) * 60))}` : e.end > now ? 'on now' : 'over'
  return (
    <div className="cc-event">
      <div>
        <span className="cc-osd">{clock12(e.start)}</span> <span className="com">// {until}</span>
      </div>
      <b className="hi">{e.title}</b>
      <KV k="until">
        {hourTick(e.end)}, {span(Math.round((e.end - e.start) * 60))}
      </KV>
      {/* Live, what Google has; what it lacks is left out. */}
      {ctx.d.live ? (
        <>
          {e.calendar && <KV k="calendar">{e.calendar}</KV>}
          {e.place && <KV k="place">{e.place}</KV>}
        </>
      ) : (
        <>
          <KV k="calendar">{v.workspaces.find((w) => w.id === e.ws)?.name}</KV>
          <KV k="place">
            <span className="com">none given</span>
          </KV>
        </>
      )}
      {picked && (
        <div className="cc-cmds">
          <Cmd ctx={ctx} cmd="event done" text={picked.done ? 'event not done' : 'event done'} on={picked.done} />
          <Cmd ctx={ctx} cmd="event off" text="back to next" />
        </div>
      )}
    </div>
  )
}

/** The one practice timer, shown on Today, Calendar and Prep. */
export function Practice({ ctx, cells = 24 }: { ctx: Ctx; cells?: number }) {
  const p = ctx.hub.v.prep
  const loading = wait(ctx, 'prep')
  if (loading) return <div className="com">{loading}</div>
  return (
    <div className="cc-practice">
      <div className="row">
        <button type="button" className="cc-osd" onClick={() => ctx.run('practice')} aria-label={p.running ? 'Stop the practice timer' : 'Start the practice timer'}>
          {p.running ? 'STOP ■' : 'START ▶'}
        </button>
        <span className="cc-osd">{p.run}</span>
      </div>
      <div className="row" role="meter" aria-label="Practice this week" aria-valuemin={0} aria-valuemax={p.targetHigh} aria-valuenow={p.hours}>
        <Bar share={p.hours / p.targetHigh} cells={cells} />
        <span>
          {p.hours} <span className="com">of {p.target} to {p.targetHigh} h</span>
        </span>
      </div>
    </div>
  )
}
