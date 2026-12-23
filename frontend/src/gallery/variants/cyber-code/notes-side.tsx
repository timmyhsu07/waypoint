// Cyber code: beside a note, six tabs (1 to 6): the workspace's links, the outline, both ways, recent, history, stats.

import { useEffect, useState } from 'react'
import { words } from '../../kit/notes'
import { noteWs } from './cmd-places'
import { SIDE_TABS, parseLine, slug } from './helpers'
import { Cmd, Field, Frame, KV, type Ctx } from './parts'
import { recall, remember } from './settings'

/** Text with its [[links]] as buttons; a missing page is made on a click. */
export function Wiki({ ctx, text }: { ctx: Ctx; text: string }) {
  return text.split(/(\[\[[^\]]+\]\])/).map((p, i) => {
    const name = /^\[\[(.+)\]\]$/.exec(p)?.[1]
    if (!name) return <span key={i}>{p}</span>
    const has = ctx.hub.pages.some((n) => n.title === name)
    return (
      <button key={i} type="button" className="cc-wiki" data-new={!has || undefined} title={has ? `note ${name}` : `page new ${name}`} onClick={() => ctx.run(has ? `note ${name}` : `page new ${name}`)}>
        {has ? name : `+ create ${name}`}
      </button>
    )
  })
}

function Links({ ctx }: { ctx: Ctx }) {
  const w = noteWs(ctx)
  const rows = ctx.hub.linksOf(w.id)
  const [form, setForm] = useState<number | 'new' | null>(null)
  const address = (t: string) => (t.split(/\s+/).length < 2 ? { text: '// address, then title', bad: true } : null)
  return (
    <>
      <div className="com">// {slug(w.name)} links</div>
      {rows.map((l, i) => (
        <div key={l.url} className="cc-link">
          {form === i ? (
            <Field label={`Edit ${l.label}`} name="address, title" start={`${l.url} ${l.label}`} autoFocus read={address} cmd={(t) => ctx.run(`link set ${i + 1} ${t}`)} onDone={() => setForm(null)} />
          ) : (
            <>
              <button type="button" className="cc-wiki" title={`link ${i + 1}`} onClick={() => ctx.run(`link ${i + 1}`)}>
                {l.label} ↗
              </button>
              <span className="cc-acts">
                <button type="button" className="cc-cmd" aria-label={`Edit ${l.label}`} onClick={() => setForm(i)}>
                  <i aria-hidden>▸ </i>edit
                </button>
                <Cmd ctx={ctx} cmd={`link rm ${i + 1}`} text="rm" label={`Delete ${l.label}`} />
              </span>
              <span className="com">{l.url}</span>
            </>
          )}
        </div>
      ))}
      {!rows.length && <div className="com">// none yet</div>}
      {form === 'new' ? (
        <Field label="New link" name="address, title" autoFocus read={address} cmd={(t) => ctx.run(`link add ${t}`)} onDone={() => setForm(null)} />
      ) : (
        <button type="button" className="cc-cmd" onClick={() => setForm('new')}>
          + link
        </button>
      )}
    </>
  )
}

export function NoteSide({ ctx, jump, out, open, done }: { ctx: Ctx; jump: (line: number) => void; out: string[]; open: number; done: number }) {
  const { d, hub } = ctx
  const { page, pages, v } = hub
  const tab = d.state.notesTab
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
  return (
    <Frame tag="BESIDE" label="About this page" className="cc-links">
      <div className="cc-tabs" role="group" aria-label="About this page">
        {SIDE_TABS.map(([id, text], i) => (
          <button key={id} type="button" aria-pressed={tab === id} title={`side ${id}`} onClick={() => ctx.run(`side ${id}`)}>
            <span className="n">{i + 1}</span> {text}
          </button>
        ))}
      </div>
      {tab === 'links' && <Links key={page.folder} ctx={ctx} />}
      {tab === 'outline' && (
        <>
          {heads.map((h) => (
            <button key={h.line} type="button" className="cc-line row" onClick={() => jump(h.line)}>
              <span className="gut">{h.line + 1}</span>
              <span style={{ paddingLeft: h.deep ? '2ch' : 0 }}>{h.text}</span>
            </button>
          ))}
          {!heads.length && <div className="com">// no headings</div>}
        </>
      )}
      {tab === 'both' && (
        <>
          <div className="com">// links here</div>
          {here.map((n) => (
            <div key={n.id}>
              <Wiki ctx={ctx} text={`[[${n.title}]]`} />
            </div>
          ))}
          {!here.length && <div>none</div>}
          <div className="com gap">// links out</div>
          {out.map((l) => (
            <div key={l}>
              <Wiki ctx={ctx} text={`[[${l}]]`} />
            </div>
          ))}
          {!out.length && <div>none</div>}
        </>
      )}
      {tab === 'recent' &&
        pages.slice(0, 8).map((n) => (
          <button key={n.id} type="button" className="cc-line row" onClick={() => ctx.run(`note ${n.title}`)}>
            <span className="t">{n.title}</span>
            <span className="com">{n.edited}</span>
          </button>
        ))}
      {tab === 'history' && (
        <>
          <KV k="last commit">{commits[0].time}</KV>
          <KV k="commits">{commits.length}</KV>
          {commits.slice(0, 5).map((h) => (
            <div key={`${h.time}${h.note}`} className="cc-line row">
              <span className="t">{h.note}</span>
              <span className="com">{h.time}</span>
            </div>
          ))}
        </>
      )}
      {tab === 'stats' && (
        <>
          <KV k="words">{words(page.md)}</KV>
          <KV k="open lines">{open}</KV>
          <KV k="done lines">{done}</KV>
          <KV k="last saved">{page.edited}</KV>
          <div className="com gap">// {page.path}</div>
        </>
      )}
    </Frame>
  )
}
