import { useCallback, useEffect, useState, type KeyboardEvent } from 'react'
import { addLink, deleteLink, editLink, getLinks, type LinkRow, type NodeRow } from '../api'
import { linkError } from '../notes/links'
import { workspaceOf, workspaceSlug } from '../notes/workspace'
import { openUrl } from '../shell'
import { SectionHead } from './SectionHead'

/** N1 (0.7): 04 Links, the open page's workspace's links (a picker outside a workspace). */
export default function NotesLinks({ path, nodes }: { path: string | null; nodes: NodeRow[] }) {
  const slug = path ? workspaceOf(path) : null
  const [pick, setPick] = useState<number | null>(null)
  const inside = slug ? nodes.find((n) => workspaceSlug(n.name) === slug) : undefined
  const node = inside ?? nodes.find((n) => n.id === pick) ?? (slug ? undefined : nodes[0])
  const nodeId = node?.id ?? null
  const [rows, setRows] = useState<LinkRow[]>([])
  const [editing, setEditing] = useState<number | null>(null)
  const [t, setT] = useState('')
  const [u, setU] = useState('')
  const [err, setErr] = useState('')

  // Another workspace: start clean (set while rendering, so no extra pass through an effect).
  const [shownFor, setShownFor] = useState(nodeId)
  if (shownFor !== nodeId) {
    setShownFor(nodeId)
    setRows([])
    setEditing(null)
    setErr('')
  }
  const load = useCallback(() => {
    if (nodeId === null) return
    getLinks(nodeId)
      .then(setRows)
      .catch(() => setErr('Could not load links'))
  }, [nodeId])
  useEffect(load, [load])

  const done = () => setErr('Could not save')
  const submit = (id: number | null) => {
    const bad = linkError(t, u)
    if (bad) return setErr(bad)
    if (nodeId === null) return
    const call = id === null ? addLink(nodeId, t.trim(), u.trim()) : editLink(id, t.trim(), u.trim())
    call
      .then(() => {
        setEditing(null)
        setT('')
        setU('')
        setErr('')
        load()
      })
      .catch(done)
  }
  const keys = (id: number | null) => (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      submit(id)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      setEditing(null)
      setT('')
      setU('')
      setErr('')
    }
  }
  const fields = (id: number | null) => (
    <div className="nt-lk-form">
      <input
        className="ta nt-lk-in"
        value={t}
        placeholder="Title"
        aria-label="Link title"
        spellCheck={false}
        onChange={(e) => setT(e.target.value)}
        onKeyDown={keys(id)}
      />
      <input
        className="ta nt-lk-in"
        value={u}
        placeholder="https://"
        aria-label="Link address"
        spellCheck={false}
        onChange={(e) => setU(e.target.value)}
        onKeyDown={keys(id)}
      />
    </div>
  )

  return (
    <>
      <SectionHead ix="04" title="Links" meta={node ? node.name : undefined} />
      <div className="sb">
        {!slug && nodes.length > 1 ? (
          <div className="nt-lk-pick">
            {nodes.map((n) => (
              <button
                key={n.id}
                className={n.id === nodeId ? 'chip on' : 'chip'}
                onClick={() => setPick(n.id)}
              >
                {n.name}
              </button>
            ))}
          </div>
        ) : null}
        {node === undefined ? <div className="k">No workspace for this page</div> : null}
        {node !== undefined && rows.length === 0 ? <div className="k">No links yet</div> : null}
        {rows.map((r) =>
          editing === r.id ? (
            <div key={r.id}>
              {fields(r.id)}
              <button className="chip" onClick={() => submit(r.id)}>
                Save
              </button>
            </div>
          ) : (
            <div key={r.id} className="tr nt-lk-row">
              <button className="nt-lk-open" title="Open in the browser" onClick={() => openUrl(r.url)}>
                {r.title}
              </button>
              <button
                className="chip"
                aria-label="Edit link"
                onClick={() => {
                  setEditing(r.id)
                  setT(r.title)
                  setU(r.url)
                  setErr('')
                }}
              >
                Edit
              </button>
              <button
                className="chip"
                aria-label="Delete link"
                onClick={() =>
                  void deleteLink(r.id)
                    .then(load)
                    .catch(() => setErr('Could not delete'))
                }
              >
                ✕
              </button>
            </div>
          ),
        )}
        {node !== undefined && editing === null ? (
          <div className="nt-lk-add">
            {fields(null)}
            <button className="chip" onClick={() => submit(null)}>
              + Link
            </button>
          </div>
        ) : null}
        {err ? <div className="k nt-lk-err">{err}</div> : null}
      </div>
    </>
  )
}
