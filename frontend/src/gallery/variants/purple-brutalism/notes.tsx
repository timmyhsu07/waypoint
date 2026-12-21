// Purple brutalism, Notes: a numbered page index on the left, the open page's head as the page's one yellow
// block (title, folder, counts, Edit or Preview), the page below in plain type, and the side panels (links,
// outline, linked pages, recent, history, stats) as ruled tabs on the right.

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
          <button key={i} type="button" className="pb-wikilink" onClick={() => d.selectNote(target.id)}>
            {part.text}
          </button>
        ) : (
          <span key={i} className="pb-wikilink-missing" title="No page with this name yet">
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
          <ul className="pb-rows">
            {p.links.map((l) => (
              <li key={l.url} className="pb-row pb-row-2">
                <a className="pb-link" href={`https://${l.url}`} target="_blank" rel="noreferrer">
                  {l.label}
                </a>
                <span className="pb-dim pb-ell">{l.site}</span>
              </li>
            ))}
          </ul>
        )}
        {id === 'outline' && (
          <ol className="pb-rows">
            {p.outline.length === 0 && <li className="pb-row">No headings.</li>}
            {p.outline.map((h, i) => (
              <li key={h} className="pb-row pb-row-num">
                <span className="pb-mono pb-dim">{pad(i + 1)}</span>
                <span className="pb-strong">{h}</span>
              </li>
            ))}
          </ol>
        )}
        {id === 'both' && (
          <>
            <h3 className="pb-k2 pb-sub-h">Links out · {pad(p.linksOut.length)}</h3>
            <ul className="pb-rows">
              {p.linksOut.length === 0 && <li className="pb-row">None.</li>}
              {p.linksOut.map((l) => (
                <li key={l.name} className="pb-row">
                  {l.missing ? (
                    <span className="pb-dim">{l.name}, no page yet</span>
                  ) : (
                    <button type="button" className="pb-rowbtn" onClick={() => open(l.name)}>
                      {l.name}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <h3 className="pb-k2 pb-sub-h">Backlinks · {pad(p.backlinks.length)}</h3>
            <ul className="pb-rows">
              {p.backlinks.length === 0 && <li className="pb-row">None.</li>}
              {p.backlinks.map((b) => (
                <li key={b} className="pb-row">
                  <button type="button" className="pb-rowbtn" onClick={() => open(b)}>
                    {b}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {id === 'recent' && (
          <ul className="pb-rows">
            {p.recent.map((r) => (
              <li key={r.id} className="pb-row">
                <button type="button" className="pb-rowbtn pb-row-2" onClick={() => d.selectNote(r.id)}>
                  <span>{r.title}</span>
                  <span className="pb-mono pb-dim">{r.edited}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {id === 'history' && (
          <ul className="pb-rows">
            {p.history.map((h) => (
              <li key={`${h.time}-${h.note}`} className="pb-row pb-row-3">
                <span className="pb-mono pb-haze">{h.time}</span>
                <span className="pb-ell">{h.note}</span>
                <span className="pb-mono pb-dim">
                  {h.files} {h.files === 1 ? 'file' : 'files'}
                </span>
              </li>
            ))}
          </ul>
        )}
        {id === 'stats' && (
          <div className="pb-stat-cells">
            {(
              [
                ['Words', p.stats.words],
                ['Open checks', p.stats.open],
                ['Done checks', p.stats.done],
                ['Backlinks', p.backlinks.length],
              ] as [string, number][]
            ).map(([k, n]) => (
              <div key={k} className="pb-stat">
                <span className="pb-strip-n">{pad(n)}</span>
                <span className="pb-k2">{k}</span>
              </div>
            ))}
          </div>
        )}
    </>
  )
  return (
    <section className="pb-cell pb-notes-side" aria-label="Page panels">
      <div className="pb-tabs" role="tablist" aria-label="Panels">
        {TABS.map((t, i) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className="pb-tab" onClick={() => d.setNotesTab(t.id)}>
            <span className="pb-mono">{pad(i + 1, 2)}</span> {t.label}
          </button>
        ))}
      </div>
      <div className="pb-tab-body" role="tabpanel" aria-label={TABS.find((t) => t.id === tab)?.label}>
        {body(tab)}
      </div>
      <div className="pb-side-more">
        {MORE.filter((id) => id !== tab).map((id) => (
          <section key={id} className="pb-side-sec" aria-label={TABS.find((t) => t.id === id)?.label}>
            <h3 className="pb-k2 pb-side-h">{TABS.find((t) => t.id === id)?.label}</h3>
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
    <div className="pb-notes">
      <nav className="pb-cell pb-index" aria-label="Pages">
        <div className="pb-cell-head">
          <h2 className="pb-display pb-h2">Pages</h2>
          <span className="pb-mono pb-dim">{pad(pages.length)}</span>
        </div>
        <ol className="pb-rows" data-arrows>
          {pages.map((r, i) => (
            <li key={r.id}>
              {(i === 0 || pages[i - 1].folder !== r.folder) && <div className="pb-folder">{r.folder}</div>}
              <button
                type="button"
                className="pb-index-row"
                data-row
                onKeyDown={arrowNav}
                aria-current={r.id === n.id ? 'page' : undefined}
                onClick={() => d.selectNote(r.id)}
              >
                <span className="pb-mono">{pad(i + 1)}</span>
                <span className="pb-ell">{r.title}</span>
                <span className="pb-mono pb-index-ed">{r.edited}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="pb-cell-head pb-week-head">
          <h2 className="pb-display pb-h2">This week</h2>
          <span className="pb-mono pb-dim">{pad(week.filter((t) => !t.done).length)}</span>
        </div>
        <ul className="pb-rows">
          {week.map((t) => (
            <li key={t.id} className="pb-row pb-row-todo">
              <label className="pb-check">
                <input type="checkbox" checked={t.done} onChange={() => d.toggleTodo(t.id)} />
                <span className={t.done ? 'pb-done' : undefined}>{t.text}</span>
              </label>
              <span className={t.urgent && !t.done ? 'pb-due' : 'pb-mono pb-dim'}>{t.when}</span>
            </li>
          ))}
        </ul>
      </nav>

      <article className="pb-note">
        <header className="pb-focal pb-grain pb-note-focal">
          <div className="pb-note-meta">
            <span className="pb-k2">
              {n.folder} · edited {n.edited}
            </span>
            <div className="pb-seg pb-seg-focal" role="radiogroup" aria-label="Mode">
              <button type="button" role="radio" aria-checked={mode === 'edit'} onClick={() => d.setNoteMode('edit')}>
                Edit
              </button>
              <button type="button" role="radio" aria-checked={mode === 'preview'} onClick={() => d.setNoteMode('preview')}>
                Preview
              </button>
            </div>
          </div>
          <h2 className="pb-note-title">{n.title}</h2>
          <div className="pb-note-counts">
            <span>
              <span className="pb-mono">{pad(p.stats.words)}</span> words
            </span>
            <span>
              <span className="pb-mono">{pad(p.stats.open)}</span> open
            </span>
            <span>
              <span className="pb-mono">{pad(p.stats.done)}</span> done
            </span>
            <span>
              <span className="pb-mono">{pad(p.backlinks.length)}</span> backlinks
            </span>
          </div>
        </header>
        {mode === 'edit' ? (
          <div className="pb-cell pb-src-wrap">
            <span className="pb-k2">Source · read only</span>
            <ol className="pb-src">
              {n.blocks.map((b, i) => (
                <li key={i}>
                  <span className="pb-mono pb-dim">{pad(i + 1)}</span>
                  <code>{source(b)}</code>
                </li>
              ))}
            </ol>
          </div>
        ) : (
          <div className="pb-cell pb-body">
            {n.blocks.map((b, i) => {
              if (b.kind === 'h')
                return (
                  <h3 key={i} className="pb-body-h">
                    {b.text}
                  </h3>
                )
              if (b.kind === 'check')
                return (
                  <p key={i} className={b.done ? 'pb-body-check pb-done' : 'pb-body-check'}>
                    <span className={b.done ? 'pb-box pb-box-on' : 'pb-box'} aria-label={b.done ? 'Done' : 'Open'} role="img" />
                    <Text d={d} text={b.text} />
                  </p>
                )
              return (
                <p key={i} className="pb-body-p">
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
