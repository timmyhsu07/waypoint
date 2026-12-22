// Cyber code: Notes. The library as numbered lines to call by, the page as live markdown source with its syntax
// colored (or drawn, in preview), and what the page links to beside it. Edits stay in this draft.

import { useRef } from 'react'
import { flipCheck, noteFacts, parseLine, splitLinks, toMarkdown, wsColor } from './helpers'
import { Cmd, Frame, type Ctx } from './parts'

const WS_OF: Record<string, string> = { Research: 'research', Academic: 'academic', Internships: 'internships', RealTorch: 'realtorch' }

function Links({ ctx, text }: { ctx: Ctx; text: string }) {
  return splitLinks(text).map((p, i) => {
    if (!p.link) return <span key={i}>{p.text}</span>
    const has = ctx.d.view.notes.some((n) => n.title === p.text)
    return has ? (
      <button key={i} type="button" className="cc-wiki" onClick={() => ctx.run(`note ${p.text}`)}>
        {p.text}
      </button>
    ) : (
      <span key={i} className="com">
        {p.text} (no page yet)
      </span>
    )
  })
}

/** One line of source with its syntax roles; the characters are exactly the file's. */
function SourceLine({ text }: { text: string }) {
  const m = parseLine(text)
  if (m.kind === 'h1') return <b className="hi"><span className="nx"># </span>{m.text}</b>
  if (m.kind === 'h2') return <b className="k"><span className="nx">## </span>{m.text}</b>
  if (m.kind === 'check') return <><span className="num">{text.slice(0, 6)}</span><span className={m.done ? 'dn' : ''}>{m.text}</span></>
  return <>{text.split(/(\[\[[^\]]+\]\])/).map((p, i) => <span key={i} className={p.startsWith('[[') ? 'str' : undefined}>{p}</span>)}{'\u200b'}</>
}

function Source({ ctx, area }: { ctx: Ctx; area: React.RefObject<HTMLTextAreaElement | null> }) {
  return (
    <div className="cc-src">
      <div className="ed">
        <div className="hl" aria-hidden>
          {ctx.noteText.split('\n').map((l, i) => (
            <div key={i} data-n={i + 1}>
              <SourceLine text={l} />
            </div>
          ))}
        </div>
        <textarea ref={area} aria-label="Markdown source" spellCheck={false} value={ctx.noteText} onChange={(e) => ctx.setNoteText(e.target.value)} />
      </div>
    </div>
  )
}

function Preview({ ctx }: { ctx: Ctx }) {
  return (
    <div className="cc-prose">
      {ctx.noteText.split('\n').map((l, i) => {
        const m = parseLine(l)
        if (m.kind === 'blank' || m.kind === 'h1') return null
        if (m.kind === 'h2') return <h2 key={i} data-line={i} tabIndex={-1}>{m.text}</h2>
        if (m.kind === 'check')
          return (
            <button key={i} type="button" className="cc-line ck" role="checkbox" aria-checked={m.done} onClick={() => ctx.setNoteText(flipCheck(ctx.noteText, i))}>
              <span className="num">{m.done ? '[x] ' : '[ ] '}</span>
              <span className={m.done ? 'dn' : ''}>{m.text}</span>
            </button>
          )
        return <p key={i}>{m.kind === 'item' && '- '}<Links ctx={ctx} text={m.text} /></p>
      })}
    </div>
  )
}

