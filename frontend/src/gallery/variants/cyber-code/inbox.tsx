// Cyber code: Inbox. The threads on a tape spine, unread ones lit; the open one read as its headers and
// text; and the workspace it belongs to beside it. Waypoint reads mail and never writes any: nothing here replies,
// drafts or sends.

import { Fragment, useEffect } from 'react'
import { useKeys } from '../../kit/keys'
import { threadCounts, useThread } from '../../kit/liveMore'
import { MailThread } from '../../kit/MailThread'
import { evWhen, isUrgent, nextFor, noteCmd, whenText } from './helpers'
import { WinLine } from './map'
import { wait } from './ctx'
import { Spare } from './fx'
import { AddTodo, Cmd, Frame, Head, KV, Seg, type Ctx } from './parts'

/** Web addresses in a line of mail become links that open in the browser. */
function Text({ text }: { text: string }) {
  return text.split(/(https?:\/\/[^\s)]+)/g).map((part, i) =>
    /^https?:/.test(part) ? (
      <a key={i} href={part} target="_blank" rel="noreferrer">
        {part}
      </a>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  )
}

const AGE: Record<string, string> = { h: 'hours', d: 'days', m: 'min' }
const ago = (a: string) => {
  const m = /^(\d+)([hdm])$/.exec(a)
  return m ? `${m[1]} ${m[1] === '1' ? AGE[m[2]].replace(/s$/, '') : AGE[m[2]]} ago` : a
}

