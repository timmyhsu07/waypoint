import { useMemo, useState, type ReactNode } from 'react'
import type { NotePage } from '../api'
import { isComposing } from '../keys'
import { AGENDA_DIR, agendaName, nextAgendaWeek } from '../notes/agenda'
import { FOLDER_LABELS, NEW_PAGE_DIRS, RESEARCH_DIRS } from '../notes/newpage'
import { flatten, tree } from '../notes/tree'
import NotesNewPage from './NotesNewPage'

type Props = {
  pages: NotePage[]
  /** The open page. */
  path: string | null
  open: (path: string) => void
  /** Makes the page (never over an existing one) and opens it. */
  create: (path: string) => void
  /** The delete control for the open page's row. */
  del: (label: string) => ReactNode
}

/** V7-N3: 02 Pages as an explorer: folders collapse, one indent and guide line per level, the open page barred. */
export default function NotesTree({ pages, path, open, create, del }: Props) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  const [asking, setAsking] = useState(false)
  const [title, setTitle] = useState('')
  const [newIn, setNewIn] = useState<string | null>(null)
  const rows = useMemo(() => flatten(tree(pages, [AGENDA_DIR, ...RESEARCH_DIRS]), closed), [pages, closed])

  const flip = (dir: string) =>
    setClosed((c) => {
      const n = new Set(c)
      if (!n.delete(dir)) n.add(dir)
      return n
    })
  const addWeek = () => {
    const w = nextAgendaWeek(
      pages.map((p) => p.path),
      new Date(),
    )
    create(`${AGENDA_DIR}/${agendaName(w.year, w.n, title)}.md`)
    setAsking(false)
    setTitle('')
  }
  const guides = (depth: number) =>
    Array.from({ length: depth }, (_, i) => <span key={i} className="nt-guide" aria-hidden="true" />)

  return (
    <>
      {rows.map((r) =>
        r.kind === 'folder' ? (
          <div key={`d:${r.dir}`}>
            <div className="nt-prow nt-dir">
              <button
                className="tr nt-node k"
                aria-expanded={!closed.has(r.dir)}
                onClick={() => flip(r.dir)}
              >
                <span className="nt-name">
                  {guides(r.depth)}
                  {closed.has(r.dir) ? '▸' : '▾'} {FOLDER_LABELS[r.dir] ?? r.label}
                </span>
              </button>
              {r.dir === AGENDA_DIR ? (
                <button className="chip nt-add" onClick={() => setAsking(!asking)}>
                  + Add week
                </button>
              ) : null}
              {NEW_PAGE_DIRS.includes(r.dir) ? (
                <button className="chip nt-add" onClick={() => setNewIn(newIn === r.dir ? null : r.dir)}>
                  + New page
                </button>
              ) : null}
            </div>
            {newIn === r.dir ? (
              <NotesNewPage
                dir={r.dir}
                taken={pages.map((p) => p.path)}
                create={create}
                onDone={() => setNewIn(null)}
              />
            ) : null}
            {r.dir === AGENDA_DIR && asking ? (
              <input
                className="ta nt-ask"
                autoFocus
                value={title}
                placeholder="Short title, then Enter"
                aria-label="Week title"
                spellCheck={false}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (isComposing(e.nativeEvent)) return
                  if (e.key === 'Enter') addWeek()
                  else if (e.key === 'Escape') {
                    e.stopPropagation()
                    setAsking(false)
                  }
                }}
              />
            ) : null}
          </div>
        ) : (
          <div key={r.path} className={r.path === path ? 'nt-prow nt-file on' : 'nt-prow nt-file'}>
            <button
              className={r.path === path ? 'tr nt-node on' : 'tr nt-node'}
              aria-current={r.path === path ? 'page' : undefined}
              onClick={() => open(r.path)}
            >
              <span className="nt-name">
                {guides(r.depth)}
                {r.label}
              </span>
              <span className="k">{r.bytes}B</span>
            </button>
            {r.path === path ? del(r.label) : null}
          </div>
        ),
      )}
    </>
  )
}
