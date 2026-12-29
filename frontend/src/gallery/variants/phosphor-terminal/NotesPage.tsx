// Notes: the page in its window, numbered source or preview, with the tree of folders on one side and what
// surrounds the page (links, outline, history) and this week's to dos on the other.

import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { flusher } from '../../../flush'
import type { Hub } from '../../kit/hub'
import { crumbs } from '../../kit/dates'
import { duesOf } from '../../kit/dues'
import { DueSign } from '../../kit/DueSign'
import { useKeys } from '../../kit/keys'
import { daysAgo, useCommitTime } from '../../kit/liveMore'
import { fromMarkdown, type Page } from '../../kit/notes'
import type { Demo } from '../../useDemo'
import { waiting } from './live'
import { NoteSide, NoteTree } from './NoteSides'
import { Confirm, Icon } from './parts'
import { SIDE_TABS, recall, remember, type SideTab } from './settings'

function Inline({ text, hub, onMissing }: { text: string; hub: Hub; onMissing: (title: string) => void }) {
  return (
    <>
      {text.split(/(\[\[[^\]]+\]\])/g).map((part, i) => {
        const m = /^\[\[([^\]]+)\]\]$/.exec(part)
        if (!m) return <Fragment key={i}>{part}</Fragment>
        const to = hub.pages.find((r) => r.title === m[1])
        return (
          <button key={i} type="button" className={to ? 'pt-link' : 'pt-link pt-missing'} title={to ? undefined : `Create ${m[1]}`} onClick={() => (to ? hub.openPage(to.id) : onMissing(m[1]))}>
            {m[1]}
          </button>
        )
      })}
    </>
  )
}

/** The markdown with its line numbers: a text field laid exactly over the numbered lines, which carry the color.
 *  Typing stays in here; the hub gets it 1 s after the last key, or at once on Cmd S. */
function Editor({ d, hub, page, onState }: { d: Demo; hub: Hub; page: Page; onState: (s: string) => void }) {
  const [text, setText] = useState(page.md)
  const latest = useRef({ text, dirty: false, save: hub.savePage })
  const said = useRef(onState)
  useEffect(() => {
    latest.current.save = hub.savePage
    said.current = onState
  })
  const { time, iso } = hub.v.now
  const dues = useMemo(() => new Map(duesOf(text, iso).map((x) => [x.line, x.days])), [text, iso])
  const save = useRef(() => {})
  useEffect(() => {
    save.current = () => {
      if (!latest.current.dirty) return
      latest.current.dirty = false
      latest.current.save(page.id, latest.current.text, page.rev)
      // Live, only the page's own state says it is saved.
      said.current(d.live ? '' : `Saved ${time}`)
    }
  })
  useEffect(() => {
    if (!latest.current.dirty) return
    const t = window.setTimeout(() => save.current(), 1000)
    return () => window.clearTimeout(t)
  }, [text])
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
  useEffect(() => flusher.on(() => (save.current(), flushNotes())), [flushNotes])
  return (
    <div className="pt-editor">
      <div className="pt-source">
        <ol aria-hidden>
          {text.split('\n').map((l, i) => (
            <li key={i} data-kind={l.startsWith('#') ? 'h' : /^- \[x\]/i.test(l) ? 'done' : undefined}>
              <code>
                {l || ' '}
                {dues.has(i) && <DueSign days={dues.get(i)!} still over />}
              </code>
            </li>
          ))}
        </ol>
        <textarea
          aria-label={`Edit ${page.title}`}
          readOnly={!page.loaded}
          value={text}
          spellCheck={false}
          onChange={(e) => {
            setText(e.target.value)
            latest.current.text = e.target.value
            latest.current.dirty = true
            onState('Not saved yet')
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
              e.preventDefault()
              save.current()
              if (!d.live) d.doAct('Saved', page.title)
            }
          }}
        />
      </div>
    </div>
  )
}

/** The sign of one line of the preview, when it has a date. */
function DueOf({ text, iso }: { text: string; iso: string }) {
  const due = duesOf(text, iso)[0]
  return due ? (
    <>
      {' '}
      <DueSign days={due.days} still />
    </>
  ) : null
}

