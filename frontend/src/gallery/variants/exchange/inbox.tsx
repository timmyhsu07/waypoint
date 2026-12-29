// Cyber: Inbox. The threads, and the one that is open; where the mail ends, stars. Waypoint reads mail and never writes
// any: nothing here replies, drafts or sends.

import { Fragment, useEffect, useRef } from 'react'
import { useKeys } from '../../kit/keys'
import { threadCounts, useThread } from '../../kit/liveMore'
import { MailThread } from '../../kit/MailThread'
import { count } from '../../kit/rules'
import { wait } from './ctx'
import { stars } from './dots'
import { Cmd, Icon, Panel, Pic, Row, Seg, type Ctx } from './parts'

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

export function InboxPage({ ctx }: { ctx: Ctx }) {
  const { hub, d, run, ui } = ctx
  const { v } = hub
  const list = v.mails
  const m = v.mail
  const shown = list.some((x) => x.id === m.id)
  const ref = (id: string) => hub.mail.findIndex((x) => x.id === id) + 1
  const reader = useRef<HTMLDivElement>(null)
  const { markRead } = hub
  useEffect(() => {
    if (shown) markRead(m.id)
    if (reader.current) reader.current.scrollTop = 0
    // Opening a thread is what reads it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.id, shown])
  const step = (by: number) => {
    const to = list[Math.max(0, Math.min(list.length - 1, list.findIndex((x) => x.id === m.id) + by))]
    if (to && to.id !== m.id) run(`mail ${ref(to.id)}`)
  }
  useKeys(d, { ArrowDown: () => step(1), ArrowUp: () => step(-1), o: () => run('gmail'), p: () => shown && run('flag') })
  const google = v.status.find((s) => s.name === 'Google sync')
  const loading = wait(ctx, 'mail')
  const { original } = m
  // Live, the whole thread; null in the gallery, which shows its sample text.
  const thread = useThread(d, true)
  const more = d.hub?.more
  const files = threadCounts(thread)?.split(', ')[1]
  const attached = !files || files === 'no attachments' ? 'none' : files
  return (
    <div className="ex-inbox">
      <Panel name="Inbox" label="Threads" className="ex-threads" right={<button type="button" className="ex-lk" title="sync" onClick={() => run('sync')}>Sync now</button>}>
        <Seg label="Show" value={d.state.mailFilter} of={[['all', `All ${loading ? '' : v.mailCounts.all}`], ['priority', `Needs reply / priority ${loading ? '' : v.mailCounts.priority}`]]} onPick={(f) => run(`mail ${f}`)} />
        {google && !google.ok && (
          <p className="ex-file">
            {d.live ? 'Google sync: ' : "Couldn't load mail: "}
            {google.detail}
          </p>
        )}
        {!list.length && <p className="dim">{loading ?? (d.state.mailFilter === 'priority' ? 'Nothing marked' : 'There is no mail')}</p>}
        <ul>
          {list.map((x) => {
            const unread = hub.unread(x.id)
            return (
              <li key={x.id} data-unread={unread || undefined} data-open={x.id === m.id || undefined}>
                <button type="button" aria-current={x.id === m.id ? 'true' : undefined} onClick={() => run(`mail ${ref(x.id)}`)}>
                  <i className="sq" data-on={unread || undefined} aria-label={unread ? 'unread' : undefined} />
                  <span className="tt">
                    <b>{x.subject}</b>
                    <span>
                      {x.from}
                      {!d.live && ', 1 message'}
                      {d.live && !!x.count && `, ${count(x.count, 'message')}`}
                    </span>
                  </span>
                  {x.priority && <span className="pr">priority</span>}
                  <span>{x.age}</span>
                </button>
                <button type="button" className="ex-ic" aria-pressed={x.priority} aria-label={`${x.priority ? 'Remove priority' : 'Mark priority'}, ${x.subject}`} title={`flag ${ref(x.id)}`} onClick={() => run(`flag ${ref(x.id)}`)}>
                  <Icon of="flag" />
                </button>
              </li>
            )
          })}
        </ul>
      </Panel>
      <Panel
        name="Mail"
        label="Reader"
        focal
        className="ex-mail"
        head={shown && <Seg label="View" value={d.state.original ? 'original' : 'clean'} of={[['clean', 'Clean'], ['original', 'Original']]} onPick={(x) => run(x)} />}
        right={
          shown ? (
            <span className="ex-bs">
              <Cmd ctx={ctx} cmd="flag" text={m.priority ? 'Remove priority' : 'Make priority'} />
              <Cmd ctx={ctx} cmd="gmail" text="Open in Gmail" main />
            </span>
          ) : undefined
        }
      >
        {shown ? (
          <div className="read" ref={reader}>
            <h1>{m.subject}</h1>
            <div className="heads">
              <Row k={<><i>From</i> {m.from}</>}>{m.sent?.date}</Row>
              {original && m.sent?.to && <Row k={<><i>To</i> {m.sent.to}</>} />}
              {(!d.live || files) && attached !== 'none' && <Row k={<><i>Attached</i> {attached}</>} />}
            </div>
            {thread && more ? (
              <div className="text" data-plain={original || undefined}>
                <MailThread id={m.id} thread={thread} original={d.state.original} onLink={(href) => more.openLink(href)} onRetry={() => void more.openThread(m.id)} buttonClass="ex-b" />
              </div>
            ) : (
              <>
                {d.live && <p className="dim">A preview only: the whole email is in Gmail</p>}
                <div className="text" data-plain={original || undefined}>
                  {m.body.map((x) => (
                    <p key={x}>
                      <Text text={x} />
                    </p>
                  ))}
                </div>
                {original && <div className="ex-bs">{ui.images === m.id ? <span className="dim">No images in this email</span> : <Cmd ctx={ctx} cmd="images" text="Load images" />}</div>}
              </>
            )}
            {!original && <Pic draw={stars} className="stars" />}
          </div>
        ) : (
          <>
            <p className="dim">{loading ?? 'Pick a thread to read it'}</p>
            <Pic draw={stars} className="stars" />
          </>
        )}
      </Panel>
    </div>
  )
}
