// Cyber mono, Notes: pages and this week's to dos on the left, the page in the middle, what belongs to it on the right.

import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { flusher } from '../../../flush'
import { weekPage } from '../../kit/agenda'
import type { Hub } from '../../kit/hub'
import { useKeys } from '../../kit/keys'
import { daysAgo, useCommitTime } from '../../kit/liveMore'
import { fromMarkdown, size, type Page } from '../../kit/notes'
import { DAY } from '../../kit/rules'
import { hour12, orWait } from './helpers'
import { NoteSide } from './notes-side'
import { AddTodo, Check, Confirm, Due, Field, Frame, Head, Lead, Meter, Seg, Switch, Waiting, type PageProps } from './parts'
import { NOTE_TABS, recall, remember, type TabId } from './settings'

/** "5 PM" for today, else "yesterday" or "12 days ago". */
const when = (ms: number, now: number) => {
  const at = new Date(ms)
  return daysAgo(ms, now) === 'today' ? hour12(at.getHours() + at.getMinutes() / 60) : daysAgo(ms, now)
}
const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function Inline({ text, hub, onMissing }: { text: string; hub: Hub; onMissing: (title: string) => void }) {
  return (
    <>
      {text.split(/(\[\[[^\]]+\]\])/g).map((part, i) => {
        const m = /^\[\[([^\]]+)\]\]$/.exec(part)
        if (!m) return <Fragment key={i}>{part}</Fragment>
        const target = hub.pages.find((r) => r.title === m[1])
        return (
          <button key={i} type="button" className="cm-wiki" data-missing={!target || undefined} title={target ? undefined : `Create ${m[1]}`} onClick={() => (target ? hub.openPage(target.id) : onMissing(m[1]))}>
            {m[1]}
          </button>
        )
      })}
    </>
  )
}

/** Live: what to say while the file does not hold the page's text. */
const UNSAVED = { saving: 'Saving', unsaved: 'Not saved yet', failed: 'Not saved yet: the last save failed', conflict: 'Not saved: the file changed outside Waypoint' }

/** The page's text. Typing stays in here; the hub gets it 1 s after the last key, or at once on Cmd S. */
function Editor({ d, hub, page }: PageProps & { page: Page }) {
  const [text, setText] = useState(page.md)
  const [state, setState] = useState<'saved' | 'typing' | null>(null)
  const latest = useRef({ text, dirty: false, save: hub.savePage })
  const save = () => {
    if (!latest.current.dirty) return
    latest.current.dirty = false
    latest.current.save(page.id, latest.current.text, page.rev)
    setState('saved')
  }
  const saveRef = useRef(save)
  useEffect(() => {
    latest.current.save = hub.savePage
    saveRef.current = save
  })
  useEffect(() => {
    if (state !== 'typing') return
    const t = window.setTimeout(() => saveRef.current(), 1000)
    return () => window.clearTimeout(t)
  }, [text, state])
  // Leaving the page or the editor saves what was typed.
  useEffect(() => {
    const now = latest.current
    return () => {
      if (now.dirty) now.save(page.id, now.text, page.rev)
    }
  }, [page.id, page.rev])
  // Nothing typed here since the last save: show what the page holds now (its file reloaded, or text saved as the editor redrew).
  useEffect(() => {
    if (!latest.current.dirty) setText(page.md)
  }, [page.md])
  // Typed a moment before the window hides: saved at once.
  const { flushNotes } = hub
  useEffect(() => flusher.on(() => (saveRef.current(), flushNotes())), [flushNotes])
  return (
    <>
      <textarea
        className="cm-src"
        aria-label={`Edit ${page.title}`}
        readOnly={!page.loaded}
        value={text}
        spellCheck={false}
        onChange={(e) => {
          setText(e.target.value)
          latest.current.text = e.target.value
          latest.current.dirty = true
          setState('typing')
        }}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
            e.preventDefault()
            save()
            if (!d.live) d.doAct('Saved', page.title)
          }
        }}
      />
      <p className="cm-soft" role="status">
        {state === 'typing' ? 'Not saved yet' : d.live && page.state !== 'saved' ? UNSAVED[page.state] : state === 'saved' ? `Saved ${hub.v.now.time}` : `Last saved ${page.edited}`}
      </p>
    </>
  )
}

