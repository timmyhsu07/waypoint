import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { getNoteHistory, getRecentNotes, type NoteHistory, type NotesIndex } from '../api'
import { linksOut, outline, pageStats, relTime, resolveLink } from '../panels/sidepanels'
import { clock } from '../time'
import { SectionHead } from './SectionHead'
import { NOTES_TABS, type NotesTab } from '../panels/notesTabs'

const name = (p: string) => p.replace(/\.md$/, '')

type Props = {
  tab: NotesTab
  setTab: (t: NotesTab) => void
  path: string | null
  text: string
  index: NotesIndex | null
  /** Pages that link to the open one. */
  backlinks: string[]
  savedAt: number | null
  now: number
  open: (p: string) => void
  create: (name: string) => void
  goHeading: (title: string, line: number) => void
  /** The Links panel, shown under the LINKS tab. */
  linksPanel: ReactNode
}

function PageRow({ label, onClick, extra }: { label: string; onClick: () => void; extra?: string }) {
  return (
    <div className="tr nt-lk-row">
      <button className="nt-lk-open" onClick={onClick}>
        {label}
      </button>
      {extra ? <span className="k">{extra}</span> : null}
    </div>
  )
}

/** SP-N1 to SP-N6: the right column's six tabs; code only, no model call. */
export default function NotesPanels(p: Props) {
  const { tab, path, text, index } = p
  const [debounced, setDebounced] = useState(text)
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(text), 300)
    return () => window.clearTimeout(t)
  }, [text])

  const [history, setHistory] = useState<NoteHistory | null>(null)
  const [histFor, setHistFor] = useState(path)
  if (histFor !== path) {
    setHistFor(path)
    setHistory(null)
  }
  const [recent, setRecent] = useState<{ path: string; mtime_ms: number }[]>([])
  const commitMs = index?.git.last_commit_ms ?? null

  useEffect(() => {
    if (tab !== 'history' || !path) return
    let live = true
    getNoteHistory(path)
      .then((h) => live && setHistory(h))
      .catch(() => live && setHistory({ ok: false, count: 0, last_ms: null, recent: [] }))
    return () => {
      live = false
    }
  }, [tab, path, commitMs])

  useEffect(() => {
    if (tab !== 'recent') return
    let live = true
    getRecentNotes()
      .then((r) => live && setRecent(r.pages))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [tab, index])

  const heads = useMemo(() => outline(debounced), [debounced])
  const out = useMemo(() => linksOut(text), [text])
  const paths = useMemo(() => (index?.pages ?? []).map((x) => x.path), [index])
  const stats = useMemo(() => pageStats(text), [text])

  const row = (a: string, b: string | number) => (
    <div className="tr nt-lk-row" key={a}>
      <span className="k">{a}</span>
      <span style={{ marginLeft: 'auto' }}>{b}</span>
    </div>
  )

  let body: ReactNode = null
  if (tab === 'outline') {
    body = heads.length === 0 ? <div className="k">No headings</div> : heads.map((h, i) => (
      <PageRow
        key={i}
        label={`${'  '.repeat(h.level - 1)}${h.title || '(empty)'}`}
        onClick={() => p.goHeading(h.title, h.line)}
      />
    ))
  } else if (tab === 'both') {
    body = (
      <>
        <div className="k">LINKS HERE</div>
        {p.backlinks.length === 0 ? <div className="k">None</div> : null}
        {p.backlinks.map((b) => (
          <PageRow key={b} label={name(b)} onClick={() => p.open(b)} />
        ))}
        <div className="k">LINKS OUT</div>
        {out.length === 0 ? <div className="k">None</div> : null}
        {out.map((n) => {
          const hit = resolveLink(n, paths)
          return hit ? (
            <PageRow key={n} label={name(hit)} onClick={() => p.open(hit)} />
          ) : (
            <PageRow key={n} label={n} extra="+ create" onClick={() => p.create(n)} />
          )
        })}
      </>
    )
  } else if (tab === 'recent') {
    body = recent.length === 0 ? <div className="k">No pages yet</div> : recent.map((r) => (
      <PageRow key={r.path} label={name(r.path)} extra={relTime(r.mtime_ms, p.now)} onClick={() => p.open(r.path)} />
    ))
  } else if (tab === 'history') {
    body =
      !path ? (
        <div className="k">No page</div>
      ) : !history || !history.ok ? (
        <div className="k">{history ? 'No git history' : 'Loading'}</div>
      ) : (
        <>
          <div>
            {history.last_ms !== null ? `Last commit ${relTime(history.last_ms, p.now)} · ` : ''}
            {history.count} {history.count === 1 ? 'commit' : 'commits'}
          </div>
          {history.recent.slice(0, 5).map((ms) => (
            <div className="k" key={ms}>
              {new Date(ms).toLocaleDateString([], { month: 'short', day: 'numeric' })} {clock(new Date(ms))}
            </div>
          ))}
        </>
      )
  } else if (tab === 'stats') {
    const mtime = (index?.pages ?? []).find((x) => x.path === path)?.mtime_ms
    const last = p.savedAt ?? mtime ?? null
    body = (
      <>
        {row('Words', stats.words)}
        {row('Open', stats.open)}
        {row('Done', stats.done)}
        {row('Last saved', last === null ? '-' : relTime(last, p.now))}
      </>
    )
  }

  return (
    <>
      <div className="sb nt-tabs">
        {NOTES_TABS.map((t, i) => (
          <button
            key={t.id}
            className={tab === t.id ? 'chip on' : 'chip'}
            aria-label={`${t.label} (${i + 1})`}
            onClick={() => p.setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'links' ? (
        p.linksPanel
      ) : (
        <>
          <SectionHead ix="04" title={NOTES_TABS.find((t) => t.id === tab)?.label ?? ''} />
          <div className="sb nt-panel">{body}</div>
        </>
      )}
    </>
  )
}
