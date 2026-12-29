// Terminal: Notes. One blank page (kit/blank.ts), or one of the old notes. The page is one plain editor whose words are colored by the template: a color for each part, one for
// headings and any words of my own (kit/inks.ts). Beside it stands what is due on the page, the pages, or the colors.
// The text saves 1 s after the last key.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { readAutoDate } from '../../../notes/newpage'
import { crumbs, type NoteRow } from '../../kit/dates'
import { useKeys } from '../../kit/keys'
import { daysAgo, useCommitTime } from '../../kit/liveMore'
import { fromMarkdown, linksOut, size, type Page } from '../../kit/notes'
import { useNoteTree } from '../../kit/noteTree'
import { BLANK } from '../../kit/blank'
import { Pad, savedWord, type PadApi, type Typed } from '../../kit/Pad'
import { duesOf } from '../../kit/dues'
import { DueSign } from '../../kit/DueSign'
import { DAY } from '../../kit/rules'
import { wait } from './ctx'
import { SIDE_TABS, flipCheck, noteCmd, parseLine } from './helpers'
import { INKS, inkOf, partsOf, readInks, type Ink, type Inks } from '../../kit/inks'
import { NoteSide, Wiki } from './notes-side'
import { DEFAULTS } from './settings'
import { AddTodo, Cmd, Field, Panel, Seg, Sure, TodoRow, WeekPanel, type Ctx } from './parts'

const inkStyle = (ink?: string) => (ink ? { color: `var(--${ink})` } : undefined)

const paint = (ink: string) => `var(--${ink})`

/** A commit's time today, else how long ago. */
const commitWord = (ms: number, now: number) => (daysAgo(ms, now) === 'today' ? new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : daysAgo(ms, now))

function Preview({ ctx, page }: { ctx: Ctx; page: Page }) {
  const dues = new Map(duesOf(page.md, ctx.hub.v.now.iso).map((x) => [x.line, <> <DueSign days={x.days} /></>]))
  return (
    <div className="ex-prose">
      {!page.md.trim() && <p className="dim">Nothing written yet</p>}
      {page.md.split('\n').map((l, i) => {
        const m = parseLine(l)
        if (m.kind === 'blank') return null
        if (m.kind === 'h1' || m.kind === 'h2') return <h3 key={i} data-line={i} tabIndex={-1}>{m.text}</h3>
        if (m.kind === 'check')
          return (
            <button key={i} type="button" className="check" role="checkbox" aria-checked={m.done} onClick={() => ctx.hub.savePage(page.id, flipCheck(page.md, i), page.rev)}>
              <span>
                {m.text}
                {dues.get(i)}
              </span>
            </button>
          )
        return <p key={i} data-item={m.kind === 'item' || undefined}><Wiki ctx={ctx} text={m.text} />{dues.get(i)}</p>
      })}
    </div>
  )
}

// ---- beside the page

function Due({ ctx, text, input, jump }: { ctx: Ctx; text: string; input: RefObject<HTMLInputElement | null>; jump: (line: number) => void }) {
  const { v } = ctx.hub
  const dues = useMemo(() => duesOf(text, v.now.iso), [text, v.now.iso])
  // Today, then the days of this week still to come.
  const week = ['Today', ...DAY.slice(v.now.day + 1)]
  const todos = ctx.todos.filter((t) => week.includes(t.when) && !t.done).sort((a, b) => week.indexOf(a.when) - week.indexOf(b.when))
  return (
    <Panel name="Due" right={dues.length ? 'from this page' : 'to dos this week'} className="ex-due">
      {dues.length > 0
        ? dues.map((x) => (
            <button key={`${x.line}${x.what}`} type="button" className="due" onClick={() => jump(x.line)}>
              <span className="tt">
                <b>{x.what}</b>
                <span>
                  {x.from}, {x.when}
                </span>
              </span>
              <DueSign days={x.days} />
            </button>
          ))
        : (
          <ul className="ex-todos">
            {todos.map((t) => (
              <TodoRow key={t.id} ctx={ctx} t={t} brief />
            ))}
            {!todos.length && <li className="dim">{wait(ctx, 'todos') ?? 'Nothing. A line that ends in a date shows up here'}</li>}
          </ul>
        )}
      <AddTodo ctx={ctx} day="sun" inputRef={input} label="Add for this week" hint="Add a to do for this week" />
    </Panel>
  )
}