function Tree({ d, hub }: PageProps) {
  const { pages, page, v } = hub
  const folders = ['This week', ...hub.workspaces.map((w) => w.name)]
  const [shut, setShut] = useState<Record<string, boolean>>({})
  const [form, setForm] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [auto, setAuto] = useState(true)
  const toggle = (f: string) => {
    setForm(form === f ? null : f)
    setTitle('')
  }
  const add = (folder: string) => {
    const t = title.trim()
    const id = hub.workspaces.find((w) => w.name === folder)?.id
    if (form === 'week') {
      const w = weekPage(pages, v.now.iso, t)
      hub.addPage(w.title, folder, w.path)
    } else {
      const date = id && auto ? `${v.now.iso} ` : ''
      hub.addPage(`${date}${t}`, folder, id ? `workspaces/${id}/${date}${slug(t)}.md` : `${slug(t)}.md`)
    }
    setForm(null)
    setTitle('')
  }
  const newForm = (folder: string, dated: boolean) => (
    <div className="cm-newpage">
      <Field label={form === 'week' ? 'Week page title' : 'Page title'} autoFocus value={title} onChange={setTitle} go="Add" disabled={!title.trim()} onCancel={() => setForm(null)} onSubmit={() => add(folder)} />
      {dated && <Switch label="Auto-date" on={auto} onClick={() => setAuto(!auto)} />}
    </div>
  )
  const leaf = (x: Page) => (
    <button key={x.id} type="button" className="cm-page-row" aria-current={x.id === page.id ? 'page' : undefined} onClick={() => hub.openPage(x.id)}>
      <span className="cm-clip">{x.title}</span>
      <Lead />
      <span>{x.loaded ? size(x.md) : x.edited}</span>
    </button>
  )
  return (
    <>
      <Head n="01" title="Pages">
        <button type="button" className="cm-wiki" onClick={() => toggle('top')}>
          + New page
        </button>
      </Head>
      <Waiting d={d} group="notes" what="pages">
        {pages.length === 0 && <p className="cm-soft">No pages yet</p>}
      </Waiting>
      <nav className="cm-tree" aria-label="Pages">
        {form === 'top' && newForm('Pages', false)}
        {pages.filter((p) => !folders.includes(p.folder)).map(leaf)}
        {folders.map((f) => (
          <div key={f} className="cm-folder">
            <div className="cm-folder-head">
              <button type="button" className="cm-fold" aria-expanded={!shut[f]} onClick={() => setShut({ ...shut, [f]: !shut[f] })}>
                {f}
              </button>
              {f === 'Academic' && (
                <button type="button" className="cm-wiki" onClick={() => toggle('week')}>
                  + Week
                </button>
              )}
              {f !== 'This week' && (
                <button type="button" className="cm-wiki" aria-label={`New page in ${f}`} onClick={() => toggle(f)}>
                  + Page
                </button>
              )}
            </div>
            {(form === f || (form === 'week' && f === 'Academic')) && newForm(f, form !== 'week')}
            {!shut[f] && pages.filter((p) => p.folder === f).map(leaf)}
          </div>
        ))}
      </nav>
    </>
  )
}

