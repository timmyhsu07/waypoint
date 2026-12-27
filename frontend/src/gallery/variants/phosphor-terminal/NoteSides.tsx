// Notes, both sides: the tree of folders and pages, and the six tabs about the open page over this week's to dos.

import { useState, type CSSProperties } from 'react'
import type { Hub } from '../../kit/hub'
import { fromMarkdown, linksOut, size, words } from '../../kit/notes'
import type { NoteRow } from '../../kit/dates'
import { TREE_VIEWS, useNoteTree } from '../../kit/noteTree'
import { isLate } from '../../kit/todo'
import { DAY } from '../../kit/rules'
import { readAutoDate } from '../../../notes/newpage'
import { openUrl } from '../../../shell'
import { hostOf, waiting, withScheme } from './live'
import type { Demo } from '../../useDemo'
import { NightView } from './Night'
import { AddTodo, Bar, Check, Field, IconBtn, Leader, Seg } from './parts'
import { SIDE_TABS, type SideTab } from './settings'

/** A folder drawn in one line; the folder that holds today is filled. */
const Folder = () => (
  <svg className="pt-fold-ic" viewBox="0 0 18 14" aria-hidden>
    <path d="M1 13V2.5L2.5 1H7l2 2.5h8V13Z" />
  </svg>
)

export function NoteTree({ hub }: { hub: Hub }) {
  const tree = useNoteTree(hub)
  const [auto, setAuto] = useState(readAutoDate)
  const form = (r: NoteRow | 'top') => (
    <div className="pt-tree-form">
      <Field label={r !== 'top' && r.kind === 'sub' ? 'Week page title' : 'Page title'} button="Add" focus onCancel={() => tree.setForm(null)} onRun={(t) => tree.create(r, t, auto)} />
      {r !== 'top' && r.kind === 'ws' && (
        <button type="button" className="pt-chip" aria-pressed={auto} onClick={() => setAuto(!auto)}>
          Auto-date
        </button>
      )}
    </div>
  )
  return (
    <nav className="pt-tree" aria-label="Pages">
      <header>
        <h2>Pages</h2>
        <button type="button" className="pt-tb" onClick={() => tree.press('top')}>
          + New page
        </button>
      </header>
      <Seg label="Folders" value={tree.view} options={TREE_VIEWS} onPick={tree.setView} />
      {tree.form === 'top' && form('top')}
      <ul>
        {tree.rows.map((r) => (
          <li key={r.key} data-ws={r.ws} style={{ '--d': r.depth } as CSSProperties}>
            {r.page ? (
              <button type="button" className="pt-leaf" title={r.page.path} aria-current={r.page.id === hub.page.id ? 'page' : undefined} onClick={() => hub.openPage(r.page!.id)}>
                <span>{r.label}</span>
                <span>{r.meta || (r.page.loaded && tree.view === 'workspaces' ? size(r.page.md) : '')}</span>
              </button>
            ) : (
              <div className="pt-branch" data-kind={r.kind} data-now={r.now || undefined}>
                <button type="button" aria-expanded={r.open} onClick={() => tree.toggle(r)}>
                  <Folder />
                  <span>{r.label}</span>
                  {r.now && r.kind === 'week' && <em>now</em>}
                </button>
                {r.add && (
                  <button type="button" className="pt-tb" aria-label={`${r.add.say} in ${r.label}`} title={r.add.say} onClick={() => tree.press(r)}>
                    +
                  </button>
                )}
                <span className="pt-count">{r.count}</span>
              </div>
            )}
            {tree.form === r.key && form(r)}
          </li>
        ))}
      </ul>
    </nav>
  )
}