export function NotesPage({ ctx }: { ctx: Ctx }) {
  const { d, run } = ctx
  const n = d.view.note
  const p = d.view.notePanels
  const notes = d.view.notes
  const facts = noteFacts(ctx.noteText)
  const area = useRef<HTMLTextAreaElement>(null)
  const changed = ctx.noteText !== toMarkdown(n.title, n.blocks)
  const edit = d.state.noteMode === 'edit'
  const jump = (line: number) => {
    const el = area.current
    if (!el) {
      const h = document.querySelector<HTMLElement>(`.cc-prose [data-line="${line}"]`)
      h?.scrollIntoView({ block: 'nearest' })
      h?.focus()
      return
    }
    const lines = ctx.noteText.split('\n')
    const from = lines.slice(0, line).reduce((k, l) => k + l.length + 1, 0)
    el.focus()
    el.setSelectionRange(from, from + lines[line].length)
  }
  return (
    <div className="cc-notes">
      <Frame tag="LIBRARY" label="Pages">
        {[...new Set(notes.map((x) => x.folder))].map((f) => (
          <div key={f} className="cc-folder" style={wsColor(WS_OF[f] ?? 'fg')}>
            <h2 className="wc">{f.toLowerCase()}</h2>
            {notes.map((x, i) =>
              x.folder === f ? (
                <button key={x.id} type="button" className="cc-line row" aria-current={x.id === n.id ? 'page' : undefined} onClick={() => run(`note ${i + 1}`)}>
                  <span className="gut">{i + 1}</span>
                  <span>{x.title}</span>
                  <span className="com">{x.edited}</span>
                </button>
              ) : null,
            )}
          </div>
        ))}
        <h2 className="com sec">recent changes</h2>
        <ul className="cc-hist">
          {p.history.map((h) => (
            <li key={`${h.time}${h.note}`}>
              <span className="com">{h.time}</span>
              <span>{h.note}</span>
            </li>
          ))}
        </ul>
      </Frame>
      <Frame tag="PAGE" label={n.title} focal className="cc-page">
        <div className="cc-head">
          <div>
            <h1 className="cc-h1">{n.title}</h1>
            <div className="com">
              // {facts.words} words, {facts.open} open, {facts.done} done{changed && ', changed in this draft only'}
            </div>
          </div>
          <div className="cc-seg" role="radiogroup" aria-label="Show the note as">
            {(['edit', 'preview'] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={d.state.noteMode === m} onClick={() => run(m)}>
                {m}
              </button>
            ))}
          </div>
        </div>
        {edit ? <Source ctx={ctx} area={area} /> : <Preview ctx={ctx} />}
      </Frame>
      <Frame tag="LINKS" label="Links" className="cc-links">
        <h2 className="com">outline</h2>
        {facts.outline.map((h) => (
          <button key={h.line} type="button" className="cc-line row" onClick={() => jump(h.line)}>
            <span className="gut">{h.line + 1}</span>
            <span>{h.text}</span>
          </button>
        ))}
        {!facts.outline.length && <div>none</div>}
        <h2 className="com">links out</h2>
        {facts.links.map((l) => (
          <div key={l}>
            <Links ctx={ctx} text={`[[${l}]]`} />
          </div>
        ))}
        {!facts.links.length && <div>none</div>}
        <h2 className="com">backlinks</h2>
        {p.backlinks.map((l) => (
          <div key={l}>
            <Links ctx={ctx} text={`[[${l}]]`} />
          </div>
        ))}
        {!p.backlinks.length && <div>none</div>}
        <h2 className="com">workspace sites</h2>
        {p.links.map((l) => (
          <a key={l.url} href={`https://${l.url}`} target="_blank" rel="noreferrer">
            {l.label}
            <span className="com">{l.site}</span>
          </a>
        ))}
        <h2 className="com">due this week</h2>
        {ctx.todos
          .filter((t) => !t.done && !t.when.startsWith('Stale') && t.when !== 'No date')
          .map((t) => (
            <button key={t.id} type="button" className="cc-line row" role="checkbox" aria-checked={t.done} onClick={() => run(`done ${t.n}`)} style={wsColor(t.ws)}>
              <span className="wc">[ ]</span>
              <span>{t.text}</span>
              <span className={t.urgent ? 'hot' : 'num'}>{t.when}</span>
            </button>
          ))}
        <div className="cc-cmds">
          <Cmd ctx={ctx} cmd="todos" />
        </div>
      </Frame>
    </div>
  )
}
