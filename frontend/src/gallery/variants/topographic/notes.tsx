// Topographic: a note is kept at the town it belongs to. The band looks at that town (the week page looks over
// all five), the foreground is a section through it with its buildings standing on the plateau, and the
// ground holds the tree (folders fold), the page with Edit and Preview, and the side column: This week's
// to dos beside the week page, the workspace's links beside the others, and the backlinks.

import { PageTools } from '../../../styles/pageTools'
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import type { SampleNote } from '../../sample'
import { folderWs } from './now'
import { parseMarkdown, toMarkdown } from './markdown'
import type { Demo } from '../../useDemo'
import { LandSil, Place, PlateHead } from './place'
import { ICON } from './icons'
import { Icon, Sec, TodoRow } from './parts'
import { BAND } from './frames'
import type { Look } from './spatial'
import { townBuildings } from './terrain/scene'
import { TOWNS, heightAt, townSlots } from './terrain/world'
import { NotesRequirements } from './requirements-ui'

const WEEK_DUE = ['Today', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Text with [[name]] links: a link to the page when it exists. */
function Linked({ text, d, notes: NOTES }: { text: string; d: Demo; notes: SampleNote[] }) {
  const parts = text.split(/(\[\[[^\]]+\]\])/g)
  return (
    <>
      {parts.map((p, i) => {
        const m = /^\[\[([^\]]+)\]\]$/.exec(p)
        if (!m) return <Fragment key={i}>{p}</Fragment>
        const target = NOTES.find((n) => n.title.toLowerCase() === m[1].toLowerCase())
        return target ? (
          <button key={i} type="button" className="tp-wikilink" onClick={() => d.selectNote(target.id)}>
            {m[1]}
          </button>
        ) : d.live ? <Fragment key={i}>{p}</Fragment> : (
          <button key={i} type="button" className="tp-wikilink is-missing" title="Create this page" onClick={() => d.doAct('Created', m[1])}>
            {m[1]} +
          </button>
        )
      })}
    </>
  )
}

