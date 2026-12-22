// Abstract, white on black: Notes. The open page in the center (Edit or Preview, saved a second after typing),
// this week's to dos and the folding page tree at the left, and six tabs of context at the right (keys 1 to 6).

import { PageTools } from '../../../styles/pageTools'
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { parseTask } from '../../../tasks/parse'
import type { NotesTabId } from '../../demo'
import type { WorkspaceId } from '../../sample'
import type { Demo } from '../../useDemo'
import { COMMIT_EXTRA, NOTE_AGO } from './data'
import { nowOf } from './helpers'
import { CHECK, Head, useKeys } from './parts'
import {
  buildTree,
  checkCounts,
  headings,
  linksOut,
  lineOffset,
  parseLines,
  serialize,
  sizeLabel,
  slugOf,
  weekFile,
  wordCount,
  type TreeNode,
} from './notes-helpers'
import { useLocal, type NotePage } from './store'

const TABS: [NotesTabId, string][] = [
  ['links', 'Links'],
  ['outline', 'Outline'],
  ['both', 'Both ways'],
  ['recent', 'Recent'],
  ['history', 'History'],
  ['stats', 'Stats'],
]
const BLANK_PAGE: NotePage = { id: 'blank', title: 'Untitled', folder: 'Pages', path: 'untitled.md' }
const WS_FOLDERS: Record<string, WorkspaceId> = { Research: 'research', Academic: 'academic', Internships: 'internships', RealTorch: 'realtorch' }

export function NotesScreen({ d }: { d: Demo }) {
  const { s, up } = useLocal()
  const { notes: NOTES, notePaths: NOTE_PATHS } = d.state.data
  const pages: NotePage[] = useMemo(() => {
    const all = [...NOTES.map((n) => ({ id: n.id, title: n.title, folder: n.folder, path: NOTE_PATHS[n.id] ?? `${n.id}.md` })), ...s.pages].filter((p) => !s.gone[p.id])
    return all.length ? all : [BLANK_PAGE]
  }, [NOTES, NOTE_PATHS, s.pages, s.gone])
  const curId = s.openExtra && pages.some((p) => p.id === s.openExtra) ? s.openExtra : pages.some((p) => p.id === d.state.noteId) ? d.state.noteId : pages[0].id
  const page = pages.find((p) => p.id === curId) ?? pages[0]
  const textOf = (id: string) => s.texts[id] ?? serialize(NOTES.find((n) => n.id === id)?.blocks ?? [])
  const text = textOf(page.id)
  const open = (id: string) => {
    const extra = s.pages.some((p) => p.id === id)
    up({ openExtra: extra ? id : null })
    if (!extra) d.selectNote(id)
  }
  const make = (title: string, folder: string, path: string, body = '') => {
    const id = `n-${slugOf(title)}-${s.pages.length}`
    up((c) => ({ pages: [...c.pages, { id, title, folder, path }], texts: { ...c.texts, [id]: body || `## ${title}\n` }, openExtra: id }))
    d.doAct('Added', `page ${title}`)
    return id
  }

  const ref = useRef<HTMLTextAreaElement | null>(null)
  const preview = useRef<HTMLDivElement | null>(null)
  const goHeading = (index: number) => {
    if (!d.live && d.state.noteMode === 'edit') {
      const ta = ref.current
      if (!ta) return
      const off = lineOffset(text, index)
      ta.focus()
      ta.setSelectionRange(off, off + (text.split('\n')[index]?.length ?? 0))
    } else preview.current?.querySelector(`[data-h="${index}"]`)?.scrollIntoView?.({ block: 'start' })
  }
  const linksHere = pages.filter((p) => p.id !== page.id && textOf(p.id).includes(`[[${page.title}]]`))

  return (
    <div className="ad-screen">
      <nav className="ad-side" aria-label="Notes">
        <WeekList d={d} />
        <Tree pages={pages} curId={page.id} textOf={textOf} open={open} />
        {!d.live && <NewPages pages={pages} page={page} make={make} iso={nowOf(d.state.data.now).iso} />}
      </nav>

      <section className="ad-center ad-notes-center" aria-label="The open page">
        <PageView key={page.id} d={d} page={page} text={text} refTa={ref} preview={preview} open={open} make={make} linksHere={linksHere.length} pages={pages} />
      </section>

      <section className="ad-side" aria-label="Page context">
        <NoteTabs d={d} page={page} text={text} pages={pages} linksHere={linksHere} open={open} make={make} goHeading={goHeading} />
      </section>
    </div>
  )
}

