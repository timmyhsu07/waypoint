// Cyber mono, Notes: the right side. Its six tabs are the numbered heads themselves; the open one shows its rows.

import { useState, type ReactNode } from 'react'
import type { Page } from '../../kit/notes'
import { linksOut, words } from '../../kit/notes'
import type { NoteBlock } from '../../sample'
import { orWait, visit } from './helpers'
import { Spare } from './fx'
import { Frame, IconBtn, Lead, type PageProps } from './parts'
import { NOTE_TABS, type TabId } from './settings'

function Links({ d, hub, id }: PageProps & { id: string }) {
  const rows = hub.linksOf(id)
  const [form, setForm] = useState<{ at: number; label: string; url: string } | null>(null)
  if (form) {
    const set = (key: 'label' | 'url') => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })
    const old = form.at < rows.length
    return (
      <form
        className="cm-linkform"
        onKeyDown={(e) => e.key === 'Escape' && setForm(null)}
        onSubmit={(e) => {
          e.preventDefault()
          const typed = form.url.trim()
          // Live, the address is kept whole, with https:// when it has no scheme.
          const url = !d.live ? typed.replace(/^https?:\/\//, '') : !typed || /^(https?:\/\/|mailto:)/i.test(typed) ? typed : `https://${typed}`
          const row = { label: form.label.trim(), url }
          if (!row.label || !row.url) return
          hub.setLinks(id, old ? rows.map((r, k) => (k === form.at ? row : r)) : [...rows, row], old ? 'Changed' : 'Added', `link ${row.label}`)
          setForm(null)
        }}
      >
        <label>
          Title
          <input className="cm-input" autoFocus value={form.label} onChange={set('label')} />
        </label>
        <label>
          Address
          <input className="cm-input" value={form.url} onChange={set('url')} />
        </label>
        <div className="cm-row">
          <button type="submit" className="cm-btn" disabled={!form.label.trim() || !form.url.trim()}>
            Save
          </button>
          <button type="button" className="cm-btn" onClick={() => setForm(null)}>
            Cancel
          </button>
        </div>
      </form>
    )
  }
  return (
    <>
      <ul className="cm-list cm-ruled">
        {rows.map((l, i) => (
          <li key={`${l.url}${i}`}>
            <span className="cm-two">
              <button type="button" className="cm-wiki" onClick={() => (d.live ? visit(l.url) : d.doAct('Opened', l.label))}>
                {l.label} ↗
              </button>
              <span className="cm-soft">{l.url}</span>
            </span>
            <IconBtn icon="edit" label={`Edit ${l.label}`} onClick={() => setForm({ at: i, ...l })} />
            <IconBtn icon="cross" label={`Delete ${l.label}`} onClick={() => hub.setLinks(id, rows.filter((_, k) => k !== i), 'Deleted', `link ${l.label}`)} />
          </li>
        ))}
        {rows.length === 0 && <li className="cm-soft">{orWait(d, 'workspaces', 'links', 'No links yet')}</li>}
      </ul>
      <button type="button" className="cm-btn cm-btn-low" onClick={() => setForm({ at: rows.length, label: '', url: '' })}>
        + Link
      </button>
    </>
  )
}

/** A row that opens something, with a fact at its end. */
function Row({ onClick, name, end }: { onClick?: () => void; name: string; end?: ReactNode }) {
  return (
    <li>
      {onClick ? (
        <button type="button" className="cm-wiki" onClick={onClick}>
          {name}
        </button>
      ) : (
        <span>{name}</span>
      )}
      {end !== undefined && (
        <>
          <Lead />
          <span className="cm-px">{end}</span>
        </>
      )}
    </li>
  )
}