export function NotesPage({ d, hub }: PageProps) {
  const { page, pages, v } = hub
  const mode = d.state.noteMode
  const [tab, setTabState] = useState<TabId>(() => NOTE_TABS.find((t) => t.id === recall('notes-tab'))?.id ?? 'links')
  const [check, setCheck] = useState<{ id: string; same: boolean } | null>(null)
  // Live, the store knows when the file changed; the gallery finds out on Check the file.
  const outside = d.live ? (page.state === 'conflict' ? { same: false } : null) : check?.id === page.id ? check : null
  const none = !page.id
  const waiting = d.live && (none || !page.loaded)
  const heads = useRef<Record<string, HTMLHeadingElement | null>>({})
  const add = useRef<HTMLInputElement>(null)
  const setTab = (t: TabId) => {
    setTabState(t)
    remember('notes-tab', t)
  }
  useKeys(d, { a: () => add.current?.focus(), ...Object.fromEntries(NOTE_TABS.map((t, i) => [String(i + 1), () => setTab(t.id)])) })

  const blocks = useMemo(() => fromMarkdown(page.md), [page.md])
  const committed = useCommitTime(d, page.path, page.edited)
  const here = hub.linksHere(page)
  // Today and the days left up to Sunday.
  const weekDays = ['Today', ...DAY.slice(v.now.day + 1)]
  const week = hub.todos.filter((t) => weekDays.includes(t.when)).sort((a, b) => Number(a.done) - Number(b.done) || weekDays.indexOf(a.when) - weekDays.indexOf(b.when))
  const done = week.filter((t) => t.done).length
  const create = (t: string) => hub.addPage(t, page.folder, `${page.path.replace(/[^/]+$/, '')}${slug(t)}.md`)

  return (
    <div className="cm-notes">
      <Frame label="Pages and to dos" spine={orWait(d, 'notes', 'pages', `${pages.length} pages`)} share={0} className="cm-lib">
        <Tree d={d} hub={hub} />
        <Head n="02" title="This week">
          {orWait(d, 'todos', 'to dos', `${done} of ${week.length} done`)}
        </Head>
        <Meter share={week.length ? done / week.length : 0} label="This week" />
        <ul className="cm-list cm-ruled cm-lib-todos">
          {week.map((t) => (
            <li key={t.id} data-done={t.done || undefined}>
              <Check done={t.done} label={t.text} onClick={() => d.toggleTodo(t.id)} />
              <span className="cm-grow">{t.text}</span>
              <Due when={t.when} urgent={t.urgent && !t.done} />
            </li>
          ))}
        </ul>
        <AddTodo d={d} hub={hub} label="Add" day="sun" inputRef={add} />
      </Frame>
      <Frame label={page.title} spine={page.folder} share={1} focal className="cm-page">
        {!none && <div className="cm-page-head">
          <div>
            <h1 className="cm-h1">{page.title}</h1>
            <p className="cm-soft">{page.path}</p>
            <p className="cm-soft">
              {here.length === 0 ? 'No page links' : here.length === 1 ? '1 page links' : `${here.length} pages link`} here.{d.live ? committed !== null && ` Committed ${when(committed, d.state.data.now)}` : v.notePanels.history[0] && ` Committed ${v.notePanels.history[0].time}`}
            </p>
          </div>
          <div className="cm-page-acts">
            <Seg label="Mode" options={[{ id: 'edit', label: 'Edit' }, { id: 'preview', label: 'Preview' }] as const} value={mode} onPick={d.setNoteMode} />
            <div className="cm-row">
              {!d.live && (
                <button type="button" className="cm-btn cm-btn-low" onClick={() => setCheck({ id: page.id, same: !hub.fileDiffers(page.id) })}>
                  Check the file
                </button>
              )}
              <Confirm low label="Delete" sure="Delete it?" disabled={pages.length < 2} onYes={() => hub.deletePage(page)} />
            </div>
          </div>
        </div>}
        {d.live && page.state === 'failed' && <p className="cm-notice cm-bad">Not saved yet: the last save failed</p>}
        {outside &&
          (outside.same ? (
            <p className="cm-notice">The file matches this page</p>
          ) : (
            <div className="cm-notice">
              <span className="cm-grow">The file changed outside Waypoint</span>
              <button type="button" className="cm-btn cm-btn-low" onClick={() => (hub.reloadPage(page.id), setCheck(null), d.live || d.doAct('Reloaded', page.title))}>
                Reload
              </button>
              <button type="button" className="cm-btn cm-btn-low" onClick={() => (hub.keepMine(page.id), setCheck(null), d.live || d.doAct('Kept', `your ${page.title}`))}>
                Keep mine
              </button>
            </div>
          ))}
        {waiting ? (
          <p className="cm-soft">{none ? orWait(d, 'notes', 'pages', 'No pages yet') : 'Loading the page'}</p>
        ) : mode === 'edit' ? (
          <Editor key={`${page.id}:${page.rev}:${page.state === 'conflict'}${!d.live && outside ? 1 : 0}`} d={d} hub={hub} page={page} />
        ) : (
          <div className="cm-prose" tabIndex={0} aria-label="Preview">
            {blocks.length === 0 && <p className="cm-soft">Nothing written yet</p>}
            {blocks.map((b, i) =>
              b.kind === 'h' ? (
                <h2 key={i} ref={(el) => void (heads.current[b.text] = el)}>
                  {b.text}
                </h2>
              ) : b.kind === 'check' ? (
                <div key={i} className="cm-pcheck" data-done={b.done || undefined}>
                  <span className="cm-pbox" aria-hidden />
                  <span>
                    <span className="cm-sr">{b.done ? 'Done: ' : 'Open: '}</span>
                    <Inline text={b.text} hub={hub} onMissing={create} />
                  </span>
                </div>
              ) : (
                <p key={i}>
                  <Inline text={b.text} hub={hub} onMissing={create} />
                </p>
              ),
            )}
          </div>
        )}
      </Frame>
      <NoteSide
        d={d}
        hub={hub}
        tab={tab}
        setTab={setTab}
        blocks={blocks}
        here={here}
        create={create}
        goHeading={(h) => {
          d.setNoteMode('preview')
          window.requestAnimationFrame(() => heads.current[h]?.scrollIntoView({ block: 'start' }))
        }}
      />
    </div>
  )
}