function Chips({ label, value, onPick }: { label: string; value: Ink; onPick: (i: Ink) => void }) {
  return (
    <span className="ex-chips" role="group" aria-label={`Color of ${label}`}>
      {INKS.map(([ink, name]) => (
        <button key={ink} type="button" aria-pressed={ink === value} aria-label={name} title={name} style={{ '--c': `var(--${ink})` } as CSSProperties} onClick={() => onPick(ink)} />
      ))}
    </span>
  )
}

function Colors({ ctx, inks }: { ctx: Ctx; inks: Inks }) {
  const { template } = ctx.c.values
  const save = (next: Partial<Inks>) => ctx.c.set('inks', JSON.stringify({ ...inks, ...next }))
  const parts = partsOf(template)
  return (
    <Panel name="Colors" className="grow ex-colors" right={<button type="button" className="ex-lk" onClick={() => ctx.setUi({ side: 'due' })}>Done</button>}>
      <Field key={template} label="Template" name="Line" start={template} keep cmd={(t) => ctx.c.set('template', t)} read={(t) => (partsOf(t).length > 1 ? null : { text: 'Split the parts by ->', bad: true })} />
      <p className="dim">Parts are split by -&gt;. Each one gets its own color.</p>
      {parts.map((p, i) => (
        <div key={`${i}${p}`} className="ink">
          <b style={inkStyle(inkOf(inks, i))}>{p}</b>
          <Chips label={p} value={inkOf(inks, i)} onPick={(ink) => save({ parts: inks.parts.map((x, k) => (k === i % inks.parts.length ? ink : x)) })} />
        </div>
      ))}
      <div className="ink">
        <b style={inkStyle(inks.heading)} data-bold>
          # Headings
        </b>
        <Chips label="headings" value={inks.heading} onPick={(heading) => save({ heading })} />
      </div>
      <h3>My words</h3>
      {inks.words.map(([word, ink], i) => (
        <div key={word} className="ink">
          <b style={inkStyle(ink)}>
            {word}
            <button type="button" className="x" aria-label={`Remove ${word}`} onClick={() => save({ words: inks.words.filter((_, k) => k !== i) })}>
              ×
            </button>
          </b>
          <Chips label={word} value={ink} onPick={(to) => save({ words: inks.words.map((w, k) => (k === i ? [w[0], to] : w)) })} />
        </div>
      ))}
      <Field
        label="Add a word"
        hint="Add a word, then Enter"
        cmd={(w) => save({ words: [...inks.words, [w, 'go']] })}
        read={(w) => (inks.words.some(([x]) => x.toLowerCase() === w.toLowerCase()) ? { text: 'It is already here', bad: true } : null)}
      />
      <div className="ex-bs">
        <button type="button" className="ex-b" disabled={ctx.c.values.inks === DEFAULTS.inks && template === DEFAULTS.template} onClick={() => (ctx.c.set('inks', DEFAULTS.inks), ctx.c.set('template', DEFAULTS.template))}>
          Back to the first colors
        </button>
      </div>
    </Panel>
  )
}

