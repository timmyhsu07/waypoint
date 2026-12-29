// Contour: Notes. The page tree on the left with This week under it, the page in the middle (Edit or Preview,
// saved a second after typing, Cmd-S at once, a banner when the file changed outside), and six tabs on the
// right: Links, Outline, Both ways, Recent, History, Stats.

import { PageTools } from '../../../styles/pageTools'
import { useKept } from '../../../styles/putBack'
import { useEffect, useRef, useState } from 'react'
import type { NotesTabId } from '../../demo'
import { FOLDER_WS, dueThisWeek } from './helpers'
import { nowOf } from './now'
import { parseMarkdown, splitLinks, toMarkdown } from './markdown'
import { Choice, Label, TodoRow } from './parts'
import type { ScreenProps } from './screens'
import { useX, type NotePage } from './xstate'

const NO_PAGE: NotePage = { id: 'none', title: 'No pages yet', folder: 'This week', text: '', edited: '' }
const BASE_FOLDERS = ['This week', 'Research', 'Academic', 'Internships', 'RealTorch']
const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const size = (text: string) => (text.length < 1000 ? `${text.length} B` : `${(text.length / 1024).toFixed(1)} KB`)
const TABS: [NotesTabId, string][] = [
  ['links', 'Links'],
  ['outline', 'Outline'],
  ['both', 'Both ways'],
  ['recent', 'Recent'],
  ['history', 'History'],
  ['stats', 'Stats'],
]

function useAddDay() {
  return (text: string) => (/\b(mon|tue|wed|thu|fri|sat|sun|tmrw|today|\d+\.\d+)\b/i.test(text) ? text : `${text} sun`)
}