// ---- this week

function WeekList({ d }: { d: Demo }) {
  const [text, setText] = useState('')
  const inputRef = useRef<HTMLInputElement | null>(null)
  useKeys({ a: () => inputRef.current?.focus() })
  const list = d.view.todos.filter((t) => !t.when.startsWith('Stale') && t.when !== 'No date')
  const done = list.filter((t) => t.done).length
  const add = () => {
    const line = text.trim()
    if (!line) return
    const p = parseTask(line, d.state.data.workspaces.map((w, i) => ({ id: i + 1, name: w.name })), nowOf(d.state.data.now).iso)
    d.addTodo(p.ok && !p.task.due ? `${line} sun` : line)
    setText('')
  }
  return (
    <div>
      <Head aside={`${done} of ${list.length}`}>This week</Head>
      <div className="ad-progress" role="progressbar" aria-label="This week's progress" aria-valuenow={done} aria-valuemin={0} aria-valuemax={list.length}>
        <span style={{ width: `${list.length ? (done / list.length) * 100 : 0}%` }} />
      </div>
      <ul className="ad-rows">
        {list.map((t) => (
          <li key={t.id}>
            <button type="button" className={`ad-todo${t.done ? ' is-done' : ''}`} aria-pressed={t.done} onClick={() => d.toggleTodo(t.id)}>
              <span className="ad-check" aria-hidden="true">{CHECK}</span>
              <span className="ad-todo-text">{t.text}</span>
              <span className="ad-todo-meta">{t.when}</span>
            </button>
          </li>
        ))}
      </ul>
      <form className="ad-inline" onSubmit={(e) => { e.preventDefault(); add() }}>
        <input
          ref={inputRef}
          className="ad-input"
          aria-label="Add a to do for this week"
          placeholder="Add a to do"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape') setText('') }}
          autoComplete="off"
        />
      </form>
    </div>
  )
}

// ---- the page tree

function Tree({ pages, curId, textOf, open }: { pages: NotePage[]; curId: string; textOf: (id: string) => string; open: (id: string) => void }) {
  const [shut, setShut] = useState<Record<string, boolean>>({})
  const tree = useMemo(() => buildTree(pages), [pages])
  const byId = new Map(pages.map((p) => [p.id, p]))
  const render = (nodes: TreeNode[], depth: number): ReactNode =>
    nodes.map((n) => {
      if (n.page) {
        const pg = byId.get(n.page.id)
        return (
          <li key={n.path}>
            <button type="button" className="ad-pick" style={{ paddingLeft: 12 + depth * 14 }} aria-current={n.page.id === curId ? 'true' : undefined} onClick={() => open(n.page!.id)}>
              <span>{pg?.title ?? n.name}</span>
              <span className="ad-meta">{sizeLabel(textOf(n.page.id).length)}</span>
            </button>
          </li>
        )
      }
      const closed = !!shut[n.path]
      return (
        <li key={n.path}>
          <button type="button" className="ad-pick ad-folder-btn" style={{ paddingLeft: 4 + depth * 14 }} aria-expanded={!closed} onClick={() => setShut({ ...shut, [n.path]: !closed })}>
            <span>{closed ? '+' : '−'} {n.name}</span>
          </button>
          {closed ? null : <ul>{render(n.children, depth + 1)}</ul>}
        </li>
      )
    })
  return (
    <div>
      <Head>Pages</Head>
      <ul>{render(tree, 0)}</ul>
    </div>
  )
}

