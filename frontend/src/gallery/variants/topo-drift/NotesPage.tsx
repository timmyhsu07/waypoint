// Topo drift, Notes: a quiet page for reading and writing, with the open note's workspace standing faint behind
// it. Pages by folder and this week's to dos on the left; links, outline, both ways, recent, history and stats
// on the right. The text is kept for the session and saved 1 s after typing stops.

import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import type { Demo } from '../../useDemo'
import { sourcesKey } from './field'
import type { Hub } from '../../kit/hub'
import { behindSources } from './model'
import { fromMarkdown, linksOut, size, words, type Page } from '../../kit/notes'
import type { Palette } from './palette'
import { AddTodo, Confirm, IconBtn } from './parts'
import { useKeys } from '../../kit/keys'
import { recall, remember, type Opts } from './settings'
import Terrain from './Terrain'

const TABS = [
  { id: 'links', label: 'Links' },
  { id: 'outline', label: 'Outline' },
  { id: 'both', label: 'Both ways' },
  { id: 'recent', label: 'Recent' },
  { id: 'history', label: 'History' },
  { id: 'stats', label: 'Stats' },
] as const
type TabId = (typeof TABS)[number]['id']
const WEEK_DAYS = ['Today', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function Inline({ text, hub, onMissing }: { text: string; hub: Hub; onMissing: (title: string) => void }) {
  return (
    <>
      {text.split(/(\[\[[^\]]+\]\])/g).map((part, i) => {
        const m = /^\[\[([^\]]+)\]\]$/.exec(part)
        if (!m) return <Fragment key={i}>{part}</Fragment>
        const target = hub.pages.find((r) => r.title === m[1])
        return (
          <button key={i} type="button" className={`td-wikilink${target ? '' : ' is-missing'}`} title={target ? undefined : `Create ${m[1]}`} onClick={() => (target ? hub.openPage(target.id) : onMissing(m[1]))}>
            {m[1]}
          </button>
        )
      })}
    </>
  )
}

/** The page's text. Typing stays in here; the hub gets it 1 s after the last key, or at once on Cmd S. */
function Editor({ d, hub, page }: { d: Demo; hub: Hub; page: Page }) {
  const [text, setText] = useState(page.md)
  const [state, setState] = useState<'saved' | 'typing' | null>(null)
  const latest = useRef({ text, dirty: false, save: hub.savePage })
  useEffect(() => {
    latest.current.save = hub.savePage
  })
  const save = () => {
    if (!latest.current.dirty) return
    latest.current.dirty = false
    latest.current.save(page.id, latest.current.text)
    setState('saved')
  }
  const saveRef = useRef(save)
  useEffect(() => {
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
      if (now.dirty) now.save(page.id, now.text)
    }
  }, [page.id])
  return (
    <>
      <textarea
        className="td-editor"
        aria-label={`Edit ${page.title}`}
        value={text}
        rows={Math.max(16, text.split('\n').length + 2)}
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
            d.doAct('Saved', page.title)
          }
        }}
      />
      <p className="td-small" role="status">
        {state === 'typing' ? 'Not saved yet' : state === 'saved' ? `Saved ${hub.v.now.time}` : `Last saved ${page.edited}`}
      </p>
    </>
  )
}