function Links({ d, hub, id }: { d: Demo; hub: Hub; id: string }) {
  const rows = hub.linksOf(id)
  const [form, setForm] = useState<{ at: number; label: string; url: string } | null>(null)
  if (form)
    return (
      <form
        className="pt-field pt-linkform"
        onKeyDown={(e) => e.key === 'Escape' && setForm(null)}
        onSubmit={(e) => {
          e.preventDefault()
          const url = form.url.trim()
          const row = { label: form.label.trim(), url: d.live ? url && withScheme(url) : url.replace(/^https?:\/\//, '') }
          if (!row.label || !row.url) return
          const old = form.at < rows.length
          hub.setLinks(id, old ? rows.map((r, k) => (k === form.at ? row : r)) : [...rows, row], old ? 'Changed' : 'Added', `link ${row.label}`)
          setForm(null)
        }}
      >
        <label>
          Title
          <input autoFocus value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
        </label>
        <label>
          Address
          <input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
        </label>
        <span className="pt-btns">
          <button type="submit" className="pt-btn" disabled={!form.label.trim() || !form.url.trim()}>
            Save
          </button>
          <button type="button" className="pt-btn" onClick={() => setForm(null)}>
            Cancel
          </button>
        </span>
      </form>
    )
  return (
    <>
      <ul className="pt-lines">
        {rows.map((l, i) => (
          <li key={l.url} className="pt-linkrow">
            <button type="button" onClick={() => (d.live ? openUrl(withScheme(l.url)) : d.doAct('Opened', l.label))}>
              <span>{l.label} ↗</span>
              <i aria-hidden />
              <span>{hostOf(l.url)}</span>
            </button>
            <IconBtn icon="edit" label={`Edit ${l.label}`} onClick={() => setForm({ at: i, label: l.label, url: l.url })} />
            <IconBtn icon="close" label={`Delete ${l.label}`} onClick={() => hub.setLinks(id, rows.filter((_, k) => k !== i), 'Deleted', `link ${l.label}`)} />
          </li>
        ))}
        {rows.length === 0 && <li className="pt-quiet">{waiting(d, 'workspaces') ?? 'No links yet.'}</li>}
      </ul>
      <button type="button" className="pt-tb" onClick={() => setForm({ at: rows.length, label: '', url: '' })}>
        + Link
      </button>
    </>
  )
}

const Rows = ({ list, empty = 'None.' }: { list: { key: string; label: string; meta?: string; go?: () => void }[]; empty?: string }) => (
  <ul className="pt-lines">
    {list.map((x) => (
      <li key={x.key} className={x.go ? undefined : 'pt-line'}>
        {x.go ? (
          <button type="button" onClick={x.go}>
            <span>{x.label}</span>
            {x.meta && <i aria-hidden />}
            {x.meta && <span>{x.meta}</span>}
          </button>
        ) : (
          <>
            <span>{x.label}</span>
            <i aria-hidden />
            <span>{x.meta}</span>
          </>
        )}
      </li>
    ))}
    {list.length === 0 && <li className="pt-quiet">{empty}</li>}
  </ul>
)

export function NoteSide({ d, hub, tab, setTab, create, toHeading, addRef }: {
  d: Demo
  hub: Hub
  tab: SideTab
  setTab: (t: SideTab) => void
  create: (title: string) => void
  toHeading: (h: string) => void
  addRef: React.RefObject<HTMLInputElement | null>
}) {
  const { page, pages, v } = hub
  const ws = hub.workspaces.find((w) => w.name === page.folder) ?? hub.workspaces[0]
  const blocks = fromMarkdown(page.md)
  const checks = blocks.filter((b) => b.kind === 'check')
  const commits = v.notePanels.history
  // Today and the days left until Sunday.
  const due = ['Today', ...DAY.slice(v.now.day + 1)]
  const week = hub.todos.filter((t) => due.includes(t.when)).sort((a, b) => Number(a.done) - Number(b.done) || due.indexOf(a.when) - due.indexOf(b.when))
  const todoWait = waiting(d, 'todos')
  const pageWait = d.live && !page.loaded ? (waiting(d, 'notes') ?? (pages.length ? 'Loading this page…' : 'No pages yet.')) : null
  const recent = d.live ? v.notes : pages
  const done = week.filter((t) => t.done).length
  return (
    <aside className="pt-notes-side">
      <section className="pt-about" aria-label="About this page">
        <div className="pt-sidetabs" role="group" aria-label="About this page">
          {SIDE_TABS.map((t) => (
            <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        {tab === 'links' && (
          <>
            {ws ? (
              <>
                <h3>{ws.name}</h3>
                <Links key={ws.id} d={d} hub={hub} id={ws.id} />
              </>
            ) : (
              <p className="pt-quiet">{waiting(d, 'workspaces') ?? 'No workspaces yet.'}</p>
            )}
          </>
        )}
        {tab === 'outline' && <Rows empty={pageWait ?? undefined} list={blocks.filter((b) => b.kind === 'h').map((b, i) => ({ key: `${i}`, label: b.text, go: () => toHeading(b.text) }))} />}
        {tab === 'both' && (
          <>
            <h3>Links here</h3>
            <Rows empty={pageWait ?? undefined} list={hub.linksHere(page).map((n) => ({ key: n.id, label: n.title, meta: n.folder, go: () => hub.openPage(n.id) }))} />
            <h3>Links out</h3>
            <Rows
              empty={pageWait ?? undefined}
              list={linksOut(page.md).map((t) => {
                const to = pages.find((x) => x.title === t)
                return { key: t, label: to ? t : `+ Create ${t}`, meta: to?.folder, go: () => (to ? hub.openPage(to.id) : create(t)) }
              })}
            />
          </>
        )}
        {tab === 'recent' && <Rows empty={waiting(d, 'notes') ?? undefined} list={recent.slice(0, 8).map((n) => ({ key: n.id, label: n.title, meta: n.edited, go: () => hub.openPage(n.id) }))} />}
        {tab === 'history' && (
          <>
            <h3>{!commits[0] ? 'History' : d.live ? 'Latest commits' : `${commits.length} commits, the last at ${commits[0].time}`}</h3>
            <Rows
              empty={waiting(d, 'notes') ?? undefined}
              list={commits.slice(0, 5).map((x, i) => ({ key: `${i}`, label: d.live ? 'Commit' : `${x.note}, ${x.files} file${x.files === 1 ? '' : 's'}`, meta: x.time }))}
            />
          </>
        )}
        {tab === 'stats' && pageWait && <p className="pt-quiet">{pageWait}</p>}
        {tab === 'stats' && !pageWait && (
          <dl className="pt-reads pt-reads-sm">
            {[
              { label: 'Words', value: String(words(page.md)) },
              { label: 'Open lines', value: String(checks.filter((b) => !b.done).length) },
              { label: 'Done lines', value: String(checks.filter((b) => b.done).length) },
              { label: 'Last saved', value: page.edited },
            ].map((r) => (
              <Leader key={r.label} r={r} />
            ))}
          </dl>
        )}
      </section>

      <NightView seed={4} />
      <section className="pt-thisweek" aria-label="This week">
        <header>
          <h2>This week</h2>
          <Bar share={week.length ? done / week.length : 0} label={`${done} of ${week.length} done`} />
          <span className="pt-mono">
            {done} of {week.length}
          </span>
        </header>
        <ul>
          {todoWait && <li className="pt-quiet">{todoWait}</li>}
          {week.map((t) => (
            <li key={t.id} data-done={t.done || undefined}>
              <Check done={t.done} label={t.text} onClick={() => d.toggleTodo(t.id)} />
              <span>{t.text}</span>
              {(t.urgent || isLate(t)) && !t.done ? <b className="pt-hotb">{t.when}</b> : <span className="pt-num">{t.when}</span>}
            </li>
          ))}
        </ul>
        <AddTodo d={d} hub={hub} label="Add for this week" day="sun" inputRef={addRef} showLabel />
      </section>
    </aside>
  )
}