export function NotesPage({ d, hub }: { d: Demo; hub: Hub }) {
  const { page, pages, v } = hub
  const mode = d.state.noteMode
  const [tab, setTabState] = useState<SideTab>(() => SIDE_TABS.find((t) => t.id === recall('notes-tab'))?.id ?? 'links')
  const [check, setCheck] = useState<{ id: string; same: boolean } | null>(null)
  const [saved, setSaved] = useState<{ id: string; say: string } | null>(null)
  const outside = check?.id === page.id ? check : null
  const heads = useRef<Record<string, HTMLHeadingElement | null>>({})
  const add = useRef<HTMLInputElement>(null)
  const setTab = (t: SideTab) => {
    setTabState(t)
    remember('notes-tab', t)
  }
  useKeys(d, { a: () => add.current?.focus(), ...Object.fromEntries(SIDE_TABS.map((t, i) => [String(i + 1), () => setTab(t.id)])) })

  const blocks = useMemo(() => fromMarkdown(page.md), [page.md])
  const here = hub.linksHere(page)
  const conflict = d.live && page.state === 'conflict'
  const loading = d.live && !page.loaded
  const typed = saved?.id === page.id ? saved.say : ''
  const state = !d.live
    ? typed || `Last saved ${page.edited}`
    : loading
      ? ''
      : page.state === 'conflict'
        ? 'Not saved: the file changed outside Waypoint'
        : page.state === 'failed'
          ? 'The note is not saved yet'
          : typed || (page.state === 'saved' ? `Saved ${page.edited}` : page.state === 'saving' ? 'Saving' : 'Not saved yet')
  const commit = v.notePanels.history[0]
  const committed = useCommitTime(d, d.live ? page.path : '', page.edited)
  const ago = committed === null ? '' : daysAgo(committed, d.state.data.now)
  const reload = () => {
    hub.reloadPage(page.id)
    setCheck(null)
    if (!d.live) d.doAct('Reloaded', page.title)
  }
  const keep = () => {
    hub.keepMine(page.id)
    setCheck(null)
    if (!d.live) d.doAct('Kept', `your ${page.title}`)
  }
  const tabs = pages.filter((x) => x.folder === page.folder)
  const create = (t: string) => hub.addPage(t, page.folder, `${page.path.replace(/[^/]+$/, '')}${t.toLowerCase().replace(/\s+/g, '-')}.md`)
  const toHeading = (h: string) => {
    d.setNoteMode('preview')
    window.requestAnimationFrame(() => heads.current[h]?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }))
  }

  return (
    <div className="pt-notes">
      <NoteTree hub={hub} />
      <article className="pt-window">
        <header className="pt-window-bar">
          <div role="group" aria-label={`Pages in ${page.folder}`}>
            {tabs.slice(0, 4).map((t) => (
              <button key={t.id} type="button" aria-pressed={t.id === page.id} onClick={() => hub.openPage(t.id)}>
                {t.title}
              </button>
            ))}
          </div>
          <span className="pt-dim" title={page.path}>{crumbs(page.path).join(' / ') || page.path}</span>
        </header>
        {(outside || conflict) && (
          <div className="pt-outside">
            <span>{!conflict && outside?.same ? 'The file matches this page.' : 'The file was changed outside Waypoint.'}</span>
            {(conflict || !outside?.same) && (
              <>
                <button type="button" className="pt-btn" onClick={reload}>
                  Reload
                </button>
                <button type="button" className="pt-btn" onClick={keep}>
                  Keep mine
                </button>
              </>
            )}
          </div>
        )}
        {loading ? (
          <div className="pt-page">
            <p className="pt-quiet">{waiting(d, 'notes') ?? (pages.length ? 'Loading this page…' : 'No pages yet.')}</p>
          </div>
        ) : mode === 'edit' ? (
          <Editor key={`${page.id}:${page.rev}:${page.state === 'conflict'}${outside ? 'c' : ''}`} d={d} hub={hub} page={page} onState={(say) => setSaved({ id: page.id, say })} />
        ) : (
          <div className="pt-page">
            <h1>{page.title}</h1>
            {blocks.length === 0 && <p>Nothing written yet.</p>}
            {blocks.map((b, i) =>
              b.kind === 'h' ? (
                <h2 key={i} ref={(el) => void (heads.current[b.text] = el)}>
                  {b.text}
                </h2>
              ) : b.kind === 'check' ? (
                <p key={i} className="pt-page-check" data-done={b.done || undefined}>
                  <span role="img" aria-label={b.done ? 'Done' : 'Open'}>
                    {b.done && <Icon name="close" size={12} />}
                  </span>
                  <span>
                    <Inline text={b.text} hub={hub} onMissing={create} />
                    {!b.done && <DueOf text={b.text} iso={v.now.iso} />}
                  </span>
                </p>
              ) : (
                <p key={i}>
                  <Inline text={b.text} hub={hub} onMissing={create} />
                  <DueOf text={b.text} iso={v.now.iso} />
                </p>
              ),
            )}
          </div>
        )}
        <footer className="pt-window-foot">
          <span role="status">{state}</span>
          <span>{here.length === 0 ? 'No page links here' : `${here.length} page${here.length === 1 ? ' links' : 's link'} here`}</span>
          {!d.live && commit && <span>Committed {commit.time}</span>}
          {committed !== null && <span>Committed {ago === 'today' ? new Date(committed).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : ago}</span>}
          <span className="pt-gap" />
          {!d.live && (
            <button type="button" className="pt-tb" onClick={() => setCheck({ id: page.id, same: !hub.fileDiffers(page.id) })}>
              Check the file
            </button>
          )}
          <Confirm label="Delete page" sure="Delete it?" className="pt-tb" onYes={() => hub.deletePage(page)} disabled={loading || pages.length < 2} />
        </footer>
      </article>
      <NoteSide d={d} hub={hub} tab={tab} setTab={setTab} create={create} toHeading={toHeading} addRef={add} />
    </div>
  )
}