export function NoteSide({ d, hub, tab, setTab, blocks, here, create, goHeading }: PageProps & {
  tab: TabId
  setTab: (t: TabId) => void
  blocks: NoteBlock[]
  here: Page[]
  create: (title: string) => void
  goHeading: (h: string) => void
}) {
  const { page, pages, v } = hub
  const ws = hub.workspaces.find((w) => w.name === page.folder) ?? (hub.workspaces[0] as (typeof hub.workspaces)[number] | undefined)
  const outline = blocks.filter((b) => b.kind === 'h').map((b) => b.text)
  const out = linksOut(page.md)
  const checks = blocks.filter((b) => b.kind === 'check')
  const ticked = checks.filter((b) => b.kind === 'check' && b.done).length
  const commits = v.notePanels.history
  // Live, the kit's page list is by path; the loaded previews are newest first.
  const recent = d.live ? v.notes.flatMap((n) => pages.filter((p) => p.id === n.id)) : pages
  const total = words(page.md)
  const counts: Record<TabId, string> = {
    links: ws?.name ?? '',
    outline: String(outline.length),
    both: `${here.length} in, ${out.length} out`,
    recent: String(Math.min(8, recent.length)),
    history: String(commits.length),
    stats: `${total} words`,
  }
  const body: Record<TabId, () => ReactNode> = {
    links: () => (ws ? <Links key={ws.id} d={d} hub={hub} id={ws.id} /> : <p className="cm-soft">{orWait(d, 'workspaces', 'links', 'No workspace yet')}</p>),
    outline: () => (
      <ul className="cm-list cm-pairs">
        <Row name={page.title} onClick={() => d.setNoteMode('preview')} />
        {outline.map((h) => (
          <li key={h} className="cm-indent">
            <button type="button" className="cm-wiki" onClick={() => goHeading(h)}>
              {h}
            </button>
          </li>
        ))}
      </ul>
    ),
    both: () => (
      <>
        <h3 className="cm-h3">Links here</h3>
        <ul className="cm-list cm-pairs">
          {here.map((n) => (
            <Row key={n.id} name={n.title} onClick={() => hub.openPage(n.id)} />
          ))}
          {here.length === 0 && <li className="cm-soft">None</li>}
        </ul>
        <h3 className="cm-h3">Links out</h3>
        <ul className="cm-list cm-pairs">
          {out.map((t) => {
            const to = pages.find((x) => x.title === t)
            return to ? <Row key={t} name={t} onClick={() => hub.openPage(to.id)} /> : <Row key={t} name={`+ create ${t}`} onClick={() => create(t)} end="no page" />
          })}
          {out.length === 0 && <li className="cm-soft">None</li>}
        </ul>
      </>
    ),
    recent: () => (
      <ul className="cm-list cm-pairs">
        {recent.slice(0, 8).map((n) => (
          <Row key={n.id} name={n.title} onClick={() => hub.openPage(n.id)} end={n.edited} />
        ))}
      </ul>
    ),
    history: () => (
      <ul className="cm-list cm-pairs">
        {commits.slice(0, 5).map((x, i) => (
          <Row key={`${x.time}${i}`} name={d.live ? x.note : `${x.note}, ${x.files} file${x.files === 1 ? '' : 's'}`} end={x.time} />
        ))}
      </ul>
    ),
    stats: () => (
      <ul className="cm-list cm-pairs">
        <Row name="Words" end={total} />
        <Row name="Open lines" end={checks.length - ticked} />
        <Row name="Done lines" end={ticked} />
        <Row name="Last saved" end={page.edited} />
      </ul>
    ),
  }
  return (
    <Frame label="About this page" spine={checks.length ? `${ticked} of ${checks.length} checked` : 'No checklist'} share={checks.length ? ticked / checks.length : 0} className="cm-index">
      {NOTE_TABS.map((t, i) => (
        <section key={t.id} data-open={tab === t.id || undefined}>
          <h2>
            <button type="button" className="cm-head cm-head-btn" aria-expanded={tab === t.id} onClick={() => setTab(t.id)}>
              <span className="cm-head-n">0{i + 3}</span>
              <span className="cm-head-t">{t.label}</span>
              <i aria-hidden />
              <span className="cm-head-r">{counts[t.id]}</span>
            </button>
          </h2>
          {tab === t.id && <div className="cm-index-in">{body[t.id]()}</div>}
        </section>
      ))}
      <Spare scene="rain" />
    </Frame>
  )
}
