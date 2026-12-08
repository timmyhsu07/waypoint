import { useMemo, useState, type ReactNode } from 'react'
import type { NodeRow, NotePage } from '../api'
import { isComposing } from '../keys'
import { AGENDA_DIR, agendaName, nextAgendaWeek } from '../notes/agenda'
import { ALL_NEW_PAGE_DIRS, AUTO_DATE_KEY, DATED_DIRS, FOLDER_LABELS, RESEARCH_DIRS, today } from '../notes/newpage'
import { workspaceSlug } from '../notes/workspace'
import { flatten, tree } from '../notes/tree'
import NotesNewPage from './NotesNewPage'

type Props = {
  pages: NotePage[]
  /** The workspaces, to name their folders. */
  nodes: NodeRow[]
  /** The open page. */
  path: string | null
  open: (path: string) => void
  /** Makes the page (never over an existing one) and opens it. */
  create: (path: string) => void
  /** The delete control for the open page's row. */
  del: (label: string) => ReactNode
}

/** V7-N3: 02 Pages as an explorer: folders collapse, one indent and guide line per level, the open page barred. */
export default function NotesTree({ pages, nodes, path, open, create, del }: Props) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  const [asking, setAsking] = useState(false)
  const [title, setTitle] = useState('')
  const [newIn, setNewIn] = useState<string | null>(null)
  const [autoDate, setAutoDate] = useState(() => localStorage.getItem(AUTO_DATE_KEY) !== '0')
  const folderName = (dir: string, label: string) => {
    if (FOLDER_LABELS[dir]) return FOLDER_LABELS[dir]
    const m = /^workspaces\/([^/]+)$/.exec(dir)
    return (m && nodes.find((n) => workspaceSlug(n.name) === m[1])?.name) || label
  }
  const rows = useMemo(() => flatten(tree(pages, [AGENDA_DIR, ...RESEARCH_DIRS, ...DATED_DIRS]), closed), [pages, closed])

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
                  {closed.has(r.dir) ? '▸' : '▾'} {folderName(r.dir, r.label)}
                </span>
              </button>
              {r.dir === AGENDA_DIR ? (
                <button className="chip nt-add" onClick={() => setAsking(!asking)}>
                  + Add week
                </button>
              ) : null}
              {ALL_NEW_PAGE_DIRS.includes(r.dir) ? (
                <button className="chip nt-add" onClick={() => setNewIn(newIn === r.dir ? null : r.dir)}>
                  + New page
                </button>
              ) : null}
            </div>
            {newIn === r.dir ? (
              <NotesNewPage
                dir={r.dir}
                taken={pages.map((p) => p.path)}
                prefix={DATED_DIRS.includes(r.dir) && autoDate ? `${today()} ` : ''}
                extra={
                  DATED_DIRS.includes(r.dir) ? (
                    <button
                      className={autoDate ? 'chip on' : 'chip'}
                      aria-pressed={autoDate}
                      onClick={() => {
                        localStorage.setItem(AUTO_DATE_KEY, autoDate ? '0' : '1')
                        setAutoDate(!autoDate)
                      }}
                    >
                      Auto-date
                    </button>
                  ) : null
                }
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