export function NotesScreen({ d, o }: ScreenProps) {
  const { x, set } = useX()
  const v = d.view
  const NOW = nowOf(d.state.data.now)
  const { notes: NOTES, noteCommits: NOTE_COMMITS, notePaths: NOTE_PATHS } = d.state.data
  const [active, setActive] = useState(d.state.noteId)
  useEffect(() => setActive(d.state.noteId), [d.state.noteId])
  const pages: NotePage[] = [
    ...NOTES.map((n) => x.notePages[n.id] ?? { id: n.id, title: n.title, folder: n.folder, text: toMarkdown(n.blocks), edited: n.edited }),
    ...Object.values(x.notePages).filter((p) => p.created),
  ].filter((p) => !p.gone)
  const page = pages.find((p) => p.id === active) ?? pages[0] ?? NO_PAGE
  const [draft, setDraft] = useState<string | null>(null)
  const [state, setState] = useState<'saved' | 'unsaved' | 'saving' | 'refused'>('saved')
  const timer = useRef<number | null>(null)
  const latest = useRef({ page, draft })
  latest.current = { page, draft }
  const text = draft ?? page.text
  const blocks = parseMarkdown(text)
  const external = !!x.noteExternal[page.id]
  const [delArm, setDelArm] = useState(false)
  const mode = d.live ? 'preview' : d.state.noteMode
  const [folded, setFolded] = useState<Record<string, boolean>>({})
  const addDay = useAddDay()
  const week = dueThisWeek(v.todos.filter((t) => !x.todoGone[t.id]))
  const [weekText, setWeekText] = useKept(useState(''))
  const [newOpen, setNewOpen] = useState<string | null>(null)
  const [newTitle, setNewTitle] = useState('')
  const [auto, setAuto] = useState(true)
  const weekN = pages.filter((p) => p.folder === 'Academic' && p.title.startsWith('2027 w')).length + 1
  const folders = [...new Set([...BASE_FOLDERS, ...pages.map((p) => p.folder)])].filter((f) => pages.some((p) => p.folder === f) || BASE_FOLDERS.includes(f))
  const ws = d.state.data.noteWs[page.id] ?? FOLDER_WS[page.folder]

  const commit = () => {
    const { page: p, draft: dr } = latest.current
    if (dr === null) return
    if (x.noteExternal[p.id]) return setState('refused')
    set((c) => ({ notePages: { ...c.notePages, [p.id]: { ...p, text: dr, edited: 'just now' } }, savedAt: { ...c.savedAt, [p.id]: NOW.time } }))
    setDraft(null)
    setState('saved')
  }
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current) }, [])
  const edit = (value: string) => {
    setDraft(value)
    setState('unsaved')
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      setState('saving')
      commit()
    }, 1000)
  }
  const pick = (p: NotePage) => {
    if (draft !== null) commit()
    setActive(p.id)
    setDraft(null)
    setState('saved')
    setDelArm(false)
    if (NOTES.some((n) => n.id === p.id)) d.selectNote(p.id)
  }
  const create = (title: string, folder: string) => {
    const id = `new-${slug(title)}-${Object.keys(x.notePages).length}`
    const np: NotePage = { id, title, folder, text: `## ${title}\n\n`, edited: 'just now', created: true }
    set((c) => ({ notePages: { ...c.notePages, [id]: np } }))
    setActive(id)
    setDraft(null)
    d.doAct('Created', `page ${title}`)
  }
  const open = (title: string) => {
    const p = pages.find((z) => z.title.toLowerCase() === title.toLowerCase())
    if (p) pick(p)
    else if (!d.live) create(title, page.folder)
  }
  const wsFolder = (f: string) => f !== 'This week'
  const links = ws ? (d.live ? d.state.data.wsLinks[ws] : x.links[ws]) ?? [] : []
  const linksOut = [...new Set([...text.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1].trim()))]
  const linksHere = pages.filter((p) => p.id !== page.id && p.text.includes(`[[${page.title}]]`)).map((p) => p.title)
  const words = text.split(/\s+/).filter(Boolean).length
  const checks = blocks.filter((b) => b.kind === 'check')
  const headings = blocks.filter((b) => b.kind === 'h')
  const [editLink, setEditLink] = useState<number | null>(null)
  const [ln, setLn] = useState({ label: '', url: '' })
  const setLinks = (next: { label: string; url: string }[]) => ws && set((c) => ({ links: { ...c.links, [ws]: next } }))

  const outlineGo = (i: number) => {
    d.setNoteMode('preview')
    window.setTimeout(() => document.querySelector(`.v-contour [data-h="${i}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 30)
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault()
      if (timer.current) window.clearTimeout(timer.current)
      commit()
    }
  }
  const tab = d.state.notesTab
  const recent = pages.slice().sort((a, b) => (b.edited === 'just now' ? 1 : 0) - (a.edited === 'just now' ? 1 : 0)).slice(0, 8)
  const weekTotal = week.length
  const weekDone = week.filter((t) => t.done).length

  return (
    <div className="ct-cols ct-notes" onKeyDown={d.live ? undefined : onKeyDown}>
      <aside className="ct-side ct-left" aria-label="Pages">
        <Label as="h2" aside={`${pages.length} pages`}>
          Notes
        </Label>
        <ul className="ct-tree">
          {folders.map((f) => {
            const items = pages.filter((n) => n.folder === f)
            const isOpen = !folded[f]
            return (
              <li key={f}>
                <button type="button" className="ct-folder" aria-expanded={isOpen} onClick={() => setFolded((z) => ({ ...z, [f]: isOpen }))}>
                  <span className="ct-chev" aria-hidden="true" />
                  <span>{f}</span>
                  <span className="ct-meta">{items.length}</span>
                </button>
                {isOpen ? (
                  <ul>
                    {items.map((n) => (
                      <li key={n.id}>
                        <button type="button" className="ct-page-btn" aria-current={n.id === page.id ? 'page' : undefined} onClick={() => pick(n)}>
                          <span>{n.title}</span>
                          <span className="ct-meta">{size(n.text)}</span>
                        </button>
                      </li>
                    ))}
                    {!d.live && wsFolder(f) ? (
                      <li className="ct-newpage">
                        {newOpen === f ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault()
                              const t = newTitle.trim()
                              if (!t) return
                              create(auto ? `${NOW.iso} ${t}` : t, f)
                              setNewTitle('')
                              setNewOpen(null)
                            }}
                          >
                            <label className="ct-field">
                              <span className="ct-sr">New page title</span>
                              <input autoFocus value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Title" />
                            </label>
                            <span className="ct-actions">
                              <button type="button" className="ct-btn is-small" aria-pressed={auto} onClick={() => setAuto(!auto)}>
                                Auto-date
                              </button>
                              <button type="submit" className="ct-btn is-small is-primary">Add</button>
                            </span>
                          </form>
                        ) : (
                          <span className="ct-actions">
                            <button type="button" className="ct-link" onClick={() => setNewOpen(f)}>
                              + New page
                            </button>
                            {f === 'Academic' ? (
                              <button type="button" className="ct-link" onClick={() => create(`2027 w${weekN} jan1 week ${weekN}`, 'Academic')}>
                                + Add week
                              </button>
                            ) : null}
                          </span>
                        )}
                      </li>
                    ) : null}
                  </ul>
                ) : null}
              </li>
            )
          })}
        </ul>
        {!d.live && <button type="button" className="ct-link" onClick={() => { const t = `Page ${pages.length + 1}`; create(t, 'This week') }}>
          + New page
        </button>}

        <Label as="h2" aside={`${weekDone} of ${weekTotal}`}>
          This week
        </Label>
        <div className="ct-progress" role="progressbar" aria-label="This week's to dos" aria-valuemin={0} aria-valuemax={weekTotal} aria-valuenow={weekDone}>
          <span style={{ width: `${weekTotal ? (weekDone / weekTotal) * 100 : 0}%` }} />
        </div>
        <form className="ct-add" onSubmit={(e) => { e.preventDefault(); if (!weekText.trim()) return; d.addTodo(addDay(weekText)); setWeekText('') }}>
          <label className="ct-add-row">
            <span className="ct-sr">Add a to do for this week</span>
            <span className="ct-add-prompt" aria-hidden="true">+</span>
            <input value={weekText} onChange={(e) => setWeekText(e.target.value)} placeholder="No day means Sunday" autoComplete="off" />
          </label>
        </form>
        <ul className="ct-todos">
          {week.map((t) => (
            <TodoRow key={t.id} t={t} d={d} start={false} />
          ))}
        </ul>
      </aside>

      <section className="ct-center ct-reading" aria-label={page.title}>
        <p className="ct-path ct-meta">
          {NOTE_PATHS[page.id] ?? `workspaces/${slug(page.folder)}/${slug(page.title)}.md`} <span aria-hidden="true">·</span> edited {page.edited}
        </p>
        <h2 className="ct-note-title">{page.title}</h2>
        {external ? (
          <div className="ct-banner" role="alert">
            <span>This page changed outside Waypoint.</span>
            <button type="button" className="ct-btn is-small" onClick={() => { setDraft(null); setState('saved'); set((c) => ({ noteExternal: { ...c.noteExternal, [page.id]: false } })); d.doAct('Reloaded', 'page') }}>
              Reload
            </button>
            <button type="button" className="ct-btn is-small" onClick={() => { set((c) => ({ noteExternal: { ...c.noteExternal, [page.id]: false } })); d.doAct('Kept', 'my version') }}>
              Keep mine
            </button>
          </div>
        ) : null}
        <div className="ct-note-bar">
          {d.live ? <PageTools edit className="ct-btn" /> : <Choice label="Mode" value={mode} options={[['edit', 'Edit'], ['preview', 'Preview']]} onChange={d.setNoteMode} />}
          <span className="ct-meta">
            {linksHere.length} page{linksHere.length === 1 ? '' : 's'} link here
          </span>
          {!d.live && <><span className="ct-meta ct-saved" role="status" data-bad={state === 'refused' || undefined}>
            {state === 'saved' ? 'Saved' : state === 'saving' ? 'Saving…' : state === 'refused' ? 'Not saved: changed outside' : 'Unsaved'}
          </span>
          <button
            type="button"
            className="ct-btn is-small"
            aria-pressed={delArm}
            onClick={() => {
              if (!delArm) return setDelArm(true)
              set((c) => ({ notePages: { ...c.notePages, [page.id]: { ...page, gone: true } } }))
              setActive(pages.find((p) => p.id !== page.id)?.id ?? '')
              setDelArm(false)
              d.doAct('Deleted', 'page')
            }}
            onBlur={() => setDelArm(false)}
          >
            {delArm ? 'Click again to delete' : 'Delete page'}
          </button></>}
        </div>
        {mode === 'edit' ? (
          <label className="ct-editor">
            <span className="ct-sr">Edit {page.title} as markdown</span>
            <textarea value={text} onChange={(e) => edit(e.target.value)} spellCheck={false} />
          </label>
        ) : (
          <div className="ct-note-body">
            {blocks.map((b, i) => {
              const hi = blocks.slice(0, i).filter((z) => z.kind === 'h').length
              return b.kind === 'h' ? (
                <h3 key={i} data-h={hi}>
                  {b.text}
                </h3>
              ) : b.kind === 'check' ? (
                <p key={i} className="ct-check-line" data-done={b.done || undefined}>
                  <span className="ct-checkmark" aria-hidden="true" />
                  <span className="ct-sr">{b.done ? 'Done: ' : 'Open: '}</span>
                  <Inline readOnly={d.live} text={b.text} pages={pages} open={open} />
                </p>
              ) : (
                <p key={i}>
                  <Inline readOnly={d.live} text={b.text} pages={pages} open={open} />
                </p>
              )
            })}
          </div>
        )}
      </section>

      <aside className="ct-side ct-right" aria-label="Page tools">
        <div className="ct-choice ct-tabs-row" role="tablist" aria-label="Page tools">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} aria-pressed={tab === id} onClick={() => d.setNotesTab(id)}>
              {label}
            </button>
          ))}
        </div>
        {tab === 'links' ? (
          ws ? (
            <>
              <ul className="ct-rows">
                {links.map((l, i) => (
                  <li key={`${l.label}-${i}`} className="ct-row ct-link-row">
                    {d.live ? <span>{l.label} · {l.url}</span> : editLink === i ? (
                      <form className="ct-linkform" onSubmit={(e) => { e.preventDefault(); setLinks(links.map((z, k) => (k === i ? ln : z))); setEditLink(null) }}>
                        <input aria-label="Title" value={ln.label} onChange={(e) => setLn({ ...ln, label: e.target.value })} />
                        <input aria-label="Address" value={ln.url} onChange={(e) => setLn({ ...ln, url: e.target.value })} />
                        <button type="submit" className="ct-btn is-small">Save</button>
                      </form>
                    ) : (
                      <>
                        <button type="button" className="ct-link" onClick={() => d.doAct('Opened', `${l.label} in Chrome`)}>
                          {l.label}
                        </button>
                        <span className="ct-row-meta">{l.url.split('/')[0]}</span>
                        <button type="button" className="ct-btn is-small" onClick={() => { setLn(l); setEditLink(i) }} aria-label={`Edit ${l.label}`}>Edit</button>
                        <button type="button" className="ct-btn is-small" onClick={() => setLinks(links.filter((_, k) => k !== i))} aria-label={`Delete ${l.label}`}>Delete</button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
              {!d.live && <form className="ct-linkform" onSubmit={(e) => { e.preventDefault(); if (!ln.label.trim() || !ln.url.trim() || editLink !== null) return; setLinks([...links, { label: ln.label.trim(), url: ln.url.trim() }]); setLn({ label: '', url: '' }) }}>
                <input aria-label="New link title" placeholder="Title" value={editLink === null ? ln.label : ''} onChange={(e) => setLn({ ...ln, label: e.target.value })} />
                <input aria-label="New link address" placeholder="Address" value={editLink === null ? ln.url : ''} onChange={(e) => setLn({ ...ln, url: e.target.value })} />
                <button type="submit" className="ct-btn is-small">+ Link</button>
              </form>}
            </>
          ) : (
            <p className="ct-quiet">This page has no workspace links.</p>
          )
        ) : null}
        {tab === 'outline' ? (
          headings.length ? (
            <ul className="ct-rows">
              {headings.map((h, i) => (
                <li key={`${h.text}-${i}`}>
                  <button type="button" className="ct-row ct-row-btn ct-outline" style={{ paddingLeft: `${i % 2 ? 18 : 0}px` }} onClick={() => outlineGo(i)}>
                    <span className="ct-row-main">{h.text}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ct-quiet">No headings on this page.</p>
          )
        ) : null}
        {tab === 'both' ? (
          <>
            <Label as="h3" aside={linksHere.length}>
              Links here
            </Label>
            <ul className="ct-rows">
              {linksHere.map((t) => (
                <li key={t}>
                  <button type="button" className="ct-row ct-row-btn" onClick={() => open(t)}>
                    <span className="ct-row-main">{t}</span>
                  </button>
                </li>
              ))}
            </ul>
            <Label as="h3" aside={linksOut.length}>
              Links out
            </Label>
            <ul className="ct-rows">
              {linksOut.map((t) => {
                const missing = !pages.some((p) => p.title.toLowerCase() === t.toLowerCase())
                return (
                  <li key={t}>
                    <button type="button" disabled={d.live && missing} className="ct-row ct-row-btn" onClick={() => open(t)}>
                      <span className="ct-row-main">{t}</span>
                      <span className="ct-row-meta">{missing ? (d.live ? 'missing' : '+ create') : 'open'}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        ) : null}
        {tab === 'recent' ? (
          <ul className="ct-rows">
            {recent.map((p) => (
              <li key={p.id}>
                <button type="button" className="ct-row ct-row-btn" onClick={() => pick(p)}>
                  <span className="ct-row-main">{p.title}</span>
                  <span className="ct-row-meta">{p.edited === 'just now' ? 'just now' : `${p.edited} ago`}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {tab === 'history' ? (
          <>
            <dl className="ct-kv">
              <div>
                <dt>Last commit</dt>
                <dd className="ct-num">{NOTE_COMMITS[0]?.time ?? 'Never'}</dd>
              </div>
              <div>
                <dt>Commits</dt>
                <dd className="ct-num">{NOTE_COMMITS.length + (x.seeded ? 41 : 0)}</dd>
              </div>
            </dl>
            <ul className="ct-rows">
              {NOTE_COMMITS.slice(0, 5).map((c) => (
                <li key={c.time} className="ct-row">
                  <span className="ct-row-time ct-num">{c.time}</span>
                  <span className="ct-row-main">{c.note}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {tab === 'stats' ? (
          <dl className="ct-kv">
            <div>
              <dt>Words</dt>
              <dd className="ct-num">{words}</dd>
            </div>
            <div>
              <dt>Open lines</dt>
              <dd className="ct-num">{checks.filter((c) => !('done' in c && c.done)).length}</dd>
            </div>
            <div>
              <dt>Done lines</dt>
              <dd className="ct-num">{checks.filter((c) => 'done' in c && c.done).length}</dd>
            </div>
            <div>
              <dt>Last saved</dt>
              <dd className="ct-num">{x.savedAt[page.id] ?? page.edited}</dd>
            </div>
          </dl>
        ) : null}
        <p className="ct-meta ct-commit">Notes repo last committed {NOTE_COMMITS[0]?.time ?? 'never'}</p>
        {o.embed ? null : null}
      </aside>
    </div>
  )
}

function Inline({ text, pages, open, readOnly }: { readOnly: boolean; text: string; pages: NotePage[]; open: (title: string) => void }) {
  return (
    <>
      {splitLinks(text).map((p, i) =>
        p.link && (!readOnly || pages.some((n) => n.title.toLowerCase() === p.text.toLowerCase())) ? (
          <button key={i} type="button" className={pages.some((n) => n.title.toLowerCase() === p.text.toLowerCase()) ? 'ct-wikilink' : 'ct-wikilink is-missing'} onClick={() => open(p.text)} title={pages.some((n) => n.title.toLowerCase() === p.text.toLowerCase()) ? undefined : 'No page yet: click to create it'}>
            {p.text}
          </button>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  )
}
