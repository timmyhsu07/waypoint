// Abstract, white on black: the Inbox. Two tabs, a thread list, and the open thread in the center. Waypoint
// never sends mail, so there is no reply box: the reader offers the original, Open in Gmail and a priority flag.

import { useState } from 'react'
import type { Demo } from '../../useDemo'
import { ATTACH, EARLIER, MAIL_LINKS, MSG_COUNT, UNREAD } from './data'
import { Head, Seg, useKeys, useOpenWs } from './parts'

export function InboxScreen({ d }: { d: Demo }) {
  const v = d.view
  const m = v.mail
  const list = v.mails
  const counts = v.mailCounts
  const openWs = useOpenWs(d)
  const [loaded, setLoaded] = useState(false)
  const failed = d.state.data.status.find((x) => x.name === 'Google sync')?.ok === false
  const at = list.findIndex((x) => x.id === m.id)
  const step = (by: number) => {
    const n = list[Math.max(0, Math.min(list.length - 1, (at < 0 ? 0 : at) + by))]
    if (n) d.selectMail(n.id)
  }
  useKeys({
    ArrowDown: () => step(1),
    ArrowUp: () => step(-1),
    o: () => d.openInGmail(),
    p: () => d.togglePriority(m.id),
  })
  const shown = at >= 0
  const earlier = d.live ? [] : EARLIER[m.id] ?? []
  const attachments = d.live ? [] : ATTACH[m.id] ?? []
  const links = d.live ? [] : MAIL_LINKS[m.id] ?? []
  const ws = d.state.data.workspaces.find((w) => w.id === m.ws)

  return (
    <div className="ad-screen">
      <section className="ad-side" aria-labelledby="ad-mail">
        <div>
          <Head id="ad-mail" aside={`${list.length} shown`}>
            Mail
          </Head>
          <Seg
            label="Mail tabs"
            value={d.state.mailFilter}
            options={[['all', `ALL ${counts.all}`], ['priority', `NEEDS REPLY / PRIORITY ${counts.priority}`]]}
            onPick={d.setMailFilter}
          />
          <div className="ad-actions" style={{ margin: '10px 0' }}>
            <button type="button" className="ad-btn" onClick={d.syncMail}>
              SYNC NOW
            </button>
          </div>
          {failed ? (
            <div role="alert">
              <p className="ad-warn">Couldn't load mail.</p>
              <button type="button" className="ad-btn" onClick={d.syncMail}>
                Try again
              </button>
            </div>
          ) : list.length === 0 ? (
            <p className="ad-t3">{d.state.mailFilter === 'priority' ? 'Nothing flagged.' : 'No mail.'}</p>
          ) : (
            <ul className="ad-rows">
              {list.map((x) => (
                <li key={x.id}>
                  <button type="button" className="ad-mailrow" aria-current={x.id === m.id ? 'true' : undefined} onClick={() => d.selectMail(x.id)}>
                    <span className="ad-mailrow-top">
                      <span>
                        {!d.live && UNREAD[x.id] ? <i className="ad-unread" aria-label="Unread" /> : null}
                        {x.from}
                      </span>
                      <span>{x.age}</span>
                    </span>
                    <span className="ad-mailrow-subj">{x.subject}</span>
                    <span className="ad-meta">
                      {!d.live && <>{MSG_COUNT[x.id] ?? 1} {MSG_COUNT[x.id] === 1 || !MSG_COUNT[x.id] ? 'message' : 'messages'}</>}
                      {x.priority ? <span className="ad-urgent" style={{ marginLeft: 10 }}>Priority</span> : null}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="ad-center" aria-label="The open thread">
        {shown ? (
          <article className="ad-thread">
            <h2 className="ad-thread-subj">{m.subject}</h2>
            <div className="ad-thread-tools">
              <Seg label="View" value={m.original ? 'orig' : 'hud'} options={[['hud', 'HUD'], ['orig', 'ORIGINAL']]} onPick={(v2) => { if ((v2 === 'orig') !== m.original) d.toggleOriginal() }} />
              {m.original && !d.live ? (
                <button type="button" className="ad-btn" onClick={() => { setLoaded(true); d.doAct('Loaded', 'images for this email') }} disabled={loaded}>
                  {loaded ? 'Images loaded' : 'Load images'}
                </button>
              ) : null}
              <button type="button" className="ad-btn" onClick={d.openInGmail} aria-keyshortcuts="O">
                OPEN IN GMAIL
              </button>
              <button type="button" className={`ad-btn${m.priority ? ' is-primary' : ''}`} aria-pressed={m.priority} onClick={() => d.togglePriority(m.id)} aria-keyshortcuts="P">
                PRIORITY
              </button>
            </div>

            {m.original ? (
              <div className="ad-original" role="region" aria-label="The email as sent">
                <p className="ad-meta">From: {m.from}</p>
                <p className="ad-meta">To: {m.sent?.to}</p>
                <p className="ad-meta">Date: {m.sent?.date}</p>
                {m.body.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
                {!d.live && <><p className="ad-meta">{loaded ? '[ 1 image shown ]' : '[ 1 image hidden ]'}</p></>}
              </div>
            ) : (
              <>
                {earlier.map((e) => (
                  <div key={e.time} className="ad-msg">
                    <p className="ad-meta">
                      {e.from}, {e.time}
                    </p>
                    <p>{e.text}</p>
                  </div>
                ))}
                <div className="ad-msg">
                  <p className="ad-meta">
                    {m.from}, {m.sent?.date}
                  </p>
                  <div className="ad-thread-body">
                    {m.body.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                  </div>
                </div>
              </>
            )}

            {links.length ? (
              <p className="ad-actions">
                {links.map((l) => (
                  <button key={l.url} type="button" className="ad-link" onClick={() => d.doAct('Opened', `${l.label} in the browser`)}>
                    {l.label}
                  </button>
                ))}
              </p>
            ) : null}
            {attachments.length ? (
              <p className="ad-meta">
                Attachments: {attachments.join(', ')}
              </p>
            ) : null}
          </article>
        ) : (
          <p className="ad-t3 ad-empty">{d.state.mailFilter === 'priority' ? 'Nothing flagged.' : 'No mail.'}</p>
        )}
      </section>

      <section className="ad-side" aria-label="About this thread">
        <div>
          <Head>This thread</Head>
          <ul className="ad-rows">
            <li className="ad-kv">
              <span>Status</span>
              <span>{m.priority ? 'Priority' : m.needsReply ? 'Needs reply' : 'FYI'}</span>
            </li>
            {!d.live && <><li className="ad-kv">
              <span>Messages</span>
              <span>{MSG_COUNT[m.id] ?? 1}</span>
            </li></>}
            <li className="ad-kv">
              <span>Received</span>
              <span>{m.age} ago</span>
            </li>
            <li className="ad-kv">
              <span>Workspace</span>
              <span>
                <button type="button" className="ad-link" onClick={() => openWs(m.ws)}>
                  {ws?.name ?? m.ws}
                </button>
              </span>
            </li>
          </ul>
        </div>
      </section>
    </div>
  )
}
