// Terminal: Workspaces. The list at the left, and the one that is picked in full: where I left it, what is next and its
// memory across the top; under that its windows, notes and links, its to dos, and the tabs it saved.

import { useRef, useState, type CSSProperties } from 'react'
import { openUrl } from '../../../shell'
import type { Ws } from '../../kit/hub'
import { useKeys } from '../../kit/keys'
import { useSheet } from '../../kit/liveMore'
import { aboutOpen } from '../../kit/memory'
import { count } from '../../kit/rules'
import { wait } from './ctx'
import { evWhen, hostOf, inOrder, liveMem, nextLines, noteCmd, webUrl, wsColor } from './helpers'
import { WinLine } from './map'
import { AddTodo, Cmd, Field, Meter, Panel, Seg, Sure, TodoRow, type Ctx } from './parts'
import { LastSync } from '../../kit/LastSync'

const MODES = [['close', 'Close'], ['sleep', 'Sleep'], ['live', 'Keep open']] as const

function List({ ctx }: { ctx: Ctx }) {
  const { hub } = ctx
  const [making, setMaking] = useState(false)
  return (
    <nav className="ex-wslist" aria-label="Workspaces">
      {hub.workspaces.map((w) => {
        const mem = liveMem(w.windows)
        const on = hub.ws?.id === w.id
        return (
          <button key={w.id} type="button" aria-pressed={on} title={`ws ${ctx.tag(w.id)}`} style={wsColor(w.id)} onClick={() => !on && ctx.run(`ws ${ctx.tag(w.id)}`)}>
            <b>{w.name}</b>
            <span>
              {w.windows.length ? `${w.windows.filter((x) => x.status === 'open').length} of ${count(w.windows.length, 'window')} open` : 'No windows'}
            </span>
            <span>
              {w.todos.filter((t) => !t.done).length} to do, {count(w.tabs.length, 'tab')}
            </span>
            <span className="ex-line">
              <Meter share={mem / hub.v.memBudgetGb} color="c" /> {aboutOpen(w.windows)}
              {mem.toFixed(1)} GB
            </span>
          </button>
        )
      })}
      {making ? (
        <Field label="Workspace name" autoFocus cmd={(t) => ctx.run(`new ${t}`)} onDone={() => setMaking(false)} />
      ) : (
        <button type="button" className="new" title="new <name>" onClick={() => setMaking(true)}>
          + New workspace
        </button>
      )}
    </nav>
  )
}

function One({ ctx, ws }: { ctx: Ctx; ws: Ws }) {
  const { hub } = ctx
  const { v } = hub
  const t = ctx.tag(ws.id)
  const [form, setForm] = useState<'close' | 'name' | null>(null)
  const add = useRef<HTMLInputElement>(null)
  useKeys(ctx.d, { a: () => add.current?.focus() })
  const live = ctx.d.live
  const pages = hub.pages.filter((n) => n.folder === ws.name)
  const next = nextLines(hub.events, hub.workspaces, v.now.hour, v.now.day, hub.workspaces.length).find((x) => x.ws === ws.id)?.e
  const mem = liveMem(ws.windows)
  const chrome = ctx.d.state.data.wsTimes?.[ws.id]?.chrome ?? ws.windows.some((w) => w.app === 'Chrome' && w.status !== 'closed')
  const [opened, closed] = [hub.opened[ws.id], hub.closed[ws.id]]
  const times = [opened ? `opened ${opened}` : !live && 'not opened today', closed ? `closed ${closed}` : !live && 'not closed today'].filter(Boolean).join(', ')
  const todos = inOrder(ctx.todos.filter((q) => q.ws === ws.id), v.now.day)
  return (
    <section className="ex-panel ex-one" data-focal aria-label={`${ws.name}, details`} style={wsColor(ws.id)}>
      <div className="hd">
        <div>
          <h1>{ws.name}</h1>
          <p className="dim">{[ws.sub, `Chrome window ${chrome ? 'open' : 'not open'}`].filter(Boolean).join(', ')}</p>
        </div>
        <div className="ex-bs">
          <Cmd ctx={ctx} cmd={`wake ${t}`} text="Open all" main disabled={!live && (!ws.windows.length || ws.word === 'Live')} />
          <button type="button" className="ex-b" aria-expanded={form === 'close'} title={`close ${t} <note>`} onClick={() => setForm(form === 'close' ? null : 'close')}>
            Close…
          </button>
          <Cmd ctx={ctx} cmd={`save ${t}`} text="Save tabs" />
          <Cmd ctx={ctx} cmd={`last ${t}`} text="Add last window" />
          {!ws.fixed && (
            <>
              <button type="button" className="ex-b" aria-expanded={form === 'name'} title={`rename ${t} <name>`} onClick={() => setForm(form === 'name' ? null : 'name')}>
                Rename
              </button>
              <Sure ctx={ctx} cmd={`delete ${t}`} text="Delete" />
            </>
          )}
        </div>
      </div>
      {form === 'close' && <Field label="Where you left off" name="Note" hint="Where you left off, then Enter to close it" autoFocus ok={() => true} cmd={(x) => ctx.run(`close ${t} ${x}`)} onDone={() => setForm(null)} />}
      {form === 'name' && <Field label="New name" name="Name" autoFocus start={ws.name} cmd={(x) => ctx.run(`rename ${t} ${x}`)} onDone={() => setForm(null)} />}
      <div className="top3">
        <div>
          <h3>
            Where you left off {(closed || !live) && <span>{closed ? `written ${closed}` : 'from an earlier close'}</span>}
          </h3>
          <p>{ws.leftOff || 'No note yet. Close… asks for one'}</p>
          {times && <p className="dim">{times}</p>}
        </div>
        <div>
          <h3>Next</h3>
          <p>{next ? `${evWhen(next, v.now.day)}, ${next.title}` : (wait(ctx, 'week') ?? 'Nothing this week')}</p>
        </div>
        <div>
          <h3>Memory</h3>
          <span className="ex-line">
            <Meter share={mem / v.memBudgetGb} color="c" /> {aboutOpen(ws.windows)}
            {mem.toFixed(1)} of {v.memBudgetGb} GB
          </span>
        </div>
      </div>
      <div className="cols">
        <div>
          <h3>Windows</h3>
          {ws.windows.map((w, i) => (
            <WinLine key={w.key} ctx={ctx} w={w} ws={ws.id} n={i + 1} memory />
          ))}
          {!ws.windows.length && <p className="dim">None. Drag one here on the Map, or add the last window</p>}
          <h3>Notes and links</h3>
          {pages.map((n) => (
            <button key={n.id} type="button" className="ex-row go" onClick={() => ctx.run(noteCmd(hub.pages, n.id))}>
              <span className="t link">{n.title}</span>
              <span className="m">{n.edited}</span>
            </button>
          ))}
          {hub.linksOf(ws.id).map((l) => (
            <button key={`${l.url}${l.label}`} type="button" className="ex-row go" onClick={() => (live ? openUrl(webUrl(l.url)) : ctx.d.doAct('Opened', l.label))}>
              <span className="t link">{l.label}</span>
              <span className="m">{hostOf(l.url)}</span>
            </button>
          ))}
          <Field label="New note title" hint="New note" cmd={(x) => ctx.run(`page new ${t} ${x}`)} />
        </div>
        <div>
          <h3>To do</h3>
          <ul className="ex-todos">
            {todos.map((q) => (
              <TodoRow key={q.id} ctx={ctx} t={q} place={false} />
            ))}
          </ul>
          {ws.index >= 0 && <AddTodo ctx={ctx} box={ws.name} inputRef={add} label={`Add a to do to ${ws.name}`} />}
          {ws.id === 'internships' && <Story ctx={ctx} />}
        </div>
        <div>
          <h3>
            Saved tabs <span>when I close this</span>
          </h3>
          {ws.tabs.map((x, i) => (
            <div key={i} className="ex-tab">
              {live && !x.url ? (
                <div className="ex-row">
                  <span className="t">{x.title}</span>
                  <span className="m">{x.site}</span>
                </div>
              ) : (
                <button type="button" className="ex-row go" title={x.site} onClick={() => ctx.run(`tab ${t} ${i + 1}`)}>
                  <span className="t link">{x.title}</span>
                  <span className="m">{x.site}</span>
                </button>
              )}
              <div className="ex-split">
                <Seg label={`${x.title}, when I close this workspace`} value={x.mode} of={MODES} onPick={(m) => ctx.run(`tab ${t} ${i + 1} ${m}`)} />
                <Sure ctx={ctx} cmd={`tab ${t} ${i + 1} forget`} text="Remove" yes={false} label={`Remove ${x.title}`} />
              </div>
            </div>
          ))}
          {!ws.tabs.length && <p className="dim">None. Save tabs keeps the ones open now</p>}
        </div>
      </div>
    </section>
  )
}