export function InboxPage({ ctx }: { ctx: Ctx }) {
  const { hub, d, run, ui } = ctx
  const { v } = hub
  const list = v.mails
  const m = v.mail
  const shown = list.some((x) => x.id === m.id)
  const ref = (id: string) => hub.mail.findIndex((x) => x.id === id) + 1
  const { markRead } = hub
  useEffect(() => {
    if (shown) markRead(m.id)
    // Opening a thread is what reads it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.id, shown])
  const step = (by: number) => {
    const to = list[Math.max(0, Math.min(list.length - 1, list.findIndex((x) => x.id === m.id) + by))]
    if (to && to.id !== m.id) run(`mail ${ref(to.id)}`)
  }
  useKeys(d, { ArrowDown: () => step(1), ArrowUp: () => step(-1), o: () => run('gmail'), p: () => shown && run('flag') })
  const google = v.status.find((s) => s.name === 'Google sync')
  const ws = hub.workspaces.find((w) => w.id === m.ws)
  const next = nextFor(hub.events, m.ws, v.now.hour, v.now.day)
  const loading = wait(ctx, 'mail')
  const original = m.original
  // Live, the whole thread; null in the gallery, which shows its sample text.
  const thread = useThread(d, true)
  const more = d.hub?.more
  const files = threadCounts(thread)?.split(', ')[1]
  return (
    <div className="cc-inbox">
      <Frame tag="SPOOL" label="Threads" className="cc-spool">
        <Head title="inbox">
          <Cmd ctx={ctx} cmd="sync" text="sync now" />
        </Head>
        <Seg label="Show" value={d.state.mailFilter} of={[['all', `ALL ${loading ? '' : v.mailCounts.all}`], ['priority', `NEEDS REPLY / PRIORITY ${loading ? '' : v.mailCounts.priority}`]]} onPick={(f) => run(`mail ${f}`)} />
        {google && !google.ok && <p className="hot">{d.live ? 'google sync: ' : "couldn't load mail: "}{google.detail}</p>}
        {!list.length && <p className="com">{loading ?? `// ${d.state.mailFilter === 'priority' ? 'nothing flagged' : 'no mail'}`}</p>}
        <ul>
          {list.map((x) => {
            const unread = hub.unread(x.id)
            return (
              <li key={x.id} data-unread={unread || undefined} data-open={x.id === m.id || undefined}>
                <button type="button" aria-current={x.id === m.id ? 'true' : undefined} onClick={() => run(`mail ${ref(x.id)}`)}>
                  <span className="com">
                    {ago(x.age)}
                    {unread && <span className="osd flat"> unread</span>}
                  </span>
                  <b>{x.subject}</b>
                  <span>
                    <span className="k">{x.from}</span>
                    {!d.live && <span className="com">, 1 message</span>}
                    {d.live && !!x.count && <span className="com">, {x.count === 1 ? '1 message' : `${x.count} messages`}</span>}
                  </span>
                </button>
                <button type="button" className="flag" aria-pressed={x.priority} aria-label={`${x.priority ? 'Remove priority' : 'Mark priority'}, ${x.subject}`} title={`flag ${ref(x.id)}`} onClick={() => run(`flag ${ref(x.id)}`)}>
                  {x.priority ? '⚑' : '⚐'}
                </button>
              </li>
            )
          })}
        </ul>
      </Frame>
      <Frame tag="MAIL" label="Reader" focal className={`cc-mail${ws && shown ? '' : ' wide'}`}>
        {shown ? (
          <>
            <div className="cc-head">
              <Seg label="View" value={d.state.original ? 'original' : 'clean'} of={[['clean', 'HUD'], ['original', 'ORIGINAL']]} onPick={(x) => run(x)} />
              <span className="cc-cmds">
                <Cmd ctx={ctx} cmd="flag" text={m.priority ? 'remove priority' : 'mark priority'} />
                <Cmd ctx={ctx} cmd="gmail" text="open in gmail ↗" />
              </span>
            </div>
            <h1 className="cc-h1">{m.subject}</h1>
            <div className="heads">
              <KV k="from">{m.from}</KV>
              {original && m.sent?.to && <KV k="to">{m.sent.to}</KV>}
              <KV k="date">{m.sent?.date}</KV>
              {original && <KV k="subject">{m.subject}</KV>}
              {(!d.live || files) && (
                <KV k="attached">
                  <span className="com">{!files || files === 'no attachments' ? 'none' : files}</span>
                </KV>
              )}
            </div>
            {thread && more ? (
              <div className="text" data-plain={original || undefined}>
                <MailThread id={m.id} thread={thread} original={d.state.original} onLink={(href) => more.openLink(href)} onRetry={() => void more.openThread(m.id)} buttonClass="cc-cmd" />
              </div>
            ) : (
              <>
                {d.live && <div className="com">// a preview only: the whole email is in Gmail</div>}
                <div className="text" data-plain={original || undefined}>
                  {m.body.map((x, i) => (
                    <p key={x} data-n={i + 1}>
                      <Text text={x} />
                    </p>
                  ))}
                </div>
                {original && <div className="cc-cmds">{ui.images === m.id ? <span className="com">// no images in this email</span> : <Cmd ctx={ctx} cmd="images" text="load images" />}</div>}
              </>
            )}
            {!original && <Spare scene="tide" />}
          </>
        ) : (
          <div className="com">{loading ?? '// no thread open'}</div>
        )}
      </Frame>
      {ws && shown && (
        <Frame tag="BOX" label={`${ws.name}, where this belongs`} className="cc-about">
          <Head title={ws.name.toLowerCase()}>
            <Cmd ctx={ctx} cmd={`ws ${ctx.tag(ws.id)}`} text={`open ${ws.name}`} />
          </Head>
          <div className="com">// {ws.sub}</div>
          <h2>next</h2>
          <div>
            {next ? (
              <>
                <span className={next.day === v.now.day ? 'nx' : 'com'}>{evWhen(next, v.now.day)}</span> {next.title}
              </>
            ) : (
              <span className="com">{wait(ctx, 'week') ?? '// no events this week'}</span>
            )}
          </div>
          <h2>to do</h2>
          {ctx.todos
            .filter((t) => t.ws === ws.id)
            .map((t) => (
              <button key={t.id} type="button" className="cc-line row" role="checkbox" aria-checked={t.done} aria-label={t.text} onClick={() => run(`done ${t.n}`)}>
                <span className="osd flat">{t.done ? '[x]' : '[ ]'}</span>
                <span className={`t${t.done ? ' dn' : ''}`}>{t.text}</span>
                <span className={isUrgent(t) ? 'hot' : 'com'}>{whenText(t.when)}</span>
              </button>
            ))}
          <AddTodo ctx={ctx} box={ws.name} label={`Add a to do to ${ws.name}`} />
          <h2>windows</h2>
          {ws.windows.map((w, i) => (
            <WinLine key={w.key} ctx={ctx} w={w} ws={ws.id} n={i + 1} />
          ))}
          <h2>pages</h2>
          {hub.pages
            .filter((p) => p.folder === ws.name)
            .map((p) => (
              <button key={p.id} type="button" className="cc-line row" onClick={() => run(noteCmd(hub.pages, p.id))}>
                <span className="k">{p.title}</span>
                <span className="com">{p.edited}</span>
              </button>
            ))}
        </Frame>
      )}
    </div>
  )
}
