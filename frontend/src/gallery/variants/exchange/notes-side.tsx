// Terminal: about a note, six tabs (1 to 6): the workspace's links, the outline, both ways, recent, history, stats.

import { useEffect, useState, type ReactNode } from 'react'
import { words } from '../../kit/notes'
import { noteWs } from './cmd-places'
import { SIDE_TABS, noteCmd, parseLine } from './helpers'
import { wait } from './ctx'
import { Field, Panel, Row, Seg, Sure, type Ctx } from './parts'
import { recall, remember } from './settings'

/** Text with its [[links]] as buttons; a missing page is made on a click. */
export function Wiki({ ctx, text }: { ctx: Ctx; text: string }) {
  return text.split(/(\[\[[^\]]+\]\])/).map((p, i) => {
    const name = /^\[\[(.+)\]\]$/.exec(p)?.[1]
    if (!name) return <span key={i}>{p}</span>
    const has = ctx.hub.pages.some((n) => n.title === name)
    return (
      <button key={i} type="button" className="ex-lk" data-new={!has || undefined} title={has ? `note ${name}` : `page new ${name}`} onClick={() => ctx.run(has ? `note ${name}` : `page new ${name}`)}>
        {has ? name : `Create ${name}`}
      </button>
    )
  })
}

function Links({ ctx }: { ctx: Ctx }) {
  const w = noteWs(ctx)
  const rows = w ? ctx.hub.linksOf(w.id) : []
  const [form, setForm] = useState<number | 'new' | null>(null)
  const address = (t: string) => (t.split(/\s+/).length < 2 ? { text: 'An address, then its title', bad: true } : null)
  if (!w) return <p className="dim">{wait(ctx, 'workspaces') ?? 'No workspaces yet'}</p>
  return (
    <>
      <p className="dim">Websites of {w.name}</p>
      {rows.map((l, i) =>
        form === i ? (
          <Field key={i} label={`Edit ${l.label}`} name="" start={`${l.url} ${l.label}`} autoFocus read={address} cmd={(t) => ctx.run(`link set ${i + 1} ${t}`)} onDone={() => setForm(null)} />
        ) : (
          <div key={`${i}${l.url}`} className="ex-row">
            <button type="button" className="ex-lk t" title={l.url} onClick={() => ctx.run(`link ${i + 1}`)}>
              {l.label}
            </button>
            <span className="ex-bs">
              <button type="button" className="ex-b" aria-label={`Edit ${l.label}`} onClick={() => setForm(i)}>
                Edit
              </button>
              <Sure ctx={ctx} cmd={`link rm ${i + 1}`} text="Delete" yes={false} label={`Delete ${l.label}`} />
            </span>
          </div>
        ),
      )}
      {!rows.length && <p className="dim">{wait(ctx, 'workspaces') ?? 'None yet'}</p>}
      <Field label="New link" hint="Add a website: address, then title" read={address} cmd={(t) => ctx.run(`link add ${t}`)} />
    </>
  )
}

export function NoteSide({ ctx, jump, out, open, done, children }: { ctx: Ctx; jump: (line: number) => void; out: string[]; open: number; done: number; children?: ReactNode }) {
  const { d, hub } = ctx
  const { page, pages, v } = hub
  // The live history is one page's, not the open one's: it stays in Page tools.
  const tabs = d.live ? SIDE_TABS.filter(([t]) => t !== 'history') : SIDE_TABS
  const tab = d.live && d.state.notesTab === 'history' ? 'links' : d.state.notesTab
  const { setNotesTab } = d
  useEffect(() => {
    const last = SIDE_TABS.find(([t]) => t === recall('notes-tab'))?.[0]
    if (last) setNotesTab(last)
  }, [setNotesTab])
  useEffect(() => {
    remember('notes-tab', tab)
  }, [tab])
  const heads = page.md.split('\n').flatMap((l, line) => {
    const m = parseLine(l)
    return m.kind === 'h1' || m.kind === 'h2' ? [{ line, text: m.text, deep: m.kind === 'h2' }] : []
  })
  const here = hub.linksHere(page)
  const commits = v.notePanels.history
  // Live pages come by path; the newest ones are those the loader read, in its order.
  const recent = (d.live ? v.notes.flatMap((n) => pages.filter((p) => p.id === n.id)) : pages).slice(0, 8)
  return (
    <Panel name="About this page" className="ex-about">
      {children}
      <Seg label="About this page" value={tab} of={tabs} onPick={(id) => ctx.run(`side ${id}`)} />
      {tab === 'links' && <Links key={page.folder} ctx={ctx} />}
      {tab === 'outline' && (
        <>
          {heads.map((h) => (
            <button key={h.line} type="button" className="ex-row go" onClick={() => jump(h.line)}>
              <span className="t" style={{ paddingLeft: h.deep ? 14 : 0 }}>{h.text}</span>
              <span className="m">line {h.line + 1}</span>
            </button>
          ))}
          {!heads.length && <p className="dim">{page.id && !page.loaded ? 'Loading…' : (wait(ctx, 'notes') ?? 'No headings')}</p>}
        </>
      )}
      {tab === 'both' && (
        <>
          <h3>Links here</h3>
          {here.map((n) => (
            <div key={n.id}>
              <Wiki ctx={ctx} text={`[[${n.title}]]`} />
            </div>
          ))}
          {!here.length && <p className="dim">None</p>}
          <h3>Links out</h3>
          {out.map((l) => (
            <div key={l}>
              <Wiki ctx={ctx} text={`[[${l}]]`} />
            </div>
          ))}
          {!out.length && <p className="dim">None</p>}
        </>
      )}
      {tab === 'recent' && !recent.length && <p className="dim">{wait(ctx, 'notes') ?? 'No pages yet'}</p>}
      {tab === 'recent' &&
        recent.map((n) => (
          <button key={n.id} type="button" className="ex-row go" onClick={() => ctx.run(noteCmd(pages, n.id))}>
            <span className="t">{n.title}</span>
            <span className="m">{n.edited}</span>
          </button>
        ))}
      {tab === 'history' && (
        <>
          <Row k="Last commit">{commits[0]?.time ?? 'none'}</Row>
          <Row k="Commits">{commits.length}</Row>
          {commits.slice(0, 5).map((h) => (
            <Row key={`${h.time}${h.note}`} k={h.note}>
              {h.time}
            </Row>
          ))}
        </>
      )}
      {tab === 'stats' && (
        <>
          <Row k="Words">{page.loaded ? words(page.md) : '…'}</Row>
          <Row k="Open lines">{open}</Row>
          <Row k="Done lines">{done}</Row>
          <Row k="Last saved">{page.state === 'saved' ? page.edited || '…' : 'not saved yet'}</Row>
          <p className="dim">{page.path}</p>
        </>
      )}
    </Panel>
  )
}