function Story({ ctx }: { ctx: Ctx }) {
  const { v, sheet, canSheet } = ctx.hub
  const loading = wait(ctx, 'internships')
  // Live, only whether a Sheet is linked is read; the link is never shown.
  const linked = useSheet(ctx.d)?.linked
  return (
    <div className="ex-story">
      <h3>
        Suggested internships <LastSync d={ctx.d} id="story" className="ex-lk" />
      </h3>
      <p className="dim">{loading ?? (ctx.d.live && !v.storyCheck.last ? 'Not checked yet' : `${v.storyCheck.last}: ${v.storyCheck.found} found in ${v.storyCheck.frames} frames`)}</p>
      {v.suggestions.map((s) => (
        <div key={s.index} className="ex-sugg">
          <div>
            <b>{s.company}</b>
            <span>{[s.role, s.place, s.deadline === 'Rolling' ? 'rolling' : s.deadline && `by ${s.deadline}`].filter(Boolean).join(', ')}</span>
          </div>
          {s.state ? (
            <span className="dim">{s.state === 'added' ? 'in the Sheet' : 'skipped'}</span>
          ) : (
            <span className="ex-bs">
              <Cmd ctx={ctx} cmd={`suggest ${s.index + 1} add`} text="Add" label={`Add ${s.company} to the Sheet`} main />
              <Cmd ctx={ctx} cmd={`suggest ${s.index + 1} skip`} text="Skip" label={`Skip ${s.company}`} />
            </span>
          )}
        </div>
      ))}
      {canSheet && (
        // Live, the link goes straight to the app: not through the command line and its history.
        <Field key={sheet} label="Google Sheet link" name={sheet || linked ? 'Sheet (linked)' : 'Sheet'} start={sheet} ok={(t) => t !== sheet} cmd={(t) => (ctx.d.live ? ctx.hub.setSheet(t) : ctx.run(`sheet ${t}`))} />
      )}
    </div>
  )
}

export function WorkspacesPage({ ctx }: { ctx: Ctx }) {
  const { ws } = ctx.hub
  return (
    <div className="ex-works" style={{ '--of': ctx.hub.workspaces.length } as CSSProperties}>
      <List ctx={ctx} />
      {ws ? (
        <One key={ws.id} ctx={ctx} ws={ws} />
      ) : (
        <Panel name="Workspace" focal>
          <p className="dim">{wait(ctx, 'workspaces') ?? 'No workspaces yet'}</p>
        </Panel>
      )}
    </div>
  )
}