function Library({ ctx }: { ctx: Ctx }) {
  const { hub } = ctx
  const { pages, page } = hub
  const tree = useNoteTree(hub)
  const [date, setDate] = useState(readAutoDate)
  const form = (r: NoteRow | 'top') => (
    <Field label={r === 'top' ? 'New page title' : `${r.add?.say} in ${r.label}`} autoFocus cmd={(t) => tree.create(r, t, date)} onDone={() => tree.setForm(null)}>
      {r !== 'top' && r.kind === 'ws' && (
        <button type="button" className="ex-b" aria-pressed={date} onClick={() => setDate(!date)}>
          Auto-date
        </button>
      )}
    </Field>
  )
  return (
    <Panel name="Pages" className="ex-lib" right={<button type="button" className="ex-lk" onClick={() => tree.press('top')}>New page</button>}>
      <Seg label="Folders" value={tree.view} of={[['dates', 'By date'], ['workspaces', 'By workspace']]} onPick={tree.setView} />
      {tree.form === 'top' && form('top')}
      <nav aria-label="All pages">
        {!pages.length && <p className="dim">{wait(ctx, 'notes') ?? 'No pages yet'}</p>}
        {tree.rows.map((r) => (
          <div key={r.key} className="node" data-kind={r.kind} data-now={r.now || undefined} style={{ '--d': r.depth, ...(r.ws ? { '--c': `var(--${r.ws}, var(--key))` } : {}) } as CSSProperties}>
            {r.page ? (
              <button type="button" className="ex-row go" title={r.page.path} aria-current={r.page.id === page.id ? 'page' : undefined} onClick={() => ctx.run(noteCmd(pages, r.page!.id))}>
                <span className="t">{r.label}</span>
                <span className="m">{r.meta || (tree.view === 'workspaces' ? (r.page.loaded ? size(r.page.md) : r.page.edited) : '')}</span>
              </button>
            ) : (
              <div className="folder">
                <button type="button" aria-expanded={r.open} onClick={() => tree.toggle(r)}>
                  {r.label}
                  {r.now && r.kind === 'week' && <i> now</i>}
                </button>
                <span className="dim">{r.count}</span>
                {r.add && (
                  <button type="button" className="ex-ic" aria-label={`${r.add.say} in ${r.label}`} title={r.add.say} onClick={() => tree.press(r)}>
                    +
                  </button>
                )}
              </div>
            )}
            {tree.form === r.key && form(r)}
          </div>
        ))}
      </nav>
    </Panel>
  )
}