function NewPages({ pages, page, make, iso }: { pages: NotePage[]; page: NotePage; iso: string; make: (t: string, folder: string, path: string, body?: string) => string }) {
  const [top, setTop] = useState('')
  const [inWs, setInWs] = useState('')
  const [dated, setDated] = useState(true)
  const folder = page.folder in WS_FOLDERS ? page.folder : null
  const weeks = pages.filter((p) => p.path.includes('/academic/weeks/')).length
  return (
    <div>
      <form className="ad-inline" onSubmit={(e) => { e.preventDefault(); if (!top.trim()) return; make(top.trim(), 'Pages', `${slugOf(top)}.md`); setTop('') }}>
        <input className="ad-input" aria-label="New page" placeholder="New page" value={top} onChange={(e) => setTop(e.target.value)} autoComplete="off" />
      </form>
      {folder ? (
        <form
          className="ad-inline"
          style={{ marginTop: 10 }}
          onSubmit={(e) => {
            e.preventDefault()
            const t = inWs.trim()
            if (!t) return
            make(t, folder, `workspaces/${WS_FOLDERS[folder]}/${dated ? `${iso} ` : ''}${slugOf(t)}.md`)
            setInWs('')
          }}
        >
          <input className="ad-input" aria-label={`New page in ${folder}`} placeholder={`+ New page in ${folder}`} value={inWs} onChange={(e) => setInWs(e.target.value)} autoComplete="off" />
          <button type="button" className="ad-switch ad-switch-sm" role="switch" aria-checked={dated} onClick={() => setDated(!dated)}>
            <span>Auto-date</span>
            <span className="ad-switch-state" aria-hidden="true">{dated ? 'On' : 'Off'}</span>
          </button>
        </form>
      ) : null}
      {folder === 'Academic' ? (
        <button
          type="button"
          className="ad-btn"
          style={{ marginTop: 10 }}
          onClick={() => {
            const n = weeks + 1
            const w = weekFile(n)
            make(w.title, 'Academic', `workspaces/academic/weeks/${w.file}`)
          }}
        >
          + Add week
        </button>
      ) : null}
    </div>
  )
}

// ---- the open page

function inline(text: string, onLink: (name: string) => void, exists: (name: string) => boolean, live: boolean): ReactNode {
  const parts = text.split(/(\[\[[^\]]+\]\])/g)
  return parts.map((p, i) => {
    const m = /^\[\[([^\]]+)\]\]$/.exec(p)
    if (live && m && !exists(m[1])) return p
    return m ? (
      <button key={i} type="button" className={`ad-wiki${exists(m[1]) ? '' : ' is-missing'}`} onClick={() => onLink(m[1])}>
        {m[1]}
        {exists(m[1]) ? '' : ' (create)'}
      </button>
    ) : (
      <Fragment key={i}>{p}</Fragment>
    )
  })
}

type SaveState = 'saved' | 'unsaved' | 'refused'

