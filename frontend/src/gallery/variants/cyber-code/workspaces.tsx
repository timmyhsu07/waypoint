// Cyber code: Workspaces. Each workspace is a block of source on the canvas: its windows are calls, its to dos are
// check lines and the brace closes it. The selected one's session stands beside them: what it can run, where it was
// left, its saved tabs and pages.

import { useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { openUrl } from '../../../shell'
import { appZoom, track, useMove } from '../../kit/drag'
import type { Ws } from '../../kit/hub'
import { useKeys } from '../../kit/keys'
import { useSheet } from '../../kit/liveMore'
import { count } from '../../kit/rules'
import { aboutOpen } from '../../kit/memory'
import { Board } from './Board'
import { evWhen, hostOf, liveMem, nextFor, noteCmd, slug, webUrl, wsColor } from './helpers'
import { WinLine } from './map'
import { wait } from './ctx'
import { Spare } from './fx'
import { AddTodo, Bar, Cmd, Field, Frame, Head, KV, Seg, Sure, type Ctx } from './parts'
import { readPlaces, type Box } from './settings'

const W = 285
const GAP = 10
const LH = 28
const SNAP = 5
const snap = (n: number) => Math.round(n / SNAP) * SNAP
/** A block is as tall as its lines: the head, the count, windows, to dos, the field and the brace, and two gaps. */
const tall = (w: Ws) => (3 + w.windows.length + w.todos.length + (w.index >= 0 ? 1 : 0)) * LH + 38

function Block({ ctx, ws, box, zoom, onPlace, addRef }: { ctx: Ctx; ws: Ws; box: Required<Box>; zoom: number; onPlace: (b: Box) => void; addRef: React.RefObject<HTMLInputElement | null> }) {
  const t = ctx.tag(ws.id)
  const sel = ctx.hub.ws?.id === ws.id
  const move = useMove(zoom, (dx, dy) => onPlace({ ...box, x: snap(box.x + dx), y: snap(box.y + dy) }))
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const todos = ctx.todos.filter((q) => q.ws === ws.id)
  const resize = (e: RPointerEvent) => {
    e.stopPropagation()
    const { clientX: x0, clientY: y0 } = e
    const k = zoom * appZoom(e.currentTarget)
    const at = (m: PointerEvent) => ({ w: snap(Math.max(220, box.w + (m.clientX - x0) / k)), h: snap(Math.max(80, box.h + (m.clientY - y0) / k)) })
    track(
      (m) => setSize(at(m)),
      (m) => {
        setSize(null)
        onPlace({ ...box, ...at(m) })
      },
    )
  }
  const pick = () => !move.wasDrag() && !sel && ctx.run(`ws ${t}`)
  return (
    <section
      className="cc-block"
      data-solid
      data-sel={sel || undefined}
      aria-label={ws.name}
      style={{ ...wsColor(ws.id), left: box.x + (move.delta?.x ?? 0), top: box.y + (move.delta?.y ?? 0), width: size?.w ?? box.w, height: size?.h ?? box.h }}
      onClick={(e) => e.target === e.currentTarget && pick()}
    >
      <header onPointerDown={move.onPointerDown}>
        <button type="button" aria-pressed={sel} title={`ws ${t}`} onClick={pick}>
          {slug(ws.name)}
        </button>
        <span className="p">() {'{'}</span>
        <span className={ws.word === 'Live' || ws.word === 'Mixed' ? 'osd' : 'com'}>{ws.word.toUpperCase()}</span>
      </header>
      <div className="com" onClick={pick}>
        // {count(ws.windows.length, 'window')}, {todos.filter((q) => !q.done).length} to do, {count(ws.tabs.length, 'tab')}
      </div>
      <div className="sect">
        {ws.windows.map((w, i) => (
          <WinLine key={w.key} ctx={ctx} w={w} ws={ws.id} n={i + 1} />
        ))}
      </div>
      <div className="sect">
        {todos.map((q) => (
          <button key={q.id} type="button" className="cc-line" role="checkbox" aria-checked={q.done} title={`done ${q.n}`} onClick={() => ctx.run(`done ${q.n}`)}>
            <span className="osd flat">{q.done ? '[x] ' : '[ ] '}</span>
            <span className={q.done ? 'dn' : ''}>{q.text}</span>
          </button>
        ))}
        {ws.index >= 0 && <AddTodo ctx={ctx} box={ws.name} inputRef={sel ? addRef : undefined} label={`Add a to do to ${ws.name}`} />}
      </div>
      <div className="p end">{'}'}</div>
      <span className="corner" aria-hidden onPointerDown={resize} />
    </section>
  )
}

const MODES = [['close', 'close tab'], ['sleep', 'sleep'], ['live', 'keep open']] as const

function Session({ ctx, ws }: { ctx: Ctx; ws: Ws }) {
  const { hub } = ctx
  const t = ctx.tag(ws.id)
  const [form, setForm] = useState<'close' | 'name' | null>(null)
  const pages = hub.pages.filter((n) => n.folder === ws.name)
  const next = nextFor(hub.events, ws.id, hub.v.now.hour, hub.v.now.day)
  const live = ctx.d.live
  const mem = liveMem(ws.windows)
  const chrome = ctx.d.state.data.wsTimes?.[ws.id]?.chrome ?? ws.windows.some((w) => w.app === 'Chrome' && w.status !== 'closed')
  return (
    <Frame tag="SESSION" label={`${ws.name} session`} focal className="cc-session">
      <h1 className="cc-h1">{ws.name}</h1>
      <div className="com">
        // {ws.sub ? `${ws.sub}, ` : ''}Chrome window {chrome ? 'open' : 'not open'}
      </div>
      <div className="cc-cmds wrap">
        <Cmd ctx={ctx} cmd={`wake ${t}`} text="open all" disabled={!live && (!ws.windows.length || ws.word === 'Live')} />
        <button type="button" className="cc-cmd" aria-expanded={form === 'close'} title={`close ${t} <note>`} onClick={() => setForm(form === 'close' ? null : 'close')}>
          <i aria-hidden>▸ </i>close…
        </button>
        <Cmd ctx={ctx} cmd={`save ${t}`} text="save tabs" />
        <Cmd ctx={ctx} cmd={`last ${t}`} text="add last window" />
        {!ws.fixed && (
          <>
            <button type="button" className="cc-cmd" title={`rename ${t} <name>`} onClick={() => setForm(form === 'name' ? null : 'name')}>
              <i aria-hidden>▸ </i>rename
            </button>
            <Sure ctx={ctx} cmd={`delete ${t}`} text="delete…" />
          </>
        )}
      </div>
      <KV k="memory">
        <Bar share={mem / hub.v.memBudgetGb} cells={16} /> {aboutOpen(ws.windows)}{mem.toFixed(1)} of {hub.v.memBudgetGb} GB
      </KV>
      {/* Live events name no workspace. */}
      {!live && (
        <KV k="next">
          {next ? (
            <>
              <span className={next.day === hub.v.now.day ? 'nx' : 'com'}>{evWhen(next, hub.v.now.day)}</span> {next.title}
            </>
          ) : (
            <span className="com">no events this week</span>
          )}
        </KV>
      )}
      {form === 'close' && <Field label="Where you left off" name="left off at" autoFocus ok={() => true} cmd={(x) => ctx.run(`close ${t} ${x}`)} onDone={() => setForm(null)} />}
      {form === 'name' && <Field label="New name" name="name" autoFocus start={ws.name} cmd={(x) => ctx.run(`rename ${t} ${x}`)} onDone={() => setForm(null)} />}

      <section>
        <Head title="left off">
          {(hub.closed[ws.id] || !live) && <span className="com">{hub.closed[ws.id] ? `// written ${hub.closed[ws.id]}` : '// from an earlier close'}</span>}
        </Head>
        <div className="str2">"{ws.leftOff || 'no note yet'}"</div>
        {!live ? (
          <div className="com">
            // {hub.opened[ws.id] ? `opened ${hub.opened[ws.id]}` : 'not opened today'}, {hub.closed[ws.id] ? `closed ${hub.closed[ws.id]}` : 'not closed today'}
          </div>
        ) : (
          (hub.opened[ws.id] || hub.closed[ws.id]) && (
            <div className="com">
              // {[hub.opened[ws.id] && `opened ${hub.opened[ws.id]}`, hub.closed[ws.id] && `closed ${hub.closed[ws.id]}`].filter(Boolean).join(', ')}
            </div>
          )
        )}
      </section>

      {ws.id === 'internships' && <Story ctx={ctx} />}

      <section>
        <Head title="saved tabs">{ws.tabs.length > 0 && <span className="com">// when I close this workspace</span>}</Head>
        {ws.tabs.map((x, i) => (
          <div key={i} className="cc-tabrow">
            {live && !x.url ? (
              <span className="cc-line" title={x.site}>
                <span className="gut">{i + 1}</span> <span className="k">{x.title}</span>
              </span>
            ) : (
              <button type="button" className="cc-line" title={x.site} onClick={() => ctx.run(`tab ${t} ${i + 1}`)}>
                <span className="gut">{i + 1}</span> <span className="k">{x.title}</span>
              </button>
            )}
            <Seg label={`${x.title}, when I close this workspace`} value={x.mode} of={MODES} onPick={(m) => ctx.run(`tab ${t} ${i + 1} ${m}`)} />
            <Sure ctx={ctx} cmd={`tab ${t} ${i + 1} forget`} text="remove" sure="remove?" yes={false} label={`Remove ${x.title}`} />
          </div>
        ))}
        {!ws.tabs.length && <div className="com">// none</div>}
      </section>

      <section>
        <Head title="pages and links" />
        {pages.map((n) => (
          <button key={n.id} type="button" className="cc-line row" onClick={() => ctx.run(noteCmd(hub.pages, n.id))}>
            <span className="k">{n.title}</span>
            <span className="com">{n.edited}</span>
          </button>
        ))}
        {hub.linksOf(ws.id).map((l) => (
          <button key={`${l.url}${l.label}`} type="button" className="cc-line row" onClick={() => (live ? openUrl(webUrl(l.url)) : ctx.d.doAct('Opened', l.label))}>
            <span className="k">{l.label} ↗</span>
            <span className="com">{hostOf(l.url)}</span>
          </button>
        ))}
        <Field label="New note title" name="+ note" cmd={(x) => ctx.run(`page new ${t} ${x}`)} />
      </section>
      <Spare scene="code" />
    </Frame>
  )
}

function Story({ ctx }: { ctx: Ctx }) {
  const { v, sheet, canSheet } = ctx.hub
  const loading = wait(ctx, 'internships')
  // Live, only whether a Sheet is linked is read; the link is never shown.
  const linked = useSheet(ctx.d)?.linked
  return (
    <section>
      <Head title="suggested internships">
        <Cmd ctx={ctx} cmd="check" text="check zero2sudo" />
      </Head>
      <div className="com">
        {loading ?? (ctx.d.live && !v.storyCheck.last ? '// not checked yet' : `// ${v.storyCheck.last}: ${v.storyCheck.found} found in ${v.storyCheck.frames} frames`)}
      </div>
      {v.suggestions.map((s) => (
        <div key={s.index} className="cc-sugg">
          <span>{s.company}</span>
          {s.state ? (
            <span className="com">{s.state === 'added' ? 'in the Sheet' : 'skipped'}</span>
          ) : (
            <span className="cc-cmds">
              <Cmd ctx={ctx} cmd={`suggest ${s.index + 1} add`} text="add" label={`Add ${s.company} to the Sheet`} />
              <Cmd ctx={ctx} cmd={`suggest ${s.index + 1} skip`} text="skip" label={`Skip ${s.company}`} />
            </span>
          )}
          <span className="com">
            {[s.role, s.place, s.deadline === 'Rolling' ? 'rolling' : s.deadline && `by ${s.deadline}`].filter(Boolean).join(', ')}
          </span>
        </div>
      ))}
      {canSheet && (
        // Live, the link goes straight to the app: not through the command line and its history.
        <Field key={sheet} label="Google Sheet link" name={sheet || linked ? 'sheet (linked)' : 'sheet link'} start={sheet} ok={(t) => t !== sheet} cmd={(t) => (ctx.d.live ? ctx.hub.setSheet(t) : ctx.run(`sheet ${t}`))} />
      )}
    </section>
  )
}

export function WorkspacesPage({ ctx }: { ctx: Ctx }) {
  const { hub, ui, setUi, c } = ctx
  const [making, setMaking] = useState(false)
  const addRef = useRef<HTMLInputElement>(null)
  useKeys(ctx.d, { a: () => addRef.current?.focus() })
  const own = readPlaces(c.values.board)
  // Rows of three, as tall as the tallest in each; the slot after the last one makes a new workspace.
  const loose = hub.workspaces.filter((w) => !own[w.id])
  const rowY = (row: number) => Array.from({ length: row }, (_, r) => Math.max(...loose.slice(r * 3, r * 3 + 3).map(tall)) + GAP).reduce((a, b) => a + b, 0)
  const slotAt = (i: number) => ({ x: (i % 3) * (W + GAP), y: rowY(Math.floor(i / 3)) })
  const boxes = Object.fromEntries(
    hub.workspaces.map((w): [string, Required<Box>] => {
      const o = own[w.id]
      return [w.id, { w: W, h: tall(w), ...(o ?? slotAt(loose.indexOf(w))) }]
    }),
  )
  return (
    <div className="cc-works">
      <Board
        ctx={ctx}
        view={ui.wsView}
        onView={(wsView) => setUi({ wsView })}
        label="Workspaces board"
        className="cc-blocks"
        ground={<Spare scene="drive" />}
      >
        {hub.workspaces.map((w) => (
          <Block key={w.id} ctx={ctx} ws={w} box={boxes[w.id]} zoom={ui.wsView.z} onPlace={(b) => c.set('board', JSON.stringify({ ...own, [w.id]: b }))} addRef={addRef} />
        ))}
        <div className="cc-new" data-solid style={{ left: slotAt(loose.length).x, top: slotAt(loose.length).y, width: W }}>
          {making ? (
            <Field label="Workspace name" name="new" autoFocus cmd={(t) => ctx.run(`new ${t}`)} onDone={() => setMaking(false)} />
          ) : (
            <button type="button" title="new <name>" onClick={() => setMaking(true)}>
              + New workspace
            </button>
          )}
        </div>
      </Board>
      {hub.ws ? (
        <Session key={hub.ws.id} ctx={ctx} ws={hub.ws} />
      ) : (
        <Frame tag="SESSION" label="Session" className="cc-session">
          <div className="com">{wait(ctx, 'workspaces') ?? '// no workspaces yet'}</div>
        </Frame>
      )}
    </div>
  )
}
