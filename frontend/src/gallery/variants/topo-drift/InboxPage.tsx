// Topo drift, Inbox: the calm page. A list, a reader, and the land of the mail's workspace far behind. Waypoint
// reads mail and never writes any: there is nothing here to reply, draft or send with.

import { Fragment, useEffect, useMemo, useState } from 'react'
import type { Demo } from '../../useDemo'
import { sourcesKey } from './field'
import type { Hub } from '../../kit/hub'
import { behindSources } from './model'
import type { Palette } from './palette'
import { useKeys } from '../../kit/keys'
import type { Opts } from './settings'
import Terrain from './Terrain'

/** Web addresses in a line of mail become links that open in the browser. */
function Text({ text }: { text: string }) {
  return (
    <>
      {text.split(/(https?:\/\/[^\s)]+)/g).map((part, i) =>
        /^https?:/.test(part) ? (
          <a key={i} className="td-wikilink" href={part} target="_blank" rel="noreferrer">
            {part}
          </a>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  )
}

export function InboxPage({ d, hub, p, opts }: { d: Demo; hub: Hub; p: Palette; opts: Opts }) {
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
  useKeys(d, { ArrowDown: () => step(1), ArrowUp: () => step(-1), o: d.openInGmail, p: () => shown && d.togglePriority(m.id) })

  const ws = hub.workspaces.find((w) => w.id === m.ws) ?? hub.workspaces[0]
  const sources = behindSources(ws, { x: 0.86, y: 0.7 })
  const sig = sourcesKey(sources)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stable = useMemo(() => sources, [sig])
  const google = v.status.find((s) => s.name === 'Google sync')

  return (
    <div className="td-page td-inbox">
      <section className="td-mails" aria-label="Threads">
        <div className="td-mails-head">
          <h1 className="td-h1">Inbox</h1>
          <button type="button" className="td-btn" onClick={d.syncMail}>
            Sync now
          </button>
        </div>
        <div className="td-segs td-segs-wide" role="group" aria-label="Show">
          <button type="button" aria-pressed={d.state.mailFilter === 'all'} onClick={() => d.setMailFilter('all')}>
            All {v.mailCounts.all}
          </button>
          <button type="button" aria-pressed={d.state.mailFilter === 'priority'} onClick={() => d.setMailFilter('priority')}>
            Needs reply / Priority {v.mailCounts.priority}
          </button>
        </div>
        {google && !google.ok && <p className="td-urgent td-gap">Couldn’t load mail. {google.detail}</p>}
        {list.length === 0 && <p className="td-quiet td-gap">{d.state.mailFilter === 'priority' ? 'Nothing flagged.' : 'No mail.'}</p>}
        <ul className="td-list">
          {list.map((x) => (
            <li key={x.id} className={`td-mail${x.id === m.id ? ' is-open' : ''}${hub.unread(x.id) ? ' is-unread' : ''}`}>
              <button type="button" className="td-mail-open" aria-current={x.id === m.id ? 'true' : undefined} onClick={() => d.selectMail(x.id)}>
                <i className="td-dot" aria-hidden="true" />
                <b>{x.subject}</b>
                <span className="td-small">{x.age} ago</span>
                <span className="td-mail-from">
                  {x.from}
                  {hub.unread(x.id) && <span className="td-sr">, unread</span>}, 1 message
                </span>
              </button>
              <button type="button" className="td-flag" aria-pressed={x.priority} aria-label={`Priority, ${x.subject}`} title="Priority" onClick={() => d.togglePriority(x.id)}>
                <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true">
                  <path d="M2.5 15V1.5h9l-2.6 3.7 2.6 3.7h-9" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <div className="td-reader">
        <Terrain sources={stable} sig={sig} palette={p} step={0.05} rough={0.36} look={opts} faint quiet />
        {shown ? (
          <article className="td-letter">
            <div className="td-read-bar">
              <span className="td-segs" role="group" aria-label="View">
                <button type="button" aria-pressed={!m.original} onClick={() => m.original && d.toggleOriginal()}>
                  Clean
                </button>
                <button type="button" aria-pressed={m.original} onClick={() => !m.original && d.toggleOriginal()}>
                  Original
                </button>
              </span>
              <span className="td-pairbtns">
                <button type="button" className="td-btn" aria-pressed={m.priority} onClick={() => d.togglePriority(m.id)}>
                  {m.priority ? 'Priority on' : 'Mark priority'}
                </button>
                <button type="button" className="td-btn" onClick={d.openInGmail}>
                  Open in Gmail ↗
                </button>
              </span>
            </div>
            <h2 className="td-h1">{m.subject}</h2>
            {m.original ? (
              <dl className="td-sent">
                <dt>From</dt>
                <dd>{m.from}</dd>
                <dt>To</dt>
                <dd>{m.sent.to}</dd>
                <dt>Date</dt>
                <dd>{m.sent.date}</dd>
                <dt>Subject</dt>
                <dd>{m.subject}</dd>
              </dl>
            ) : (
              <p className="td-pair td-letter-from">
                <b>{m.from}</b>
                <span className="td-small">{m.sent.date}</span>
              </p>
            )}
            <div className="td-letter-body">
              {m.body.map((x) => (
                <p key={x}>
                  <Text text={x} />
                </p>
              ))}
            </div>
            <p className="td-pair td-letter-foot td-small">
              <span>No attachments</span>
              {m.original &&
                (images === m.id ? (
                  <span>No images in this email</span>
                ) : (
                  <button type="button" className="td-btn td-btn-quiet" onClick={() => setImages(m.id)}>
                    Load images
                  </button>
                ))}
            </p>
          </article>
        ) : (
          <p className="td-letter td-quiet">No thread open.</p>
        )}
      </div>
    </div>
  )
}