function PageView({
  d,
  page,
  text,
  refTa,
  preview,
  open,
  make,
  linksHere,
  pages,
}: {
  d: Demo
  page: NotePage
  text: string
  refTa: React.RefObject<HTMLTextAreaElement | null>
  preview: React.RefObject<HTMLDivElement | null>
  open: (id: string) => void
  make: (t: string, folder: string, path: string, body?: string) => string
  linksHere: number
  pages: NotePage[]
}) {
  const { s, up } = useLocal()
  const mode = d.live ? 'preview' : d.state.noteMode
  const [save, setSave] = useState<SaveState>('saved')
  const [confirm, setConfirm] = useState(false)
  const timer = useRef<number | null>(null)
  const external = !d.live && s.external[page.id]
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current) }, [])

  const commit = () => {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
    if (external) return setSave('refused')
    up((c) => ({ savedAt: { ...c.savedAt, [page.id]: 'just now' } }))
    setSave('saved')
  }
  const change = (value: string) => {
    up((c) => ({ texts: { ...c.texts, [page.id]: value } }))
    setSave(external ? 'refused' : 'unsaved')
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(commit, 1000)
  }
  const exists = (name: string) => pages.some((p) => p.title === name)
  const follow = (name: string) => {
    const p = pages.find((x) => x.title === name)
    if (p) open(p.id)
    else make(name, page.folder, `${page.path.split('/').slice(0, -1).concat(`${slugOf(name)}.md`).join('/')}`)
  }
  const lines = parseLines(text)

  return (
    <article className="ad-note">
      <p className="ad-meta">
        {page.path}, last commit {d.state.data.noteCommits[0]?.time ?? 'none yet'}
      </p>
      <h2 className="ad-display ad-note-title" style={{ marginTop: 14 }}>
        {page.title}
      </h2>
      <div className="ad-note-bar">
        <PageTools edit className="ad-btn" />
        {!d.live && <div className="ad-filter" role="group" aria-label="Page mode">
          <button type="button" aria-pressed={mode === 'edit'} onClick={() => d.setNoteMode('edit')}>
            Edit
          </button>
          <button type="button" aria-pressed={mode === 'preview'} onClick={() => d.setNoteMode('preview')}>
            Preview
          </button>
        </div>}
        {!d.live && <span className="ad-meta" role="status">
          {save === 'saved' ? 'Saved' : save === 'unsaved' ? 'Saving in 1 s' : 'Save refused'}
        </span>}
        <span className="ad-meta">{linksHere} {linksHere === 1 ? 'page links' : 'pages link'} here</span>
        {!d.live && <button
          type="button"
          className={`ad-btn${confirm ? ' is-primary' : ''}`}
          onClick={() => {
            if (!confirm) return setConfirm(true)
            up((c) => ({ gone: { ...c.gone, [page.id]: true }, openExtra: null }))
            d.doAct('Deleted', `page ${page.title}`)
            const next = pages.find((p) => p.id !== page.id)
            if (next) open(next.id)
          }}
          onBlur={() => setConfirm(false)}
        >
          {confirm ? 'Click again to delete' : 'Delete page'}
        </button>}
      </div>

      {external ? (
        <div className="ad-banner" role="alert">
          <span>This page changed outside Waypoint at {external}.</span>
          <button type="button" className="ad-btn" onClick={() => { up((c) => { const t = { ...c.texts }; delete t[page.id]; return { texts: t, external: { ...c.external, [page.id]: '' } } }); setSave('saved'); d.doAct('Reloaded', page.title) }}>
            Reload
          </button>
          <button type="button" className="ad-btn" onClick={() => { up((c) => ({ external: { ...c.external, [page.id]: '' } })); d.doAct('Kept', `my version of ${page.title}`) }}>
            Keep mine
          </button>
        </div>
      ) : null}

      {mode === 'edit' ? (
        <textarea
          ref={refTa}
          className="ad-textarea ad-note-edit"
          aria-label={`Edit ${page.title}`}
          value={text}
          rows={16}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
              e.preventDefault()
              commit()
            }
          }}
          spellCheck={false}
        />
      ) : (
        <div className="ad-note-body" ref={preview}>
          {lines.map((l) =>
            l.kind === 'h' ? (
              <h3 key={l.index} data-h={l.index} className="ad-note-h">
                {inline(l.text, follow, exists, d.live)}
              </h3>
            ) : l.kind === 'check' ? (
              <p key={l.index} className={`ad-note-check${l.done ? ' is-done' : ''}`}>
                <span className="ad-num" aria-hidden="true">{l.done ? '[x]' : '[ ]'}</span>
                <span>{inline(l.text, follow, exists, d.live)}<span className="ad-sr">{l.done ? ', checked' : ', not checked'}</span></span>
              </p>
            ) : l.text.trim() ? (
              <p key={l.index}>{inline(l.text, follow, exists, d.live)}</p>
            ) : null,
          )}
        </div>
      )}
    </article>
  )
}

// ---- the six tabs

