// Cyber mono, Notes: pages and this week's to dos on the left, the page in the middle, what it links to on the right.

import type { Demo } from '../../useDemo'
import { splitLinks, toMarkdown } from './helpers'
import { Due, Frame, Head } from './parts'

export function NotesPage({ d }: { d: Demo }) {
  const n = d.view.note
  const p = d.view.notePanels
  const notes = d.view.notes
  const folders = [...new Set(notes.map((x) => x.folder))]
  const todos = d.view.todos.filter((t) => !t.done)
  const open = (title: string) => {
    const t = notes.find((x) => x.title === title)
    if (t) d.selectNote(t.id)
  }
  return (
    <div className="cm-notes">
      <Frame label="Pages and to dos" spine={`${notes.length} pages`} share={0} className="cm-lib">
        <Head n="01" title="Pages" />
        <div>
          {folders.map((f) => (
            <div key={f} className="cm-folder">
              <div className="cm-soft">{f}</div>
              {notes
                .filter((x) => x.folder === f)
                .map((x) => (
                  <button key={x.id} type="button" className="cm-page-row" aria-current={x.id === n.id ? 'page' : undefined} onClick={() => d.selectNote(x.id)}>
                    <span>{x.title}</span>
                    <i className="cm-lead" aria-hidden />
                    <span>{x.edited}</span>
                  </button>
                ))}
            </div>
          ))}
        </div>
        <Head n="02" title="To dos">
          {todos.length} open
        </Head>
        <ul className="cm-list cm-lib-todos">
          {todos.map((t) => (
            <li key={t.id}>
              <button type="button" className="cm-check" role="checkbox" aria-checked={false} aria-label={`Done: ${t.text}`} onClick={() => d.toggleTodo(t.id)} />
              <span>{t.text}</span>
              <Due when={t.when} urgent={t.urgent} />
            </li>
          ))}
        </ul>
      </Frame>
      <Frame label={n.title} spine={n.folder} share={1} focal className="cm-page">
        <div className="cm-page-head">
          <div>
            <h1 className="cm-h1">{n.title}</h1>
            <div className="cm-soft">Edited {n.edited}</div>
          </div>
          <div className="cm-seg" role="radiogroup" aria-label="Mode">
            {(['edit', 'preview'] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={d.state.noteMode === m} onClick={() => d.setNoteMode(m)}>
                {m === 'edit' ? 'Edit' : 'Preview'}
              </button>
            ))}
          </div>
        </div>
        {d.state.noteMode === 'edit' ? (
          <pre className="cm-src" tabIndex={0} aria-label="Markdown source, read only in this draft">
            {toMarkdown(n.title, n.blocks)}
          </pre>
        ) : (
          <div className="cm-prose" tabIndex={0} aria-label="Preview">
            {n.blocks.map((b, i) =>
              b.kind === 'h' ? (
                <h2 key={i}>{b.text}</h2>
              ) : b.kind === 'check' ? (
                <div key={i} className="cm-pcheck" data-done={b.done || undefined}>
                  <span className="cm-pbox" aria-hidden />
                  <span>
                    {b.done && <span className="cm-sr">Done: </span>}
                    {b.text}
                  </span>
                </div>
              ) : (
                <p key={i}>
                  {splitLinks(b.text).map((part, j) =>
                    part.link && notes.some((x) => x.title === part.text) ? (
                      <button key={j} type="button" className="cm-wiki" onClick={() => open(part.text)}>
                        {part.text}
                      </button>
                    ) : (
                      <span key={j}>{part.text}</span>
                    ),
                  )}
                </p>
              ),
            )}
          </div>
        )}
      </Frame>
      <Frame label="This page" spine={`${p.stats.words} words`} share={0} className="cm-index">
        <Head n="03" title="Outline">
          {p.stats.open + p.stats.done > 0 ? `${p.stats.done} of ${p.stats.open + p.stats.done} checked` : undefined}
        </Head>
        <ul className="cm-list">
          {p.outline.map((h) => (
            <li key={h}>{h}</li>
          ))}
          {p.outline.length === 0 && <li className="cm-soft">No headings</li>}
        </ul>
        <Head n="04" title="Linked pages" />
        <ul className="cm-list">
          {p.linksOut.map((l) => (
            <li key={l.name} className="cm-pair">
              {l.missing ? (
                <span>{l.name}</span>
              ) : (
                <button type="button" className="cm-wiki" onClick={() => open(l.name)}>
                  {l.name}
                </button>
              )}
              <i className="cm-lead" aria-hidden />
              <span className="cm-soft">{l.missing ? 'No page yet' : 'Linked here'}</span>
            </li>
          ))}
          {p.backlinks.map((b) => (
            <li key={b} className="cm-pair">
              <button type="button" className="cm-wiki" onClick={() => open(b)}>
                {b}
              </button>
              <i className="cm-lead" aria-hidden />
              <span className="cm-soft">Links to this</span>
            </li>
          ))}
          {p.linksOut.length + p.backlinks.length === 0 && <li className="cm-soft">None</li>}
        </ul>
        <Head n="05" title="Websites" />
        <ul className="cm-list">
          {p.links.map((l) => (
            <li key={l.url} className="cm-site">
              <a className="cm-a" href={`https://${l.url}`} target="_blank" rel="noreferrer">
                {l.label}
              </a>
              <span className="cm-soft">{l.site}</span>
            </li>
          ))}
        </ul>
        <Head n="06" title="Saved versions" />
        <ul className="cm-list">
          {p.history.map((h) => (
            <li key={`${h.time}${h.note}`} className="cm-pair">
              <span>{h.note}</span>
              <i className="cm-lead" aria-hidden />
              <span className="cm-px">{h.time}</span>
            </li>
          ))}
        </ul>
      </Frame>
    </div>
  )
}