export function NotesScreen({ d, compact, look }: { d: Demo; compact: boolean; look: Look }) {
  const { notes: NOTES, notePaths: NOTE_PATHS, backlinks: BACKLINKS, wsLinks: WS_LINKS } = d.state.data
  const note = d.view.note
  const ws = folderWs(note.folder, d.view.workspaces)
  const wsAt = ws ? d.view.workspaces.findIndex((w) => w.id === ws) : -1
  const town = townSlots(d.view.workspaces).indexOf(wsAt)
  const mode = d.live ? 'preview' : d.state.noteMode
  const [texts, setTexts] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState<'typing' | 'saved' | null>(null)
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const md = texts[note.id] ?? toMarkdown(note)
  const onType = (v: string) => {
    setTexts((t) => ({ ...t, [note.id]: v }))
    setSaved('typing')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setSaved('saved'), 1000)
  }
  const folders = [...new Set(NOTES.map((n) => n.folder))]
  const isWeek = note.folder === 'This week'
  const silH = compact ? 64 : 92
  const t = town >= 0 ? TOWNS[town] : null
  const a: [number, number] = t ? [t.x - 12, t.y] : [-2, 15]
  const b: [number, number] = t ? [t.x + 12, t.y] : [42, 15]

  const side: ReactNode = (
    <aside className="tp-col-stack tp-note-side">
      {isWeek ? (
        <Sec title="This week" aside="Due Monday to Sunday" id="tp-thisweek-h">
          <ul className="tp-todos">
            {d.view.todos
              .filter((x) => WEEK_DUE.includes(x.when))
              .map((x) => (
                <TodoRow key={x.id} t={x} d={d} />
              ))}
          </ul>
        </Sec>
      ) : (
        <>
          <Sec title="Links" aside={ws ? d.view.workspaces[wsAt]?.name : undefined} id="tp-links-h">
            <ul className="tp-links">
              {(ws ? (WS_LINKS[ws] ?? []) : []).map((l) => (
                <li key={l.label}>
                  <span>{l.label}</span>
                  <span className="tp-mono tp-ink2">{l.site}</span>
                </li>
              ))}
            </ul>
          </Sec>
          <Sec title="Linked to dos" id="tp-linked-h">
            <ul className="tp-todos">
              {d.view.todos
                .filter((x) => x.ws === ws)
                .map((x) => (
                  <TodoRow key={x.id} t={x} d={d} showWs={false} />
                ))}
            </ul>
          </Sec>
        </>
      )}
      <Sec title="Backlinks" aside={`${BACKLINKS.length} pages`} id="tp-back-h">
        <ul className="tp-list">
          {BACKLINKS.map((bl) => {
            const target = NOTES.find((n) => n.title === bl)
            return (
              <li key={bl}>
                <button type="button" className="tp-link" onClick={() => target && d.selectNote(target.id)}>
                  {bl}
                </button>
              </li>
            )
          })}
        </ul>
      </Sec>
    </aside>
  )

  return (
    <Place
      id="notes"
      compact={compact}
      look={look}
      town={town}
      band={BAND.notes}
      silH={silH}
      plate={<PlateHead title="Notes" sub={`${t ? `${d.view.workspaces[wsAt].name} workspace` : 'The week page'}. Markdown files in a local git repo, committed every 5 minutes.`} />}
      sil={(w, topo) => (
        <LandSil id={`tp-note-${town}`} p={look.palette} a={a} b={b} w={w} h={silH} topo={topo} maxPx={22}>
          {(s) =>
            t &&
            townBuildings(
              town,
              d.view.workspaces[wsAt].windows.map((x) => ({ memGb: x.memGb, live: x.mode === 'live' })),
            )
              .filter((bd) => bd.index >= 0)
              .map((bd) => {
                const px = ((bd.x - a[0]) / (b[0] - a[0])) * w
                const z0 = heightAt(bd.x, t.y)
                const y0 = s.yOf(z0)
                const y1 = s.yOf(z0 + bd.h)
                const bw = Math.max(8, (bd.w / (b[0] - a[0])) * w * 1.4)
                return (
                  <g key={bd.index} className={`tp-sil-bld${bd.live ? ' is-live' : ''}`}>
                    <rect x={px - bw / 2} y={y1} width={bw} height={y0 - y1 + 2} />
                    <rect x={px - 2} y={y1 + 5} width={4} height={Math.max(3, (y0 - y1) * 0.5)} className="tp-sil-win" />
                  </g>
                )
              })
          }
        </LandSil>
      )}
    >
      <div className="tp-cols tp-notes-cols">
        <nav className="tp-tree" aria-label="Notes">
          {folders.map((folder) => {
            const shut = open[folder] === false
            return (
              <div key={folder} className="tp-tree-group">
                <button type="button" className="tp-tree-folder" aria-expanded={!shut} onClick={() => setOpen((o) => ({ ...o, [folder]: shut }))}>
                  <Icon d={shut ? ICON.chev : ICON.down} />
                  {folder}
                </button>
                {!shut && (
                  <ul>
                    {NOTES.filter((n) => n.folder === folder).map((n) => (
                      <li key={n.id}>
                        <button type="button" aria-current={n.id === note.id} onClick={() => d.selectNote(n.id)}>
                          {n.title} <span className="tp-ink2">{Math.max(1, n.blocks.length)} KB</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )
          })}
        </nav>
        <article className="tp-sec tp-note" aria-label={note.title}>
          <header className="tp-note-head">
            <p className="tp-mono tp-note-path">{NOTE_PATHS[note.id] ?? ''}</p>
            <div className="tp-note-bar">
              <PageTools edit className="tp-btn tp-btn-sm" />
              {!d.live && <div className="tp-seg" role="group" aria-label="Mode">
                <button type="button" aria-pressed={mode === 'edit'} onClick={() => d.setNoteMode('edit')}>
                  Edit
                </button>
                <button type="button" aria-pressed={mode === 'preview'} onClick={() => d.setNoteMode('preview')}>
                  Preview
                </button>
              </div>}
              <span className="tp-ink2">{BACKLINKS.length} backlinks</span>
              <span className="tp-ink2 tp-saved" role="status">
                {saved === 'typing' ? 'Saving' : saved === 'saved' ? 'Saved' : `Edited ${note.edited}`}
              </span>
            </div>
          </header>
          {mode === 'edit' ? (
            <>
              <label className="tp-sr" htmlFor="tp-note-text">
                {note.title}, markdown
              </label>
              <textarea id="tp-note-text" className="tp-input tp-note-edit tp-mono" value={md} onChange={(e) => onType(e.target.value)} spellCheck={false} />
              <p className="tp-help">Link a page with [[name]]. Saves a second after you stop typing.</p>
            </>
          ) : (
            <div className="tp-note-body">
              {parseMarkdown(md).map((l, i) =>
                l.kind === 'h1' ? (
                  <h2 key={i} className="tp-note-title">
                    {l.text}
                  </h2>
                ) : l.kind === 'h' ? (
                  <h3 key={i}>{l.text}</h3>
                ) : l.kind === 'check' ? (
                  <p key={i} className={`tp-note-check${l.done ? ' is-done' : ''}`}>
                    <span className="tp-box" aria-hidden="true" />
                    <span>
                      <Linked text={l.text} d={d} notes={NOTES} />
                      <span className="tp-sr">{l.done ? ', done' : ', open'}</span>
                    </span>
                  </p>
                ) : (
                  <p key={i}>
                    <Linked text={l.text} d={d} notes={NOTES} />
                  </p>
                ),
              )}
            </div>
          )}
        </article>
        {side}
      </div>
      <NotesRequirements d={d} />
    </Place>
  )
}
