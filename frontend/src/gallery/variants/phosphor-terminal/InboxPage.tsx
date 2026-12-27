// Inbox: the threads, the open one to read, and the same threads as a stack of letters. Waypoint reads mail and
// never writes any: there is nothing here to reply, draft or send with.

import { Fragment, useEffect, useState } from 'react'
import type { Hub } from '../../kit/hub'
import { useKeys } from '../../kit/keys'
import { threadCounts, useThread } from '../../kit/liveMore'
import { MailThread } from '../../kit/MailThread'
import type { Demo } from '../../useDemo'
import { Letters } from './art'
import { waiting } from './live'
import { NightView } from './Night'
import { IconBtn, Seg } from './parts'

/** Web addresses in a line of mail become links that open in the browser. */
function Text({ text }: { text: string }) {
  return (
    <>
      {text.split(/(https?:\/\/[^\s)]+)/g).map((part, i) =>
        /^https?:/.test(part) ? (
          <a key={i} className="pt-link" href={part} target="_blank" rel="noreferrer">
            {part}
          </a>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  )
}

export function InboxPage({ d, hub }: { d: Demo; hub: Hub }) {
  const { v } = hub
  const list = v.mails
  const m = v.mail
  const shown = list.some((x) => x.id === m.id)
  const [images, setImages] = useState<string | null>(null)
  const { markRead } = hub
  useEffect(() => {
    if (shown) markRead(m.id)
    // Opening a thread is what reads it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.id, shown])
  const step = (by: number) => {
    const i = list.findIndex((x) => x.id === m.id)
    const to = list[Math.max(0, Math.min(list.length - 1, i + by))]
    if (to) d.selectMail(to.id)
  }
  useKeys(d, { ArrowDown: () => step(1), ArrowUp: () => step(-1), o: () => shown && d.openInGmail(), p: () => shown && d.togglePriority(m.id) })
  const google = v.status.find((s) => s.name === 'Google sync')
  const wait = waiting(d, 'mail')
  // Live the whole thread is read while this page shows; the gallery has only its sample text.
  const thread = useThread(d, true)
  const counts = threadCounts(thread)
  const more = d.hub?.more
  const original = m.original

  return (
    <div className="pt-inbox">
      <section className="pt-mails" aria-label="Threads">
        <header>
          <h1 className="pt-neon">Inbox</h1>
          <button type="button" className="pt-btn" onClick={d.syncMail}>
            Sync now
          </button>
        </header>
        <Seg
          label="Show"
          value={d.state.mailFilter}
          options={[
            { id: 'all', label: wait ? 'All' : `All ${v.mailCounts.all}` },
            { id: 'priority', label: wait ? 'Needs reply / Priority' : `Needs reply / Priority ${v.mailCounts.priority}` },
          ]}
          onPick={d.setMailFilter}
        />
        {google && !google.ok && <p className="pt-warn">Couldn’t load mail. {google.detail}</p>}
        {list.length === 0 && <p className="pt-quiet">{wait ?? (d.state.mailFilter === 'priority' ? 'Nothing flagged.' : 'No mail.')}</p>}
        <ul className="pt-scroll">
          {list.map((x) => (
            <li key={x.id} data-ws={x.ws} data-open={x.id === m.id || undefined} data-unread={hub.unread(x.id) || undefined}>
              <button type="button" className="pt-mail" aria-current={x.id === m.id ? 'true' : undefined} onClick={() => d.selectMail(x.id)}>
                <span className="pt-mail-dot" aria-hidden />
                <b>{x.subject}</b>
                <span>{x.age} ago</span>
                <span className="pt-mail-from">
                  {x.from}
                  {hub.unread(x.id) && <span className="pt-sr">, unread</span>}
                  {d.live ? x.count && `, ${x.count} ${x.count === 1 ? 'message' : 'messages'}` : ', 1 message'}
                </span>
              </button>
              <IconBtn icon="flag" label={`${x.priority ? 'Remove priority' : 'Mark priority'}, ${x.subject}`} pressed={x.priority} onClick={() => d.togglePriority(x.id)} />
            </li>
          ))}
        </ul>
        <NightView seed={6} />
      </section>

      <div className="pt-reader">
        {shown ? (
          <article className="pt-window">
            <header className="pt-window-bar">
              <div role="group" aria-label="View">
                <button type="button" aria-pressed={!m.original} onClick={() => m.original && d.toggleOriginal()}>
                  Clean
                </button>
                <button type="button" aria-pressed={m.original} onClick={() => !m.original && d.toggleOriginal()}>
                  Original
                </button>
              </div>
              <span className="pt-btns">
                <button type="button" className="pt-btn" onClick={() => d.togglePriority(m.id)}>
                  {m.priority ? 'Remove priority' : 'Mark priority'}
                </button>
                <button type="button" className="pt-btn" onClick={d.openInGmail}>
                  Open in Gmail ↗
                </button>
              </span>
            </header>
            <div className="pt-letter-page">
              <h2>{m.subject}</h2>
              {original ? (
                <dl className="pt-sent">
                  {[
                    ['From', m.from],
                    ['To', m.sent.to],
                    ['Date', m.sent.date],
                    ['Subject', m.subject],
                  ].map(([k, x]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{x}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="pt-pair pt-letter-from">
                  <b>{m.from}</b>
                  <span className="pt-dim">{m.sent.date}</span>
                </p>
              )}
              {thread ? (
                <MailThread id={m.id} thread={thread} original={original} onLink={(href) => more?.openLink(href)} onRetry={() => void more?.openThread(m.id)} buttonClass="pt-btn" />
              ) : (
                m.body.map((x) => (
                  <p key={x}>
                    <Text text={x} />
                  </p>
                ))
              )}
            </div>
            <footer className="pt-window-foot">
              {d.live ? counts && <span>{counts}</span> : <span>No attachments</span>}
              {!d.live &&
                original &&
                (images === m.id ? (
                  <span>No images in this email</span>
                ) : (
                  <button type="button" className="pt-tb" onClick={() => setImages(m.id)}>
                    Load images
                  </button>
                ))}
            </footer>
          </article>
        ) : (
          <p className="pt-quiet">{wait ?? 'No thread open.'}</p>
        )}
        {list.length > 0 && (
          <div className="pt-holo-at">
            <Letters list={list} open={shown ? m.id : null} unread={hub.unread} onOpen={d.selectMail} />
            <i className="pt-holo-ring" aria-hidden />
          </div>
        )}
      </div>
    </div>
  )
}