function NoteTabs({
  d,
  page,
  text,
  pages,
  linksHere,
  open,
  make,
  goHeading,
}: {
  d: Demo
  page: NotePage
  text: string
  pages: NotePage[]
  linksHere: NotePage[]
  open: (id: string) => void
  make: (t: string, folder: string, path: string, body?: string) => string
  goHeading: (index: number) => void
}) {
  const { s } = useLocal()
  const tab = d.state.notesTab
  const wsId: WorkspaceId = (d.state.data.noteWs[page.folder] ?? WS_FOLDERS[page.folder] ?? 'research') as WorkspaceId
  const out = linksOut(text)
  const counts = checkCounts(text)
  const recent = useMemo(() => {
    const saved = Object.keys(s.savedAt).filter((id) => pages.some((p) => p.id === id))
    const rest = pages.filter((p) => !saved.includes(p.id))
    return [...saved.map((id) => ({ id, ago: 'just now' })), ...rest.map((p) => ({ id: p.id, ago: d.live ? d.state.data.notes.find((n) => n.id === p.id)?.edited ?? '' : NOTE_AGO[p.id] ? `${NOTE_AGO[p.id]} ago` : 'today' }))].slice(0, 8)
  }, [pages, s.savedAt, d.live, d.state.data.notes])
  const title = (id: string) => pages.find((p) => p.id === id)?.title ?? id
  const NOTE_COMMITS = d.state.data.noteCommits
  const commits = [...NOTE_COMMITS.map((c) => c.time), ...(!d.live && NOTE_COMMITS.length ? [COMMIT_EXTRA.fifth] : [])].slice(0, 5)

  return (
    <div>
      <div className="ad-tabs" role="tablist" aria-label="Page context">
        {TABS.map(([id, label], i) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} aria-keyshortcuts={String(i + 1)} onClick={() => d.setNotesTab(id)}>
            {label}
            <span className="ad-station-key" aria-hidden="true">{i + 1}</span>
          </button>
        ))}
      </div>
      <div role="tabpanel" className="ad-tabpanel">
        {tab === 'links' ? <LinksTab d={d} wsId={wsId} /> : null}
        {tab === 'outline' ? (
          <ul className="ad-rows">
            {headings(text).length === 0 ? <li className="ad-t3">No headings.</li> : null}
            {headings(text).map((h) => (
              <li key={h.index}>
                <button type="button" className="ad-pick" style={{ paddingLeft: (h.level - 1) * 14 }} onClick={() => goHeading(h.index)}>
                  <span>{h.text}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {tab === 'both' ? (
          <>
            <h3 className="ad-label">Links here <b>{linksHere.length}</b></h3>
            <ul className="ad-rows">
              {linksHere.length === 0 ? <li className="ad-t3">None.</li> : null}
              {linksHere.map((p) => (
                <li key={p.id}>
                  <button type="button" className="ad-pick" style={{ paddingLeft: 0 }} onClick={() => open(p.id)}>
                    <span>{p.title}</span>
                    <span className="ad-meta">{p.folder}</span>
                  </button>
                </li>
              ))}
            </ul>
            <h3 className="ad-label" style={{ marginTop: 16 }}>Links out <b>{out.length}</b></h3>
            <ul className="ad-rows">
              {out.length === 0 ? <li className="ad-t3">None.</li> : null}
              {out.map((name) => {
                const p = pages.find((x) => x.title === name)
                return (
                  <li key={name}>
                    <span className="ad-pick" style={{ paddingLeft: 0 }}>
                      {p ? (
                        <button type="button" className="ad-link" onClick={() => open(p.id)}>{name}</button>
                      ) : (
                        <>
                          <span>{name}</span>
                          {!d.live && <button type="button" className="ad-link" onClick={() => make(name, page.folder, `${page.path.split('/').slice(0, -1).concat(`${slugOf(name)}.md`).join('/')}`)}>
                            + create
                          </button>}
                        </>
                      )}
                    </span>
                  </li>
                )
              })}
            </ul>
          </>
        ) : null}
        {tab === 'recent' ? (
          <ul className="ad-rows">
            {recent.map((r) => (
              <li key={r.id}>
                <button type="button" className="ad-pick" style={{ paddingLeft: 0 }} onClick={() => open(r.id)}>
                  <span>{title(r.id)}</span>
                  <span className="ad-meta">{r.ago}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {tab === 'history' ? (
          <ul className="ad-rows">
            <li className="ad-kv"><span>Last commit</span><span>{NOTE_COMMITS[0]?.time ?? 'none yet'}</span></li>
            <li className="ad-kv"><span>Commits</span><span>{d.live ? NOTE_COMMITS.length : COMMIT_EXTRA.total}</span></li>
            {commits.map((t, i) => (
              <li key={i} className="ad-kv"><span className="ad-t3">{i === 0 ? 'Latest' : `Before ${i}`}</span><span>{t}</span></li>
            ))}
          </ul>
        ) : null}
        {tab === 'stats' ? (
          <ul className="ad-rows">
            <li className="ad-kv"><span>Words</span><span>{wordCount(text)}</span></li>
            <li className="ad-kv"><span>Open checklist lines</span><span>{counts.open}</span></li>
            <li className="ad-kv"><span>Done checklist lines</span><span>{counts.done}</span></li>
            <li className="ad-kv"><span>Last saved</span><span>{s.savedAt[page.id] ?? d.state.data.notes.find((n) => n.id === page.id)?.edited ?? 'just now'}</span></li>
          </ul>
        ) : null}
      </div>
    </div>
  )
}

function LinksTab({ d, wsId }: { d: Demo; wsId: WorkspaceId }) {
  const { s, up } = useLocal()
  const list = s.links[wsId] ?? (d.state.data.wsLinks[wsId] ?? []).map((l) => ({ label: l.label, url: l.url }))
  const [edit, setEdit] = useState<number | null>(null)
  const [label, setLabel] = useState('')
  const [url, setUrl] = useState('')
  const [adding, setAdding] = useState(false)
  if (d.live) return <ul className="ad-rows">
    {!list.length && <li className="ad-t3">No links.</li>}
    {list.map((l, i) => <li key={i}>{/^https?:\/\//i.test(l.url)
      ? <a className="ad-link" href={l.url} rel="noreferrer" target="_blank">{l.label}</a>
      : l.label}</li>)}
  </ul>
  const set = (next: typeof list) => up((c) => ({ links: { ...c.links, [wsId]: next } }))
  const form = (onSave: () => void) => (
    <form className="ad-field" onSubmit={(e) => { e.preventDefault(); if (label.trim() && url.trim()) onSave() }}>
      <input className="ad-input" aria-label="Link title" placeholder="Title" value={label} onChange={(e) => setLabel(e.target.value)} autoFocus />
      <input className="ad-input" aria-label="Link address" placeholder="Address" value={url} onChange={(e) => setUrl(e.target.value)} />
      <div className="ad-actions">
        <button type="submit" className="ad-btn is-primary">Save</button>
        <button type="button" className="ad-btn" onClick={() => { setEdit(null); setAdding(false) }}>Cancel</button>
      </div>
    </form>
  )
  return (
    <>
      <ul className="ad-rows">
        {list.length === 0 ? <li className="ad-t3">No links.</li> : null}
        {list.map((l, i) => (
          <li key={`${l.label}${i}`}>
            {edit === i ? (
              form(() => { set(list.map((x, j) => (j === i ? { label: label.trim(), url: url.trim() } : x))); setEdit(null) })
            ) : (
              <div className="ad-tabrow">
                <button type="button" className="ad-link" onClick={() => d.doAct('Opened', `link ${l.label}`)}>{l.label}</button>
                <button type="button" className="ad-link" onClick={() => { setEdit(i); setLabel(l.label); setUrl(l.url); setAdding(false) }} aria-label={`Edit ${l.label}`}>Edit</button>
                <button type="button" className="ad-link" onClick={() => set(list.filter((_, j) => j !== i))} aria-label={`Delete ${l.label}`}>Delete</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {adding ? (
        form(() => { set([...list, { label: label.trim(), url: url.trim() }]); setAdding(false) })
      ) : (
        <button type="button" className="ad-btn" style={{ marginTop: 10 }} onClick={() => { setAdding(true); setEdit(null); setLabel(''); setUrl('') }}>
          + Link
        </button>
      )}
    </>
  )
}
