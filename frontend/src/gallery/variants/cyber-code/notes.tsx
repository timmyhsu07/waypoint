// Cyber code: Notes. The library as a tree of numbered lines, the page as live markdown source with its syntax colored
// (or drawn, in preview), and what belongs to it beside it. The text saves 1 s after the last key.

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { flusher } from '../../../flush'
import { readAutoDate } from '../../../notes/newpage'
import { fromMarkdown, linksOut, size, type Page } from '../../kit/notes'
import { useKeys } from '../../kit/keys'
import { crumbs, type NoteRow } from '../../kit/dates'
import { useNoteTree } from '../../kit/noteTree'
import { daysAgo, useCommitTime } from '../../kit/liveMore'
import { DAY } from '../../kit/rules'
import { SIDE_TABS, flipCheck, isUrgent, noteCmd, parseLine, whenText } from './helpers'
import { NoteSide, Wiki } from './notes-side'
import { wait } from './ctx'
import { Spare } from './fx'
import { AddTodo, Cmd, Field, Frame, Head, Seg, Sure, type Ctx } from './parts'

/** One line of source with its syntax roles; the characters are exactly the file's. */
function SourceLine({ text }: { text: string }) {
  const m = parseLine(text)
  if (m.kind === 'h1' || m.kind === 'h2') return <b className="k">{text}</b>
  if (m.kind === 'check') return <><span className="osd flat">{text.slice(0, 6)}</span><span className={m.done ? 'dn' : ''}>{m.text}</span></>
  return <>{text.split(/(\[\[[^\]]+\]\])/).map((p, i) => <span key={i} className={p.startsWith('[[') ? 'k' : undefined}>{p}</span>)}{'\u200b'}</>
}

/** Typing stays in here; the hub gets it 1 s after the last key, or at once on Cmd S or `page save`. */
function Source({ ctx, page }: { ctx: Ctx; page: Page }) {
  const { hub, saver } = ctx
  const [text, setText] = useState(page.md)
  const [state, setState] = useState<'saved' | 'typing' | null>(null)
  const latest = useRef({ text, dirty: false, save: hub.savePage })
  useEffect(() => {
    latest.current.save = hub.savePage
  })
  useEffect(() => {
    const now = latest.current
    const flush = () => {
      if (!now.dirty) return
      now.dirty = false
      now.save(page.id, now.text, page.rev)
    }
    saver.set(() => {
      flush()
      setState('saved')
    })
    // Leaving the page or the editor saves what was typed.
    return () => {
      saver.set(null)
      flush()
    }
  }, [page.id, page.rev, saver])
  // Nothing typed here since the last save: show what the page holds now (its file reloaded, or text saved as the editor redrew).
  useEffect(() => {
    if (!latest.current.dirty) setText(page.md)
  }, [page.md])
  // Typed a moment before the window hides: saved at once.
  const { flushNotes } = hub
  useEffect(() => flusher.on(() => (saver.get()?.(), flushNotes())), [flushNotes, saver])
  useEffect(() => {
    if (state !== 'typing') return
    const t = window.setTimeout(() => saver.get()?.(), 1000)
    return () => window.clearTimeout(t)
  }, [text, state, saver])
  return (
    <>
      <div className="cc-src">
        <div className="ed">
          <div className="hl" aria-hidden>
            {text.split('\n').map((l, i) => (
              <div key={i} data-n={i + 1}>
                <SourceLine text={l} />
              </div>
            ))}
          </div>
          <textarea
            aria-label={`Edit ${page.title}`}
            readOnly={!page.loaded}
            spellCheck={false}
            value={text}
            onChange={(e) => {
              latest.current.text = e.target.value
              latest.current.dirty = true
              setText(e.target.value)
              setState('typing')
            }}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
                e.preventDefault()
                ctx.run('page save')
              }
            }}
          />
        </div>
      </div>
      <div className="com" role="status">
        // {savedWord(page, state, hub.v.now.time)}
      </div>
    </>
  )
}

/** What the line under the editor says. "Saved" only once the page's own state says so. */
/** A commit's time today, else how long ago. */
const commitWord = (ms: number, now: number) => (daysAgo(ms, now) === 'today' ? new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : daysAgo(ms, now))

function savedWord(page: Page, typed: 'saved' | 'typing' | null, now: string): string {
  if (typed === 'typing') return 'not saved yet'
  if (page.state === 'conflict') return 'not saved: changed outside Waypoint'
  if (page.state === 'saving') return 'saving…'
  if (page.state !== 'saved') return 'not saved yet'
  return typed === 'saved' ? `saved ${now}` : page.edited ? `last saved ${page.edited}` : 'no changes'
}