function Tree({ hub }: { hub: Hub }) {
  const { pages, page, v } = hub
  const folders = ['This week', ...hub.workspaces.map((w) => w.name)]
  const [shut, setShut] = useState<Record<string, boolean>>({})
  const [form, setForm] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [auto, setAuto] = useState(true)
  const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const add = (folder: string) => {
    const t = title.trim()
    if (!t) return
    const id = hub.workspaces.find((w) => w.name === folder)?.id
    if (folder === 'Academic' && form === 'week') {
      const n = pages.filter((p) => p.path.includes('/weeks/')).length + 1
      const jan = new Date(2027, 0, 1 + 7 * (n - 1))
      const day = `${jan.toLocaleString('en-US', { month: 'short' }).toLowerCase()}${jan.getDate()}`
      hub.addPage(`Week ${n}, ${t}`, folder, `workspaces/academic/weeks/2027-w${n}-${day}-${slug(t)}.md`)
    } else {
      const name = id && auto ? `${v.now.iso} ${t}` : t
      hub.addPage(name, folder, id ? `workspaces/${id}/${id && auto ? `${v.now.iso} ` : ''}${slug(t)}.md` : `${slug(t)}.md`)
    }
    setForm(null)
    setTitle('')
  }
  const NewForm = (folder: string, label: string) => (
    <form
      className="td-add td-newpage"
      onSubmit={(e) => {
        e.preventDefault()
        add(folder)
      }}
    >
      <label htmlFor="td-newpage">{label}</label>
      <div className="td-add-row">
        <input id="td-newpage" className="td-input" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setForm(null)} />
        <button type="submit" className="td-btn" disabled={!title.trim()}>
          Add
        </button>
      </div>
      {folder !== 'This week' && form !== 'week' && (
        <button type="button" className="td-chip" aria-pressed={auto} onClick={() => setAuto(!auto)}>
          Auto-date
        </button>
      )}
    </form>
  )
  const top = pages.filter((p) => !folders.includes(p.folder))
  return (
    <nav aria-label="Pages">
      <div className="td-side-head">
        <h2 className="td-h2">Pages</h2>
        <button type="button" className="td-side-btn" onClick={() => (setForm(form === 'top' ? null : 'top'), setTitle(''))}>
          + New page
        </button>
      </div>
      {form === 'top' && NewForm('Pages', 'Title')}
      <ul className="td-tree">
        {top.map((p) => (
          <Leaf key={p.id} hub={hub} p={p} open={p.id === page.id} />
        ))}
        {folders.map((f) => {
          const inside = pages.filter((p) => p.folder === f)
          const ws = f !== 'This week'
          return (
            <li key={f}>
              <div className="td-folder">
                <button type="button" className="td-fold" aria-expanded={!shut[f]} onClick={() => setShut({ ...shut, [f]: !shut[f] })}>
                  {f}
                </button>
                {f === 'Academic' && (
                  <button type="button" className="td-side-btn" onClick={() => (setForm('week'), setTitle(''))}>
                    + Week
                  </button>
                )}
                {ws && (
                  <button type="button" className="td-plus" aria-label={`New page in ${f}`} title={`New page in ${f}`} onClick={() => (setForm(form === f ? null : f), setTitle(''))}>
                    +
                  </button>
                )}
              </div>
              {(form === f || (form === 'week' && f === 'Academic')) && NewForm(f, form === 'week' ? 'Week page title' : 'Title')}
              {!shut[f] && inside.length > 0 && (
                <ul>
                  {inside.map((p) => (
                    <Leaf key={p.id} hub={hub} p={p} open={p.id === page.id} />
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

function Leaf({ hub, p, open }: { hub: Hub; p: Page; open: boolean }) {
  return (
    <li>
      <button type="button" className="td-page-btn" aria-current={open ? 'page' : undefined} onClick={() => hub.openPage(p.id)}>
        <span>{p.title}</span>
        <span className="td-small">{size(p.md)}</span>
      </button>
    </li>
  )
}

function ThisWeek({ d, hub, inputRef }: { d: Demo; hub: Hub; inputRef: React.RefObject<HTMLInputElement | null> }) {
  const list = hub.todos.filter((t) => WEEK_DAYS.includes(t.when)).sort((a, b) => Number(a.done) - Number(b.done) || WEEK_DAYS.indexOf(a.when) - WEEK_DAYS.indexOf(b.when))
  const done = list.filter((t) => t.done).length
  return (
    <section aria-label="This week">
      <div className="td-side-head">
        <h2 className="td-h2">This week</h2>
        <span className="td-small">
          {done} of {list.length} done
        </span>
      </div>
      <div className="td-meter" role="progressbar" aria-label="This week" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={done}>
        <span style={{ width: `${list.length ? (done / list.length) * 100 : 0}%` }} />
      </div>
      <ul className="td-list">
        {list.map((t) => (
          <li key={t.id} className={t.done ? 'is-done' : undefined}>
            <button type="button" role="checkbox" aria-checked={t.done} className="td-check" onClick={() => d.toggleTodo(t.id)}>
              <span className="td-box" aria-hidden="true" />
              <span className="td-check-text">{t.text}</span>
              <span className={`td-small${t.urgent && !t.done ? ' td-urgent' : ''}`}>{t.when}</span>
            </button>
          </li>
        ))}
      </ul>
      <AddTodo hub={hub} label="Add for this week" day="sun" inputRef={inputRef} />
    </section>
  )
}

function Links({ d, hub, id }: { d: Demo; hub: Hub; id: string }) {
  const rows = hub.linksOf(id)
  const [form, setForm] = useState<{ at: number; label: string; url: string } | null>(null)
  return (
    <>
      {rows.length === 0 && !form && <p className="td-quiet">No links yet.</p>}
      <ul className="td-list">
        {rows.map((l, i) => (
          <li key={l.url} className="td-linkrow">
            <button type="button" className="td-side-btn" onClick={() => d.doAct('Opened', l.label)}>
              {l.label} ↗<small>{l.url}</small>
            </button>
            <IconBtn icon="edit" label={`Edit ${l.label}`} onClick={() => setForm({ at: i, ...l })} />
            <IconBtn icon="cross" label={`Delete ${l.label}`} onClick={() => hub.setLinks(id, rows.filter((_, k) => k !== i), 'Deleted', `link ${l.label}`)} />
          </li>
        ))}
      </ul>
      {form ? (
        <form
          className="td-add td-linkform"
          onSubmit={(e) => {
            e.preventDefault()
            const row = { label: form.label.trim(), url: form.url.trim().replace(/^https?:\/\//, '') }
            if (!row.label || !row.url) return
            hub.setLinks(id, form.at < rows.length ? rows.map((r, k) => (k === form.at ? row : r)) : [...rows, row], form.at < rows.length ? 'Changed' : 'Added', `link ${row.label}`)
            setForm(null)
          }}
        >
          <label htmlFor="td-l1">Title</label>
          <input id="td-l1" className="td-input" autoFocus value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
          <label htmlFor="td-l2">Address</label>
          <input id="td-l2" className="td-input" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
          <div className="td-row-btns">
            <button type="submit" className="td-btn" disabled={!form.label.trim() || !form.url.trim()}>
              Save
            </button>
            <button type="button" className="td-btn td-btn-quiet" onClick={() => setForm(null)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className="td-btn td-btn-quiet td-gap" onClick={() => setForm({ at: rows.length, label: '', url: '' })}>
          + Link
        </button>
      )}
    </>
  )
}

export function NotesPage({ d, hub, p, opts }: { d: Demo; hub: Hub; p: Palette; opts: Opts }) {
  const { page, pages, v } = hub
  const [mode, setMode] = useState<'edit' | 'preview'>('preview')
  const [tab, setTabState] = useState<TabId>(() => TABS.find((t) => t.id === recall('notes-tab'))?.id ?? 'links')
  const [check, setCheck] = useState<{ id: string; is: 'same' | 'differs' } | null>(null)
  const outside = check?.id === page.id ? check.is : null
  const heads = useRef<Record<string, HTMLHeadingElement | null>>({})
  const add = useRef<HTMLInputElement>(null)
  const setTab = (t: TabId) => {
    setTabState(t)
    remember('notes-tab', t)
  }
  useKeys(d, { a: () => add.current?.focus(), ...Object.fromEntries(TABS.map((t, i) => [String(i + 1), () => setTab(t.id)])) })

  // A page stands with the workspace named by its folder; the week's page with the first.
  const ws = hub.workspaces.find((w) => w.name === page.folder) ?? hub.workspaces[0]
  const sources = behindSources(ws, { x: 0.8, y: 0.62 })
  const sig = sourcesKey(sources)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stable = useMemo(() => sources, [sig])

  const blocks = useMemo(() => fromMarkdown(page.md), [page.md])
  const outline = blocks.filter((b) => b.kind === 'h').map((b) => b.text)
  const out = linksOut(page.md)
  const here = hub.linksHere(page)
  const checks = blocks.filter((b) => b.kind === 'check')
  const commits = v.notePanels.history
  const file = v.notes.find((n) => n.id === page.id)
  const create = (t: string) => hub.addPage(t, page.folder, `${page.path.replace(/[^/]+$/, '')}${t.toLowerCase().replace(/\s+/g, '-')}.md`)
  const fileText = () => (file ? hub.fileText(page.id) : page.md)

  return (
    <div className="td-page td-notes">
      <Terrain sources={stable} sig={sig} palette={p} step={0.05} rough={0.36} look={opts} faint quiet />
      <div className="td-notes-grid">
        <div className="td-notes-left">
          <Tree hub={hub} />
          <ThisWeek d={d} hub={hub} inputRef={add} />
        </div>

        <article className="td-read">
          <div className="td-read-bar">
            <span className="td-small">{page.path}</span>
            <span className="td-segs" role="group" aria-label="Mode">
              {(['edit', 'preview'] as const).map((m) => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>
                  {m === 'edit' ? 'Edit' : 'Preview'}
                </button>
              ))}
            </span>
          </div>
          <h1 className="td-h1 td-big">{page.title}</h1>
          <p className="td-read-meta td-small">
            <span>
              {here.length === 0 ? 'No page links here' : `${here.length} page${here.length === 1 ? '' : 's'} link${here.length === 1 ? 's' : ''} here`}. Committed {commits[0].time}.
            </span>
            <button type="button" className="td-side-btn" onClick={() => setCheck({ id: page.id, is: fileText() === page.md ? 'same' : 'differs' })}>
              Check the file
            </button>
            <Confirm label="Delete page" sure="Delete it?" className="td-side-btn" onYes={() => hub.deletePage(page)} disabled={pages.length < 2} />
          </p>
          {outside === 'same' && <p className="td-note-bar">The file matches this page.</p>}
          {outside === 'differs' && (
            <div className="td-note-bar">
              <span>The file on disk is different from this page.</span>
              <button type="button" className="td-btn" onClick={() => (hub.savePage(page.id, fileText()), setCheck(null), d.doAct('Reloaded', page.title))}>
                Reload
              </button>
              <button type="button" className="td-btn" onClick={() => (hub.keepMine(page.id, page.md), setCheck(null), d.doAct('Kept', `your ${page.title}`))}>
                Keep mine
              </button>
            </div>
          )}
          {mode === 'edit' ? (
            <Editor key={`${page.id}${outside}`} d={d} hub={hub} page={page} />
          ) : (
            <>
              {blocks.length === 0 && <p className="td-quiet">Nothing written yet.</p>}
              {blocks.map((b, i) =>
                b.kind === 'h' ? (
                  <h2 key={i} className="td-h2 td-read-h" ref={(el) => void (heads.current[b.text] = el)}>
                    {b.text}
                  </h2>
                ) : b.kind === 'check' ? (
                  <p key={i} className={`td-read-check${b.done ? ' is-done' : ''}`}>
                    <span className="td-box" aria-hidden="true" />
                    <span className="td-sr">{b.done ? 'Done: ' : 'Open: '}</span>
                    <span>
                      <Inline text={b.text} hub={hub} onMissing={create} />
                    </span>
                  </p>
                ) : (
                  <p key={i} className="td-read-p">
                    <Inline text={b.text} hub={hub} onMissing={create} />
                  </p>
                ),
              )}
            </>
          )}
        </article>

        <aside className="td-notes-side">
          <div className="td-ntabs" role="group" aria-label="About this page">
            {TABS.map((t) => (
              <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
          {tab === 'links' && (
            <>
              <h2 className="td-h2">{ws.name} links</h2>
              <Links key={ws.id} d={d} hub={hub} id={ws.id} />
            </>
          )}
          {tab === 'outline' && (
            <>
              <h2 className="td-h2">Outline</h2>
              {outline.length === 0 && <p className="td-quiet">No headings.</p>}
              <ul className="td-list">
                {outline.map((h) => (
                  <li key={h} className="td-indent">
                    <button
                      type="button"
                      className="td-side-btn"
                      onClick={() => {
                        setMode('preview')
                        window.requestAnimationFrame(() => heads.current[h]?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }))
                      }}
                    >
                      {h}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {tab === 'both' && (
            <>
              <h2 className="td-h2">Links here</h2>
              {here.length === 0 && <p className="td-quiet">None.</p>}
              <ul className="td-list">
                {here.map((n) => (
                  <li key={n.id}>
                    <button type="button" className="td-side-btn" onClick={() => hub.openPage(n.id)}>
                      {n.title}
                    </button>
                  </li>
                ))}
              </ul>
              <h2 className="td-h2 td-gap">Links out</h2>
              {out.length === 0 && <p className="td-quiet">None.</p>}
              <ul className="td-list">
                {out.map((t) => {
                  const target = pages.find((x) => x.title === t)
                  return (
                    <li key={t} className="td-pair">
                      <button type="button" className="td-side-btn" onClick={() => (target ? hub.openPage(target.id) : create(t))}>
                        {target ? t : `+ Create ${t}`}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
          {tab === 'recent' && (
            <>
              <h2 className="td-h2">Recent</h2>
              <ul className="td-pairs">
                {pages.slice(0, 8).map((n) => (
                  <li key={n.id} className="td-pair">
                    <button type="button" className="td-side-btn" onClick={() => hub.openPage(n.id)}>
                      {n.title}
                    </button>
                    <span className="td-small">{n.edited}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {tab === 'history' && (
            <>
              <h2 className="td-h2">Last {commits.length} commits</h2>
              <ul className="td-pairs">
                {commits.slice(0, 5).map((x) => (
                  <li key={x.time} className="td-pair">
                    <span>{x.note}</span>
                    <span className="td-small">
                      {x.files} file{x.files === 1 ? '' : 's'}, {x.time}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {tab === 'stats' && (
            <>
              <h2 className="td-h2">Stats</h2>
              <ul className="td-pairs">
                {(
                  [
                    ['Words', words(page.md)],
                    ['Open lines', checks.filter((b) => b.kind === 'check' && !b.done).length],
                    ['Done lines', checks.filter((b) => b.kind === 'check' && b.done).length],
                    ['Last saved', page.edited],
                  ] as [string, string | number][]
                ).map(([k, x]) => (
                  <li key={k} className="td-pair">
                    <span>{k}</span>
                    <span className="td-num">{x}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>
    </div>
  )
}
