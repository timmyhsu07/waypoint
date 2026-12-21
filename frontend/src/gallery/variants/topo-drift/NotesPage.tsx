// Topo drift, Notes: a quiet reading page. The open note's workspace stands faint behind it as one rise with
// its to dos; the list of pages on the left, the outline, backlinks and the workspace's links on the right.

import { Fragment, useMemo, useRef } from 'react'
import type { Demo } from '../../useDemo'
import { sourcesKey } from './field'
import type { Opts } from './index'
import { notesSources } from './model'
import type { Palette } from './palette'
import Terrain from './Terrain'

/** The workspace a note's folder belongs to (the "This week" page sits with Research, as in the app). */
const FOLDER_WS: Record<string, string> = {
  Research: 'research',
  Academic: 'academic',
  Internships: 'internships',
  RealTorch: 'realtorch',
  'This week': 'research',
}

function Inline({ text, d }: { text: string; d: Demo }) {
  const parts = text.split(/(\[\[[^\]]+\]\])/g)
  const recent = d.view.notePanels.recent
  return (
    <>
      {parts.map((part, i) => {
        const m = /^\[\[([^\]]+)\]\]$/.exec(part)
        if (!m) return <Fragment key={i}>{part}</Fragment>
        const target = recent.find((r) => r.title === m[1])
        return target ? (
          <button key={i} type="button" className="td-wikilink" onClick={() => d.selectNote(target.id)}>
            {m[1]}
          </button>
        ) : (
          <span key={i} className="td-wikilink is-missing">
            {m[1]}
          </span>
        )
      })}
    </>
  )
}

export function NotesPage({ d, p, opts }: { d: Demo; p: Palette; opts: Opts }) {
  const v = d.view
  const n = v.note
  const panels = v.notePanels
  const wsId = FOLDER_WS[n.folder] ?? 'research'
  const ws = v.workspaces.find((w) => w.id === wsId) ?? v.workspaces[0]
  const sources = notesSources(ws)
  const sig = sourcesKey(sources)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stable = useMemo(() => sources, [sig])
  const heads = useRef<Record<string, HTMLHeadingElement | null>>({})
  const recent = panels.recent

  return (
    <div className="td-page td-notes">
      <Terrain sources={stable} sig={sig} palette={p} step={opts.fine ? 0.08 : 0.12} rough={0.1} drift={opts.drift} faint quiet />
      <div className="td-notes-grid">
        <nav className="td-pages" aria-label="Pages">
          <h2 className="td-label">Pages</h2>
          <ul className="td-list">
            {recent.map((r) => (
              <li key={r.id}>
                <button type="button" className="td-page-btn" aria-current={r.id === n.id ? 'page' : undefined} onClick={() => d.selectNote(r.id)}>
                  <span>{r.title}</span>
                  <span className="td-mono">{r.edited}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <article className="td-read">
          <div className="td-mono">
            {n.folder}, edited {n.edited}
          </div>
          <h1 className="td-h1 td-big">{n.title}</h1>
          {n.blocks.map((b, i) => {
            if (b.kind === 'h')
              return (
                <h2 key={i} className="td-h2 td-read-h" ref={(el) => void (heads.current[b.text] = el)}>
                  {b.text}
                </h2>
              )
            if (b.kind === 'check')
              return (
                <p key={i} className={`td-read-check${b.done ? ' is-done' : ''}`}>
                  <span className="td-mono" aria-hidden="true">
                    {b.done ? '[x]' : '[ ]'}
                  </span>
                  <span className="td-sr">{b.done ? 'Done: ' : 'Open: '}</span>
                  <Inline text={b.text} d={d} />
                </p>
              )
            return (
              <p key={i} className="td-read-p">
                <Inline text={b.text} d={d} />
              </p>
            )
          })}
        </article>

        <aside className="td-notes-side">
          {panels.outline.length > 0 && (
            <section>
              <h2 className="td-label">Outline</h2>
              <ul className="td-list">
                {panels.outline.map((h) => (
                  <li key={h}>
                    <button type="button" className="td-side-btn" onClick={() => heads.current[h]?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
                      {h}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h2 className="td-label">Linked from</h2>
            {panels.backlinks.length === 0 ? (
              <p className="td-quiet">No page links here.</p>
            ) : (
              <ul className="td-list">
                {panels.backlinks.map((t) => {
                  const target = recent.find((r) => r.title === t)
                  return (
                    <li key={t}>
                      {target ? (
                        <button type="button" className="td-side-btn" onClick={() => d.selectNote(target.id)}>
                          {t}
                        </button>
                      ) : (
                        <span>{t}</span>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
          <section>
            <h2 className="td-label">{ws.name} links</h2>
            <ul className="td-list">
              {panels.links.map((l) => (
                <li key={l.url} className="td-linkrow">
                  <span>{l.label}</span>
                  <span className="td-mono">{l.site}</span>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="td-label">This page</h2>
            <p className="td-mono">
              {panels.stats.words} words, {panels.stats.open} open, {panels.stats.done} done
            </p>
          </section>
        </aside>
      </div>
    </div>
  )
}
