// Sigil brutalism, Notes: a numbered page index on the left, the open page's head as the page's one yellow
// block (title, folder, counts, Edit or Preview), the page below in plain type, and the side panels (links,
// outline, linked pages, recent, history, stats) as ruled tabs on the right.

import { Sigil } from './frame'
import type { NotesTabId } from '../../demo'
import type { NoteBlock } from '../../sample'
import type { Demo } from '../../useDemo'
import { arrowNav, linkParts, pad } from './util'

const TABS: { id: NotesTabId; label: string }[] = [
  { id: 'links', label: 'Links' },
  { id: 'outline', label: 'Outline' },
  { id: 'both', label: 'Linked' },
  { id: 'recent', label: 'Recent' },
  { id: 'history', label: 'History' },
  { id: 'stats', label: 'Stats' },
]

/** Panels always shown under the chosen tab, unless it is one of them. */
const MORE: NotesTabId[] = ['outline', 'both', 'recent']

const DAYS = ['Today', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function source(b: NoteBlock): string {
  if (b.kind === 'h') return `## ${b.text}`
  if (b.kind === 'check') return `- [${b.done ? 'x' : ' '}] ${b.text}`
  return b.text
}

function Text({ d, text }: { d: Demo; text: string }) {
  const recent = d.view.notePanels.recent
  return (
    <>
      {linkParts(text).map((part, i) => {
        if (!part.link) return <span key={i}>{part.text}</span>
        const target = recent.find((r) => r.title === part.text)
        return target ? (
          <button key={i} type="button" className="sb-wikilink" onClick={() => d.selectNote(target.id)}>
            {part.text}
          </button>
        ) : (
          <span key={i} className="sb-wikilink-missing" title="No page with this name yet">
            {part.text}
          </span>
        )
      })}
    </>
  )
}

function Panel({ d }: { d: Demo }) {
  const tab = d.state.notesTab
  const p = d.view.notePanels
  const open = (title: string) => {
    const r = p.recent.find((x) => x.title === title)
    if (r) d.selectNote(r.id)
  }
  const body = (id: NotesTabId) => (
    <>
        {id === 'links' && (
          <ul className="sb-rows">
            {p.links.map((l) => (
              <li key={l.url} className="sb-row sb-row-2">
                <a className="sb-link" href={`https://${l.url}`} target="_blank" rel="noreferrer">
                  {l.label}
                </a>
                <span className="sb-dim sb-ell">{l.site}</span>
              </li>
            ))}
          </ul>
        )}
        {id === 'outline' && (
          <ol className="sb-rows">
            {p.outline.length === 0 && <li className="sb-row">No headings.</li>}
            {p.outline.map((h, i) => (
              <li key={h} className="sb-row sb-row-2">
                <span className="sb-mono sb-dim">{pad(i + 1)}</span>
                <span className="sb-strong">{h}</span>
              </li>
            ))}
          </ol>
        )}
        {id === 'both' && (
          <>
            <h3 className="sb-k2 sb-sub-h">Links out · {pad(p.linksOut.length)}</h3>
            <ul className="sb-rows">
              {p.linksOut.length === 0 && <li className="sb-row">None.</li>}
              {p.linksOut.map((l) => (
                <li key={l.name} className="sb-row">
                  {l.missing ? (
                    <span className="sb-dim">{l.name}, no page yet</span>
                  ) : (
                    <button type="button" className="sb-rowbtn" onClick={() => open(l.name)}>
                      {l.name}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <h3 className="sb-k2 sb-sub-h">Backlinks · {pad(p.backlinks.length)}</h3>
            <ul className="sb-rows">
              {p.backlinks.length === 0 && <li className="sb-row">None.</li>}
              {p.backlinks.map((b) => (
                <li key={b} className="sb-row">
                  <button type="button" className="sb-rowbtn" onClick={() => open(b)}>
                    {b}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {id === 'recent' && (
          <ul className="sb-rows">
            {p.recent.map((r) => (
              <li key={r.id} className="sb-row">
                <button type="button" className="sb-rowbtn sb-row-2" onClick={() => d.selectNote(r.id)}>
                  <span>{r.title}</span>
                  <span className="sb-mono sb-dim">{r.edited}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {id === 'history' && (
          <ul className="sb-rows">
            {p.history.map((h) => (
              <li key={`${h.time}-${h.note}`} className="sb-row sb-row-3">
                <span className="sb-mono sb-haze">{h.time}</span>
                <span className="sb-ell">{h.note}</span>
                <span className="sb-mono sb-dim">
                  {h.files} {h.files === 1 ? 'file' : 'files'}
                </span>
              </li>
            ))}
          </ul>
        )}
        {id === 'stats' && (
          <div className="sb-stat-cells">
            {(
              [
                ['Words', p.stats.words],
                ['Open checks', p.stats.open],
                ['Done checks', p.stats.done],
                ['Backlinks', p.backlinks.length],
              ] as [string, number][]
            ).map(([k, n]) => (
              <div key={k} className="sb-stat">
                <span className="sb-strip-n">{pad(n)}</span>
                <span className="sb-k2">{k}</span>
              </div>
            ))}
          </div>
        )}
    </>
  )
  return (
    <section className="sb-cell sb-notes-side" aria-label="Page panels">
      <div className="sb-tabs" role="tablist" aria-label="Panels">
        {TABS.map((t, i) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className="sb-tab" onClick={() => d.setNotesTab(t.id)}>
            <span className="sb-mono">{pad(i + 1, 2)}</span> {t.label}
          </button>
        ))}
      </div>
      <div className="sb-tab-body" role="tabpanel" aria-label={TABS.find((t) => t.id === tab)?.label}>
        {body(tab)}
      </div>
      <div className="sb-side-more">
        {MORE.filter((id) => id !== tab).map((id) => (
          <section key={id} className="sb-side-sec" aria-label={TABS.find((t) => t.id === id)?.label}>
            <h3 className="sb-k2 sb-side-h">{TABS.find((t) => t.id === id)?.label}</h3>
            {body(id)}
          </section>
        ))}
      </div>
    </section>
  )
}

export function NotesPage({ d }: { d: Demo }) {
  const n = d.view.note
  const p = d.view.notePanels
  const mode = d.state.noteMode
  const pages = d.view.notes
  const week = d.view.todos.filter((t) => DAYS.includes(t.when))
  return (
    <div className="sb-notes">
      <nav className="sb-cell sb-index" aria-label="Pages">
        <div className="sb-cell-head">
          <h2 className="sb-display sb-h2">Pages</h2>
          <span className="sb-mono sb-dim">{pad(pages.length)}</span>
        </div>
        <ol className="sb-rows" data-arrows>
          {pages.map((r, i) => (
            <li key={r.id}>
              {(i === 0 || pages[i - 1].folder !== r.folder) && <div className="sb-folder">{r.folder}</div>}
              <button
                type="button"
                className="sb-index-row"
                data-row
                onKeyDown={arrowNav}
                aria-current={r.id === n.id ? 'page' : undefined}
                onClick={() => d.selectNote(r.id)}
              >
                <span className="sb-mono">{pad(i + 1)}</span>
                <span className="sb-ell">{r.title}</span>
                <span className="sb-mono sb-index-ed">{r.edited}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="sb-cell-head sb-week-head">
          <h2 className="sb-display sb-h2">This week</h2>
          <span className="sb-mono sb-dim">{pad(week.filter((t) => !t.done).length)}</span>
        </div>
        <ul className="sb-rows">
          {week.map((t) => (
            <li key={t.id} className="sb-row sb-row-todo">
              <label className="sb-check">
                <input type="checkbox" checked={t.done} onChange={() => d.toggleTodo(t.id)} />
                <span className={t.done ? 'sb-done' : undefined}>{t.text}</span>
              </label>
              <span className={t.urgent && !t.done ? 'sb-due' : 'sb-mono sb-dim'}>{t.when}</span>
            </li>
          ))}
        </ul>
      </nav>

      <article className="sb-note">
        <header className="sb-focal sb-note-focal">
          <Sigil pulse={d.view.note.id} />
          <div className="sb-note-meta">
            <span className="sb-k2">
              {n.folder} · edited {n.edited}
            </span>
            <div className="sb-seg sb-seg-focal" role="radiogroup" aria-label="Mode">
              <button type="button" role="radio" aria-checked={mode === 'edit'} onClick={() => d.setNoteMode('edit')}>
                Edit
              </button>
              <button type="button" role="radio" aria-checked={mode === 'preview'} onClick={() => d.setNoteMode('preview')}>
                Preview
              </button>
            </div>
          </div>
          <h2 className="sb-note-title">{n.title}</h2>
          <div className="sb-note-counts">
            <span>
              <span className="sb-mono">{pad(p.stats.words)}</span> words
            </span>
            <span>
              <span className="sb-mono">{pad(p.stats.open)}</span> open
            </span>
            <span>
              <span className="sb-mono">{pad(p.stats.done)}</span> done
            </span>
            <span>
              <span className="sb-mono">{pad(p.backlinks.length)}</span> backlinks
            </span>
          </div>
        </header>
        {mode === 'edit' ? (
          <div className="sb-cell sb-src-wrap">
            <span className="sb-k2">Source · read only</span>
            <ol className="sb-src">
              {n.blocks.map((b, i) => (
                <li key={i}>
                  <span className="sb-mono sb-dim">{pad(i + 1)}</span>
                  <code>{source(b)}</code>
                </li>
              ))}
            </ol>
          </div>
        ) : (
          <div className="sb-cell sb-body">
            {n.blocks.map((b, i) => {
              if (b.kind === 'h')
                return (
                  <h3 key={i} className="sb-body-h">
                    {b.text}
                  </h3>
                )
              if (b.kind === 'check')
                return (
                  <p key={i} className={b.done ? 'sb-body-check sb-done' : 'sb-body-check'}>
                    <span className={b.done ? 'sb-box sb-box-on' : 'sb-box'} aria-label={b.done ? 'Done' : 'Open'} role="img" />
                    <Text d={d} text={b.text} />
                  </p>
                )
              return (
                <p key={i} className="sb-body-p">
                  <Text d={d} text={b.text} />
                </p>
              )
            })}
          </div>
        )}
      </article>

      <Panel d={d} />
    </div>
  )
}