export function NotesPage({ ctx }: { ctx: Ctx }) {
  const { d, hub, run, ui, setUi } = ctx
  const { page, v } = hub
  const mode = d.state.noteMode
  const add = useRef<HTMLInputElement>(null)
  const editor = useRef<PadApi | null>(null)
  /** The page's text as it is typed, read by the panels beside it before it is saved. */
  const [draft, setDraft] = useState<{ of: string; text: string } | null>(null)
  const [typed, setTyped] = useState<{ of: string; is: Typed } | null>(null)
  const isBlank = page.id === BLANK || !page.id
  const { saver } = ctx
  useEffect(() => {
    saver.set(() => editor.current?.save())
    return () => saver.set(null)
  }, [saver])
  useKeys(d, { a: () => add.current?.focus(), ...(isBlank ? {} : Object.fromEntries(SIDE_TABS.map(([id], i) => [String(i + 1), () => (setUi({ side: 'pages' }), run(`side ${id}`))]))) })
  const file = ui.file?.id === page.id ? ui.file.is : null
  const here = hub.linksHere(page).length
  const checks = useMemo(() => fromMarkdown(page.md).filter((b) => b.kind === 'check'), [page.md])
  const inks = useMemo(() => readInks(ctx.c.values.inks), [ctx.c.values.inks])
  const conflict = page.state === 'conflict'
  // The text an editor started from; a page reloaded from its file is another one.
  const open = `${page.id}:${page.rev}:${conflict}${file ?? ''}`
  // Live, the open page's own last commit.
  const committedMs = useCommitTime(d, page.path, page.edited)
  const committed = d.live ? committedMs && commitWord(committedMs, d.state.data.now) : v.notePanels.history[0]?.time
  const ready = !!page.id && page.loaded
  const text = draft?.of === open ? draft.text : page.md

  /** Goes to a line, in the source or the preview. */
  const jump = (line: number) => {
    if (editor.current) return editor.current.jump(line)
    const h = document.querySelector<HTMLElement>(`.ex-prose [data-line="${line}"]`)
    h?.scrollIntoView({ block: 'nearest' })
    h?.focus()
  }
  // The blank page has no pages beside it.
  const beside = isBlank && ui.side === 'pages' ? 'due' : ui.side
  const side = (to: typeof ui.side) => (
    <button key={to} type="button" className="ex-b" aria-pressed={ui.side === to} onClick={() => setUi({ side: ui.side === to ? 'due' : to })}>
      {to === 'pages' ? 'Pages' : 'Colors'}
    </button>
  )
  return (
    <div className="ex-notes">
      <Panel
        name={isBlank ? 'Notes' : page.title}
        label={isBlank ? 'Notes' : page.title || 'Page'}
        focal
        className="ex-page"
        head={
          <span className="ex-bs">
            <button type="button" className="ex-b" data-main disabled={!ready || (!isBlank && mode !== 'edit')} onClick={() => editor.current?.insert(ctx.c.values.template)}>
              Add template
            </button>
            {side('colors')}
            {!isBlank && side('pages')}
          </span>
        }
        right={!isBlank && <Seg label="Show the note as" value={mode} of={[['edit', 'Edit'], ['preview', 'Preview']]} onPick={(m) => run(m)} />}
      >
        {page.state === 'failed' && (
          <div className="ex-file">
            <span>Not saved yet: the last save failed</span>
            <button type="button" className="ex-b" onClick={() => void hub.flushNotes()}>
              Retry
            </button>
          </div>
        )}
        {(conflict || file) && (
          <div className="ex-file">
            <span>{conflict ? 'The file changed outside Waypoint' : file === 'same' ? 'The file matches this page' : 'The file is different from this page'}</span>
            {(conflict || file === 'differs') && (
              <span className="ex-bs">
                <Cmd ctx={ctx} cmd="page reload" text="Reload" />
                <Cmd ctx={ctx} cmd="page keep" text="Keep mine" />
              </span>
            )}
          </div>
        )}
        {!page.id ? (
          <p className="dim">{wait(ctx, 'notes') ?? 'Loading…'}</p>
        ) : !page.loaded ? (
          <p className="dim">Loading page…</p>
        ) : isBlank || mode === 'edit' ? (
          <>
            <Pad key={open} page={page} inks={inks} paint={paint} iso={v.now.iso} save={hub.savePage} flush={hub.flushNotes} onTyped={(is) => setTyped({ of: open, is })} onText={(t) => setDraft({ of: open, text: t })} apiRef={editor} onSave={() => run('page save')} />
            <p className="ex-saved dim" role="status">
              {savedWord(page, typed?.of === open ? typed.is : null, v.now.time)}
            </p>
          </>
        ) : (
          <Preview ctx={ctx} page={page} />
        )}
      </Panel>
      <div className="ex-col">
        {beside === 'colors' && <Colors ctx={ctx} inks={inks} />}
        {beside === 'pages' && (
          <>
            <Library ctx={ctx} />
            <NoteSide ctx={ctx} jump={jump} out={linksOut(page.md)} open={checks.filter((b) => b.kind === 'check' && !b.done).length} done={checks.filter((b) => b.kind === 'check' && b.done).length}>
              {!!page.id && (
                <>
                  <p className="dim">
                    {crumbs(page.path).join(' / ')}
                    {crumbs(page.path).length > 0 && ', '}
                    {here === 1 ? '1 page links' : `${here || 'no'} pages link`} here
                    {committed ? `, committed ${committed}` : ''}
                  </p>
                  <div className="ex-bs">
                    {!d.live && <Cmd ctx={ctx} cmd="page check" text="Check file" />}
                    <Sure ctx={ctx} cmd="page rm" text="Delete page" disabled={hub.pages.length < 2} />
                  </div>
                </>
              )}
            </NoteSide>
          </>
        )}
        {beside === 'due' && (
          <>
            <Due ctx={ctx} text={text} input={add} jump={jump} />
            <WeekPanel ctx={ctx} className="grow" />
          </>
        )}
      </div>
    </div>
  )
}
