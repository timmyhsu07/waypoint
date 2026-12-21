// Cybersigil, Notes: one reading frame for the open page, the pages by folder in a frame on its left and the
// links in a side frame on its right (links out, backlinks, outline, the workspace's websites). Edit shows the
// markdown source read only; nothing here changes a note's text.

import { Fragment, type ReactNode } from 'react'
import type { NoteBlock } from '../../sample'
import type { Demo } from '../../useDemo'
import { Divider, Frame } from './frame'

function markdownOf(blocks: NoteBlock[]): string[] {
  return blocks.map((b) => (b.kind === 'h' ? `## ${b.text}` : b.kind === 'check' ? `- [${b.done ? 'x' : ' '}] ${b.text}` : b.text))
}

function withLinks(text: string, open: (title: string) => void, known: Set<string>): ReactNode {
  return text.split(/(\[\[[^\]]+\]\])/g).map((part, i) => {
    const m = /^\[\[([^\]]+)\]\]$/.exec(part)
    if (!m) return <Fragment key={i}>{part}</Fragment>
    return known.has(m[1]) ? (
      <button key={i} type="button" className="cs-wikilink" onClick={() => open(m[1])}>
        {m[1]}
      </button>
    ) : (
      <span key={i} className="cs-wikilink-missing">
        {m[1]} (no page yet)
      </span>
    )
  })
}

export function NotesPage({ d }: { d: Demo }) {
  const n = d.view.note
  const p = d.view.notePanels
  const all = d.view.notes
  const known = new Set(all.map((x) => x.title))
  const open = (title: string) => {
    const hit = all.find((x) => x.title === title)
    if (hit) d.selectNote(hit.id)
  }
  const folders = [...new Set(all.map((x) => x.folder))]
  const mode = d.state.noteMode
  return (
    <div className="cs-notes">
      <Frame label="Pages" className="cs-side" head={false}>
        <h2 className="cs-label">Pages</h2>
        {folders.map((f) => (
          <div key={f} className="cs-folder">
            <h3 className="cs-t3 cs-folder-h">{f}</h3>
            <ul>
              {all
                .filter((x) => x.folder === f)
                .map((x) => (
                  <li key={x.id}>
                    <button type="button" className="cs-page" aria-current={x.id === n.id ? 'page' : undefined} onClick={() => d.selectNote(x.id)}>
                      <span>{x.title}</span>
                      <span className="cs-t3 cs-num">{x.edited}</span>
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        ))}
        <Divider />
        <h2 className="cs-label">Saved to git</h2>
        <ul className="cs-commits">
          {p.history.map((c, i) => (
            <li key={i}>
              <span className="cs-num cs-t3">{c.time}</span>
              <span>
                {c.note}
                <span className="cs-t2">
                  , {c.files} {c.files === 1 ? 'file' : 'files'}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </Frame>
      <Frame className="cs-read" labelledBy="cs-note-h">
        <header className="cs-read-head">
          <div>
            <span className="cs-label">
              {n.folder} · edited {n.edited}
            </span>
            <h1 id="cs-note-h" className="cs-title">
              {n.title}
            </h1>
          </div>
          <div className="cs-seg" role="radiogroup" aria-label="Show as">
            <button type="button" role="radio" aria-checked={mode === 'preview'} onClick={() => d.setNoteMode('preview')}>
              Preview
            </button>
            <button type="button" role="radio" aria-checked={mode === 'edit'} onClick={() => d.setNoteMode('edit')}>
              Source
            </button>
          </div>
        </header>
        <p className="cs-t2 cs-num">
          {p.stats.words} words · {p.stats.open} open · {p.stats.done} done · {p.backlinks.length} {p.backlinks.length === 1 ? 'backlink' : 'backlinks'}
        </p>
        <Divider />
        {mode === 'edit' ? (
          <pre className="cs-source" aria-label="Markdown source, read only">
            {markdownOf(n.blocks).map((l, i) => (
              <span key={i} className="cs-src-line">
                <span className="cs-t3 cs-src-n">{i + 1}</span>
                <span>{l}</span>
                {'\n'}
              </span>
            ))}
          </pre>
        ) : (
          <div className="cs-prose">
            {n.blocks.map((b, i) =>
              b.kind === 'h' ? (
                <h2 key={i} className="cs-h2">
                  {b.text}
                </h2>
              ) : b.kind === 'check' ? (
                <p key={i} className="cs-checkline" data-done={b.done || undefined}>
                  <span className="cs-box" aria-hidden="true">
                    {b.done ? 'x' : ''}
                  </span>
                  <span className={b.done ? 'cs-struck' : ''}>{b.text}</span>
                  <span className="cs-sr">{b.done ? ', done' : ', open'}</span>
                </p>
              ) : (
                <p key={i}>{withLinks(b.text, open, known)}</p>
              ),
            )}
          </div>
        )}
      </Frame>
      <Frame label="Links" className="cs-side" head={false}>
        <h2 className="cs-label">Links out</h2>
        <ul className="cs-links">
          {p.linksOut.map((l) => (
            <li key={l.name}>
              {l.missing ? (
                <span className="cs-t3">{l.name} (no page yet)</span>
              ) : (
                <button type="button" className="cs-wikilink" onClick={() => open(l.name)}>
                  {l.name}
                </button>
              )}
            </li>
          ))}
          {p.linksOut.length === 0 && <li className="cs-t3">None.</li>}
        </ul>
        <h2 className="cs-label">Backlinks</h2>
        <ul className="cs-links">
          {p.backlinks.map((b) => (
            <li key={b}>
              <button type="button" className="cs-wikilink" onClick={() => open(b)}>
                {b}
              </button>
            </li>
          ))}
          {p.backlinks.length === 0 && <li className="cs-t3">None.</li>}
        </ul>
        <h2 className="cs-label">Outline</h2>
        <ul className="cs-links">
          {p.outline.map((o) => (
            <li key={o} className="cs-t2">
              {o}
            </li>
          ))}
          {p.outline.length === 0 && <li className="cs-t3">No headings.</li>}
        </ul>
        <Divider />
        <h2 className="cs-label">Websites</h2>
        <ul className="cs-links">
          {p.links.map((l) => (
            <li key={l.url}>
              <a className="cs-link" href={`https://${l.url}`} target="_blank" rel="noreferrer">
                {l.label}
              </a>
              <span className="cs-t3 cs-site">{l.site}</span>
            </li>
          ))}
        </ul>
      </Frame>
    </div>
  )
}