function Preview({ ctx, page }: { ctx: Ctx; page: Page }) {
  return (
    <div className="cc-prose">
      {!page.md.trim() && <p className="com">// nothing written yet</p>}
      {page.md.split('\n').map((l, i) => {
        const m = parseLine(l)
        if (m.kind === 'blank') return null
        if (m.kind === 'h1' || m.kind === 'h2') return <h2 key={i} data-line={i} tabIndex={-1}>{m.text}</h2>
        if (m.kind === 'check')
          return (
            <button key={i} type="button" className="cc-line ck" role="checkbox" aria-checked={m.done} onClick={() => ctx.hub.savePage(page.id, flipCheck(page.md, i), page.rev)}>
              <span className="osd flat">{m.done ? '[x] ' : '[ ] '}</span>
              <span className={m.done ? 'dn' : ''}>{m.text}</span>
            </button>
          )
        return <p key={i}>{m.kind === 'item' && '- '}<Wiki ctx={ctx} text={m.text} /></p>
      })}
    </div>
  )
}

function Library({ ctx }: { ctx: Ctx }) {
  const { hub } = ctx
  const { pages, page } = hub
  const tree = useNoteTree(hub)
  const [date, setDate] = useState(readAutoDate)
  const form = (r: NoteRow | 'top') => (
    <Field label={r === 'top' ? 'New page title' : `${r.add?.say} in ${r.label}`} name="title" autoFocus cmd={(t) => tree.create(r, t, date)} onDone={() => tree.setForm(null)}>
      {r !== 'top' && r.kind === 'ws' && (
        <button type="button" className="cc-chip" aria-pressed={date} onClick={() => setDate(!date)}>
          Auto-date
        </button>
      )}
    </Field>
  )
  return (
    <Frame tag="LIBRARY" label="Pages" className="cc-lib">
      <nav aria-label="Pages">
        <Head title="pages">
          <button type="button" className="cc-cmd" onClick={() => tree.press('top')}>
            <i aria-hidden>+ </i>new page
          </button>
        </Head>
        <Seg label="Folders" value={tree.view} of={[['dates', 'by date'], ['workspaces', 'by workspace']]} onPick={tree.setView} />
        {!pages.length && <div className="com">{wait(ctx, 'notes') ?? '// no pages yet'}</div>}
        {tree.form === 'top' && form('top')}
        {tree.rows.map((r) => (
          <div key={r.key} className="cc-node" data-kind={r.kind} data-now={r.now || undefined} style={{ '--d': r.depth, ...(r.ws ? { '--c': `var(--${r.ws}, var(--key))` } : {}) } as CSSProperties}>
            {r.page ? (
              <button type="button" className="cc-line row" title={r.page.path} aria-current={r.page.id === page.id ? 'page' : undefined} onClick={() => ctx.run(noteCmd(pages, r.page!.id))}>
                <span className="t">{r.label.toLowerCase()}</span>
                <span className="m">{r.meta.toLowerCase() || (tree.view === 'workspaces' ? (r.page.loaded ? size(r.page.md) : r.page.edited) : '')}</span>
              </button>
            ) : (
              <div className="cc-folder">
                <button type="button" aria-expanded={r.open} onClick={() => tree.toggle(r)}>
                  <i aria-hidden>{r.open ? '▾' : '▸'}</i> {r.label.toLowerCase()}/{r.now && r.kind === 'week' && <b> now</b>}
                </button>
                <span className="com">{r.count}</span>
                {r.add ? (
                  <button type="button" className="cc-key" aria-label={`${r.add.say} in ${r.label}`} title={r.add.say} onClick={() => tree.press(r)}>
                    +
                  </button>
                ) : (
                  <span className="cc-key" aria-hidden />
                )}
              </div>
            )}
            {tree.form === r.key && form(r)}
          </div>
        ))}
      </nav>
      <Spare scene="code" />
      <section aria-label="Recent changes" className="cc-hist">
        <h2>recent changes</h2>
        {!hub.v.notePanels.history.length && <div className="com">{wait(ctx, 'notes') ?? '// none'}</div>}
        {hub.v.notePanels.history.slice(0, 8).map((h, i) => (
          <div key={`${h.time}${h.note}${i}`} className="cc-kv">
            <span className="com">{h.time}</span> {h.note}
          </div>
        ))}
      </section>
    </Frame>
  )
}

function ThisWeek({ ctx, input }: { ctx: Ctx; input: React.RefObject<HTMLInputElement | null> }) {
  // Today, then the days of this week still to come.
  const week = ['Today', ...DAY.slice(ctx.hub.v.now.day + 1)]
  const list = ctx.todos.filter((t) => week.includes(t.when)).sort((a, b) => Number(a.done) - Number(b.done) || week.indexOf(a.when) - week.indexOf(b.when))
  const done = list.filter((t) => t.done).length
  return (
    <Frame tag="WEEK" label="This week" className="cc-week">
      <Head title="this week">
        <span className="com" role="progressbar" aria-label="This week" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={done}>
          {wait(ctx, 'todos') ?? `// ${done} of ${list.length} done`}
        </span>
      </Head>
      <div className="list">
        {list.map((t) => (
          <button key={t.id} type="button" className="cc-line row" role="checkbox" aria-checked={t.done} aria-label={t.text} onClick={() => ctx.run(`done ${t.n}`)}>
            <span className="osd flat">{t.done ? '[x]' : '[ ]'}</span>
            <span className={`t${t.done ? ' dn' : ''}`}>{t.text}</span>
            <span className={isUrgent(t) ? 'hot' : 'com'}>{whenText(t.when)}</span>
          </button>
        ))}
      </div>
      <AddTodo ctx={ctx} day="sun" inputRef={input} label="Add for this week" />
    </Frame>
  )
}

export function NotesPage({ ctx }: { ctx: Ctx }) {
  const { d, hub, run, ui } = ctx
  const { page, v } = hub
  const mode = d.state.noteMode
  const add = useRef<HTMLInputElement>(null)
  useKeys(d, { a: () => add.current?.focus(), ...Object.fromEntries(SIDE_TABS.map(([id], i) => [String(i + 1), () => run(`side ${id}`)])) })
  const file = ui.file?.id === page.id ? ui.file.is : null
  const here = hub.linksHere(page).length
  const checks = useMemo(() => fromMarkdown(page.md).filter((b) => b.kind === 'check'), [page.md])
  const conflict = page.state === 'conflict'
  const commit = v.notePanels.history[0]
  // Live, the open page's own last commit.
  const committedMs = useCommitTime(d, page.path, page.edited)
  const committed = d.live ? committedMs && commitWord(committedMs, d.state.data.now) : commit?.time

  /** Goes to a heading, in the source or the preview. */
  const jump = (line: number) => {
    const el = document.querySelector<HTMLTextAreaElement>('.cc-src textarea')
    if (!el) {
      const h = document.querySelector<HTMLElement>(`.cc-prose [data-line="${line}"]`)
      h?.scrollIntoView({ block: 'nearest' })
      h?.focus()
      return
    }
    const lines = el.value.split('\n')
    const from = lines.slice(0, line).reduce((k, l) => k + l.length + 1, 0)
    el.focus()
    el.setSelectionRange(from, from + (lines[line]?.length ?? 0))
  }
  return (
    <div className="cc-notes">
      <Library ctx={ctx} />
      <Frame tag="PAGE" label={page.title || 'Page'} focal className="cc-page">
        <div className="cc-head">
          <h1 className="cc-h1">{page.title || 'Notes'}</h1>
          <Seg label="Show the note as" value={mode} of={[['edit', 'edit'], ['preview', 'preview']]} onPick={(m) => run(m)} />
        </div>
        {!!page.id && (
          <div className="com meta">
            <span>
              // {crumbs(page.path).join(' / ').toLowerCase()}
              {crumbs(page.path).length > 0 && ', '}
              {here === 1 ? '1 page links' : `${here || 'no'} pages link`} here
              {committed ? `, committed ${committed}` : ''}
            </span>
            <span className="cc-cmds">
              {!d.live && <Cmd ctx={ctx} cmd="page check" text="check file" />}
              <Sure ctx={ctx} cmd="page rm" text="page rm" disabled={hub.pages.length < 2} />
            </span>
          </div>
        )}
        {page.state === 'failed' && <div className="hot">not saved yet: the last save failed</div>}
        {conflict && (
          <div className="cc-filebar">
            <span>the file changed outside Waypoint</span>
            <span className="cc-cmds">
              <Cmd ctx={ctx} cmd="page reload" text="reload" />
              <Cmd ctx={ctx} cmd="page keep" text="keep mine" />
            </span>
          </div>
        )}
        {file && !conflict && (
          <div className="cc-filebar">
            {file === 'same' ? (
              <span className="com">// the file matches this page</span>
            ) : (
              <>
                <span>the file is different from this page</span>
                <span className="cc-cmds">
                  <Cmd ctx={ctx} cmd="page reload" text="reload" />
                  <Cmd ctx={ctx} cmd="page keep" text="keep mine" />
                </span>
              </>
            )}
          </div>
        )}
        {!page.id ? (
          <div className="com">{wait(ctx, 'notes') ?? '// no pages yet'}</div>
        ) : !page.loaded ? (
          <div className="com">// loading page…</div>
        ) : mode === 'edit' ? (
          <Source key={`${page.id}:${page.rev}:${conflict}${file ?? ''}`} ctx={ctx} page={page} />
        ) : (
          <Preview ctx={ctx} page={page} />
        )}
      </Frame>
      <div className="cc-side">
        <NoteSide ctx={ctx} jump={jump} out={linksOut(page.md)} open={checks.filter((b) => b.kind === 'check' && !b.done).length} done={checks.filter((b) => b.kind === 'check' && b.done).length} />
        <ThisWeek ctx={ctx} input={add} />
      </div>
    </div>
  )
}
