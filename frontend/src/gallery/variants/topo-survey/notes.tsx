// Topo survey, Notes: the note set as a survey's field book. The left margin is the book's index and the
// notes repo's commits; the page is ruled with line numbers; the right margin holds the outline, links out,
// backlinks and the workspace's website links.

import { Fragment, type ReactNode } from 'react'
import type { NoteBlock } from '../../sample'
import type { Demo } from '../../useDemo'

function markdownOf(blocks: NoteBlock[]): string[] {
  return blocks.map((b) => (b.kind === 'h' ? `## ${b.text}` : b.kind === 'check' ? `- [${b.done ? 'x' : ' '}] ${b.text}` : b.text))
}

function withLinks(text: string, open: (title: string) => void, known: Set<string>): ReactNode {
  const parts = text.split(/(\[\[[^\]]+\]\])/g)
  return parts.map((p, i) => {
    const m = /^\[\[([^\]]+)\]\]$/.exec(p)
    if (!m) return <Fragment key={i}>{p}</Fragment>
    return known.has(m[1]) ? (
      <button key={i} type="button" className="ts-wikilink" onClick={() => open(m[1])}>
        {m[1]}
      </button>
    ) : (
      <span key={i} className="ts-wikilink-missing" title="No page yet">
        {m[1]}
      </span>
    )
  })
}

export function NotesPage({ d }: { d: Demo }) {
  const n = d.view.note
  const p = d.view.notePanels
  const known = new Set(p.recent.map((r) => r.title))
  const open = (title: string) => {
    const hit = p.recent.find((r) => r.title === title)
    if (hit) d.selectNote(hit.id)
  }
  const lines = markdownOf(n.blocks)
  const mode = d.state.noteMode
  return (
    <div className="ts-notes">
      <aside className="ts-margin" aria-label="Field book">
        <h2 className="ts-label">Field book</h2>
        <ul className="ts-index">
          {p.recent.map((r, i) => (
            <li key={r.id}>
              <button type="button" className="ts-index-row" aria-current={r.id === n.id ? 'page' : undefined} onClick={() => d.selectNote(r.id)}>
                <span className="ts-mono-s">{String(i + 1).padStart(2, '0')}</span>
                <span className="ts-index-t">{r.title}</span>
                <span className="ts-mono-s">{r.edited}</span>
              </button>
            </li>
          ))}
        </ul>
        <h2 className="ts-label">Commits</h2>
        <ul className="ts-commits">
          {p.history.map((c, i) => (
            <li key={i}>
              <span className="ts-mono-s">{c.time}</span>
              <span>
                {c.note}
                <span className="ts-p2">
                  , {c.files} {c.files === 1 ? 'file' : 'files'}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </aside>
      <article className="ts-page" aria-labelledby="ts-note-h">
        <header className="ts-page-head">
          <div>
            <span className="ts-label">
              {n.folder} · edited {n.edited}
            </span>
            <h1 id="ts-note-h" className="ts-h1">
              {n.title}
            </h1>
          </div>
          <div className="ts-seg" role="radiogroup" aria-label="Show as">
            <button type="button" role="radio" aria-checked={mode === 'edit'} onClick={() => d.setNoteMode('edit')}>
              Markdown
            </button>
            <button type="button" role="radio" aria-checked={mode === 'preview'} onClick={() => d.setNoteMode('preview')}>
              Preview
            </button>
          </div>
        </header>
        <ol className={mode === 'edit' ? 'ts-ruled ts-src' : 'ts-ruled'}>
          {mode === 'edit'
            ? lines.map((l, i) => (
                <li key={i}>
                  <span className="ts-ln" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span>{l}</span>
                </li>
              ))
            : n.blocks.map((b, i) => (
                <li key={i} id={b.kind === 'h' ? `ts-h-${i}` : undefined} className={`ts-b-${b.kind}`}>
                  <span className="ts-ln" aria-hidden="true">
                    {i + 1}
                  </span>
                  {b.kind === 'check' ? (
                    <span className={b.done ? 'ts-check ts-check-done' : 'ts-check'}>
                      <span className="ts-check-box" aria-label={b.done ? 'done' : 'open'} role="img" />
                      {withLinks(b.text, open, known)}
                    </span>
                  ) : (
                    <span>{withLinks(b.text, open, known)}</span>
                  )}
                </li>
              ))}
        </ol>
        <footer className="ts-page-foot">
          <span className="ts-label">
            {p.stats.words} words · {p.stats.open} open · {p.stats.done} done · {p.backlinks.length} backlinks
          </span>
        </footer>
      </article>
      <aside className="ts-margin ts-margin-r" aria-label="Margin">
        <h2 className="ts-label">Outline</h2>
        {p.outline.length ? (
          <ul className="ts-mlist">
            {p.outline.map((h) => {
              const i = n.blocks.findIndex((b) => b.kind === 'h' && b.text === h)
              return (
                <li key={h}>
                  <button
                    type="button"
                    className="ts-mbtn"
                    onClick={() => {
                      d.setNoteMode('preview')
                      requestAnimationFrame(() => document.getElementById(`ts-h-${i}`)?.scrollIntoView({ block: 'center' }))
                    }}
                  >
                    {h}
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="ts-p2">No headings.</p>
        )}
        <h2 className="ts-label">Links out</h2>
        {p.linksOut.length ? (
          <ul className="ts-mlist">
            {p.linksOut.map((l) => (
              <li key={l.name}>
                {l.missing ? (
                  <span className="ts-p2">{l.name}, no page yet</span>
                ) : (
                  <button type="button" className="ts-mbtn" onClick={() => open(l.name)}>
                    → {l.name}
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="ts-p2">None.</p>
        )}
        <h2 className="ts-label">Backlinks</h2>
        {p.backlinks.length ? (
          <ul className="ts-mlist">
            {p.backlinks.map((b) => (
              <li key={b}>
                <button type="button" className="ts-mbtn" onClick={() => open(b)}>
                  ← {b}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ts-p2">None.</p>
        )}
        <h2 className="ts-label">Workspace links</h2>
        <ul className="ts-mlist">
          {p.links.map((l) => (
            <li key={l.url}>
              <a className="ts-mbtn" href={`https://${l.url}`} target="_blank" rel="noreferrer">
                {l.label}
                <span className="ts-mono-s ts-site">{l.site}</span>
              </a>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  )
}
