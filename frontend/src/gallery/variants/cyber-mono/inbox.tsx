// Cyber mono, Inbox: a ruled ledger of threads and the open one beside it. Waypoint reads mail and never writes any:
// there is nothing here to reply, draft or send with.

import { Fragment, useEffect, useState } from 'react'
import { useKeys } from '../../kit/keys'
import { loadOf } from '../../kit/hubLive'
import { threadCounts, useThread } from '../../kit/liveMore'
import { MailThread } from '../../kit/MailThread'
import { Spare } from './fx'
import { orWait, visit } from './helpers'
import { Frame, Head, IconBtn, Lead, Seg, type PageProps } from './parts'

/** Web addresses in a line of mail become links that open in the browser. */
function Text({ text, live }: { text: string; live: boolean }) {
  return (
    <>
      {text.split(/(https?:\/\/[^\s)]+)/g).map((part, i) =>
        /^https?:/.test(part) ? (
          <a key={i} className="cm-a" href={part} target="_blank" rel="noreferrer" onClick={live ? (e) => (e.preventDefault(), visit(part)) : undefined}>
            {part}
          </a>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  )
}

export function InboxPage({ d, hub }: PageProps) {
  const { v } = hub
  const list = v.mails
  const m = v.mail
  const shown = list.some((x) => x.id === m.id)
  const [images, setImages] = useState<string | null>(null)
  const { markRead } = hub
  // Live: the whole email, read only while this page shows.
  const thread = useThread(d, shown)
  const more = d.hub?.more
  const original = d.live ? d.state.original : m.original
  useEffect(() => {
    if (shown) markRead(m.id)
    // Opening a thread is what reads it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.id, shown])
  const step = (by: number) => {
    const to = list[Math.max(0, Math.min(list.length - 1, list.findIndex((x) => x.id === m.id) + by))]
    if (to) d.selectMail(to.id)
  }
  useKeys(d, { ArrowDown: () => step(1), ArrowUp: () => step(-1), o: () => shown && d.openInGmail(), p: () => shown && d.togglePriority(m.id) })
  const google = v.status.find((s) => s.name === 'Google sync')
  const unread = hub.mail.filter((x) => hub.unread(x.id)).length
  const ws = hub.workspaces.find((w) => w.id === m.ws)

  return (
    <div className="cm-inbox">
      <Frame label="Threads" spine={orWait(d, 'mail', 'mail', `${unread} of ${hub.mail.length} unread`)} share={hub.mail.length ? unread / hub.mail.length : 0} className="cm-ledger">
        <Head n="01" title="Inbox">
          <button type="button" className="cm-btn cm-btn-low" onClick={d.syncMail}>
            Sync now
          </button>
        </Head>
        <Seg
          label="Show"
          options={[{ id: 'all', label: `All ${v.mailCounts.all}` }, { id: 'priority', label: `Needs reply / Priority ${v.mailCounts.priority}` }] as const}
          value={d.state.mailFilter}
          onPick={d.setMailFilter}
        />
        {google && !google.ok && <p className="cm-bad">Couldn’t load mail. {google.detail}</p>}
        <div className="cm-ledger-page">
          <div className="cm-led cm-led-head" aria-hidden>
            <span />
            <span>Thread</span>
            <span>Mail</span>
            <span>Age</span>
            <span />
          </div>
          <ul className="cm-list">
            {list.map((x) => (
              <li key={x.id} className="cm-led" data-open={x.id === m.id || undefined} data-unread={hub.unread(x.id) || undefined}>
                <button type="button" className="cm-led-open" aria-current={x.id === m.id || undefined} onClick={() => d.selectMail(x.id)}>
                  <span>
                    <i className="cm-sq" data-on={hub.unread(x.id) || undefined} aria-hidden />
                    {hub.unread(x.id) && <span className="cm-sr">Unread</span>}
                  </span>
                  <span className="cm-two">
                    <span className="cm-strong">{x.subject}</span>
                    <span>{x.from}</span>
                  </span>
                  <span className="cm-px" aria-label={x.count === 1 || !d.live ? '1 message' : x.count ? `${x.count} messages` : undefined}>
                    {d.live ? (x.count ?? '') : 1}
                  </span>
                  <span className="cm-px">{x.age}</span>
                </button>
                <IconBtn icon="flag" label={`${x.priority ? 'Remove priority' : 'Mark priority'}: ${x.subject}`} on={x.priority} onClick={() => d.togglePriority(x.id)} />
              </li>
            ))}
            {list.length === 0 && <li className="cm-led-none">{orWait(d, 'mail', 'mail', d.state.mailFilter === 'priority' ? 'Nothing flagged' : 'No mail')}</li>}
          </ul>
        </div>
      </Frame>
      <Frame label="Reader" spine={shown ? (ws?.name ?? 'Thread') : 'No thread'} share={shown ? 1 : 0} focal className="cm-reader">
        {shown ? (
          <>
            <div className="cm-reader-bar">
              <Seg label="View" options={[{ id: 'clean', label: 'Clean' }, { id: 'original', label: 'Original' }] as const} value={original ? 'original' : 'clean'} onPick={(id) => (id === 'original') !== original && d.toggleOriginal()} />
              <span className="cm-row">
                <button type="button" className="cm-btn" onClick={() => d.togglePriority(m.id)}>
                  {m.priority ? 'Remove priority' : 'Mark priority'}
                </button>
                <button type="button" className="cm-btn cm-btn-solid" onClick={d.openInGmail}>
                  Open in Gmail ↗
                </button>
              </span>
            </div>
            <h1 className="cm-h1" key={m.id}>{m.subject}</h1>
            {original ? (
              <dl className="cm-sent">
                {[
                  ['From', m.from],
                  ['To', m.sent.to],
                  ['Date', m.sent.date],
                  ['Subject', m.subject],
                ]
                  .filter(([, x]) => x)
                  .map(([k, x]) => (
                  <Fragment key={k}>
                    <dt>{k}</dt>
                    <dd>{x}</dd>
                  </Fragment>
                ))}
              </dl>
            ) : (
              <p className="cm-pair cm-from">
                <span className="cm-strong">{m.from}</span>
                <Lead />
                <span className="cm-px">{m.sent.date}</span>
              </p>
            )}
            <div className="cm-letter" data-original={original || undefined}>
              {thread ? (
                <MailThread id={m.id} thread={thread} original={original} onLink={(href) => more?.openLink(href)} onRetry={() => void more?.openThread(m.id)} buttonClass="cm-btn cm-btn-low" />
              ) : (
                m.body.map((x) => (
                  <p key={x}>
                    <Text text={x} live={d.live} />
                  </p>
                ))
              )}
            </div>
            {!original && <Spare scene="sea" />}
            {d.live && threadCounts(thread) && (
              <div className="cm-reader-foot">
                <span>{threadCounts(thread)}</span>
              </div>
            )}
            {!d.live && <div className="cm-reader-foot">
              <span>No attachments</span>
              {m.original &&
                (images === m.id ? (
                  <span>No images in this email</span>
                ) : (
                  <button type="button" className="cm-btn cm-btn-low" onClick={() => setImages(m.id)}>
                    Load images
                  </button>
                ))}
            </div>}
          </>
        ) : (
          <p className="cm-soft">{loadOf(d, 'mail') === 'ready' ? 'No thread open' : orWait(d, 'mail', 'mail', '')}</p>
        )}
      </Frame>
    </div>
  )
}
