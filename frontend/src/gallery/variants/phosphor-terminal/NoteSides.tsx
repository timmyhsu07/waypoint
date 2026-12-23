// Notes, both sides: the tree of folders and pages, and the six tabs about the open page over this week's to dos.

import { useState } from 'react'
import type { Hub } from '../../kit/hub'
import { fromMarkdown, linksOut, size, words, type Page } from '../../kit/notes'
import { isLate } from '../../kit/todo'
import type { Demo } from '../../useDemo'
import { AddTodo, Bar, Check, Field, IconBtn, Leader } from './parts'
import { SIDE_TABS, type SideTab } from './settings'

const DUE = ['Today', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export function NoteTree({ hub }: { hub: Hub }) {
  const { pages, page, v } = hub
  const folders = ['This week', ...hub.workspaces.map((w) => w.name)]
  const [shut, setShut] = useState<Record<string, boolean>>({})
  const [form, setForm] = useState<string | null>(null)
  const [auto, setAuto] = useState(true)
  const add = (folder: string, t: string) => {
    const id = hub.workspaces.find((w) => w.name === folder)?.id
    if (form === 'week') {
      const n = pages.filter((p) => p.path.includes('/weeks/')).length + 1
      const jan = new Date(2027, 0, 1 + 7 * (n - 1))
      hub.addPage(`Week ${n}, ${t}`, folder, `workspaces/academic/weeks/2027-w${n}-${jan.toLocaleString('en-US', { month: 'short' }).toLowerCase()}${jan.getDate()}-${slug(t)}.md`)
    } else {
      const dated = id && auto ? `${v.now.iso} ` : ''
      hub.addPage(`${dated}${t}`, folder, id ? `workspaces/${id}/${dated}${slug(t)}.md` : `${slug(t)}.md`)
    }
    setForm(null)
  }
  const Form = (folder: string) => (
    <div className="pt-tree-form">
      <Field label={form === 'week' ? 'Week page title' : 'Page title'} button="Add" focus onCancel={() => setForm(null)} onRun={(t) => add(folder, t)} />
      {form !== 'week' && form !== 'top' && (
        <button type="button" className="pt-chip" aria-pressed={auto} onClick={() => setAuto(!auto)}>
          Auto-date
        </button>
      )}
    </div>
  )
  const Leaf = (p: Page) => (
    <li key={p.id}>
      <button type="button" className="pt-leaf" aria-current={p.id === page.id ? 'page' : undefined} onClick={() => hub.openPage(p.id)}>
        <span>{p.title}</span>
        <span>{size(p.md)}</span>
      </button>
    </li>
  )
  /** Pages one folder further down (Academic's weeks) nest under their own name. */
  const inner = (p: Page) => (/\/weeks\//.test(p.path) ? 'weeks' : '')
  return (
    <nav className="pt-tree" aria-label="Pages">
      <header>
        <h2>Pages</h2>
        <button type="button" className="pt-tb" onClick={() => setForm(form === 'top' ? null : 'top')}>
          + New page
        </button>
      </header>
      {form === 'top' && Form('Pages')}
      <ul>
        {pages.filter((p) => !folders.includes(p.folder)).map(Leaf)}
        {folders.map((f) => {
          const inside = pages.filter((p) => p.folder === f)
          const weeks = inside.filter((p) => inner(p))
          const ws = hub.workspaces.find((w) => w.name === f)
          return (
            <li key={f} data-ws={ws?.id}>
              <div className="pt-branch">
                <button type="button" aria-expanded={!shut[f]} onClick={() => setShut({ ...shut, [f]: !shut[f] })}>
                  {f}
                </button>
                {f === 'Academic' && (
                  <button type="button" className="pt-tb" onClick={() => setForm(form === 'week' ? null : 'week')}>
                    + Week
                  </button>
                )}
                {ws && (
                  <button type="button" className="pt-tb" aria-label={`New page in ${f}`} title={`New page in ${f}`} onClick={() => setForm(form === f ? null : f)}>
                    +
                  </button>
                )}
              </div>
              {(form === f || (form === 'week' && f === 'Academic')) && Form(f)}
              {!shut[f] && inside.length > 0 && (
                <ul>
                  {inside.filter((p) => !inner(p)).map(Leaf)}
                  {weeks.length > 0 && (
                    <li>
                      <div className="pt-branch">
                        <button type="button" aria-expanded={!shut.weeks} onClick={() => setShut({ ...shut, weeks: !shut.weeks })}>
                          weeks
                        </button>
                      </div>
                      {!shut.weeks && <ul>{weeks.map(Leaf)}</ul>}
                    </li>
                  )}
                </ul>
              )}
            </li>
          )
        })}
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
          const row = { label: form.label.trim(), url: form.url.trim().replace(/^https?:\/\//, '') }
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
            <button type="button" onClick={() => d.doAct('Opened', l.label)}>
              <span>{l.label} ↗</span>
              <i aria-hidden />
              <span>{l.url.split('/')[0]}</span>
            </button>
            <IconBtn icon="edit" label={`Edit ${l.label}`} onClick={() => setForm({ at: i, label: l.label, url: l.url })} />
            <IconBtn icon="close" label={`Delete ${l.label}`} onClick={() => hub.setLinks(id, rows.filter((_, k) => k !== i), 'Deleted', `link ${l.label}`)} />
          </li>
        ))}
        {rows.length === 0 && <li className="pt-quiet">No links yet.</li>}
      </ul>
      <button type="button" className="pt-tb" onClick={() => setForm({ at: rows.length, label: '', url: '' })}>
        + Link
      </button>
    </>
  )
}

const Rows = ({ list }: { list: { key: string; label: string; meta?: string; go?: () => void }[] }) => (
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
    {list.length === 0 && <li className="pt-quiet">None.</li>}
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
  const week = hub.todos.filter((t) => DUE.includes(t.when)).sort((a, b) => Number(a.done) - Number(b.done) || DUE.indexOf(a.when) - DUE.indexOf(b.when))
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
            <h3>{ws.name}</h3>
            <Links key={ws.id} d={d} hub={hub} id={ws.id} />
          </>
        )}
        {tab === 'outline' && <Rows list={blocks.filter((b) => b.kind === 'h').map((b) => ({ key: b.text, label: b.text, go: () => toHeading(b.text) }))} />}
        {tab === 'both' && (
          <>
            <h3>Links here</h3>
            <Rows list={hub.linksHere(page).map((n) => ({ key: n.id, label: n.title, meta: n.folder, go: () => hub.openPage(n.id) }))} />
            <h3>Links out</h3>
            <Rows
              list={linksOut(page.md).map((t) => {
                const to = pages.find((x) => x.title === t)
                return { key: t, label: to ? t : `+ Create ${t}`, meta: to?.folder, go: () => (to ? hub.openPage(to.id) : create(t)) }
              })}
            />
          </>
        )}
        {tab === 'recent' && <Rows list={pages.slice(0, 8).map((n) => ({ key: n.id, label: n.title, meta: n.edited, go: () => hub.openPage(n.id) }))} />}
        {tab === 'history' && (
          <>
            <h3>
              {commits.length} commits, the last at {commits[0].time}
            </h3>
            <Rows list={commits.slice(0, 5).map((x) => ({ key: x.time, label: `${x.note}, ${x.files} file${x.files === 1 ? '' : 's'}`, meta: x.time }))} />
          </>
        )}
        {tab === 'stats' && (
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

      <section className="pt-thisweek" aria-label="This week">
        <header>
          <h2>This week</h2>
          <Bar share={week.length ? done / week.length : 0} label={`${done} of ${week.length} done`} />
          <span className="pt-mono">
            {done} of {week.length}
          </span>
        </header>
        <ul>
          {week.map((t) => (
            <li key={t.id} data-done={t.done || undefined}>
              <Check done={t.done} label={t.text} onClick={() => d.toggleTodo(t.id)} />
              <span>{t.text}</span>
              {(t.urgent || isLate(t)) && !t.done ? <b className="pt-hotb">{t.when}</b> : <span className="pt-num">{t.when}</span>}
            </li>
          ))}
        </ul>
        <AddTodo hub={hub} label="Add for this week" day="sun" inputRef={addRef} showLabel />
      </section>
    </aside>
  )
}
