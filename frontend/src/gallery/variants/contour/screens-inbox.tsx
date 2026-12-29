// Contour: Inbox. Two tabs, ALL and NEEDS REPLY / PRIORITY, each with its count; the reader shows each message
// with its sender and time, the files attached, the email as sent (images only on request), and the Waypoint-only
// priority flag. Waypoint never writes, replies or sends mail.

import { useState } from 'react'
import { wsName } from '../../demo'
import type { ScreenProps } from './screens'
import { useX } from './xstate'
import { syncedText } from '../../kit/sync'
import { emit } from '../../../ui'

/** Sample thread details the shared mail does not carry. */
const MAIL_X: Record<string, { unread: boolean; count: number; time: string; attach: string[]; link?: string; earlier?: { from: string; time: string; text: string } }> = {
  m1: { unread: true, count: 2, time: 'Sun 4:12 PM', attach: [], earlier: { from: 'Tim Hsu', time: 'Sat 9:40 AM', text: 'Happy to start over winter break. What dates work on your side?' } },
  m2: { unread: true, count: 1, time: 'Mon 2:05 PM', attach: ['batch3-qc.csv'], link: 'drive.example.org/batch3' },
  m3: { unread: false, count: 1, time: 'Mon 3:18 PM', attach: [], link: 'assess.example.com/start' },
  m4: { unread: false, count: 3, time: 'Mon 1:02 PM', attach: [], earlier: { from: 'Tim Hsu', time: 'Mon 12:30 PM', text: 'Is the 2 PM sync still on?' } },
  m5: { unread: false, count: 1, time: 'Sun 9:00 AM', attach: ['registration-guide.pdf'], link: 'registrar.example.edu/windows' },
}

export function InboxScreen({ d }: ScreenProps) {
  const { x } = useX()
  const v = d.view
  const m = v.mail
  const filter = d.state.mailFilter === 'priority' ? 'priority' : 'all'
  const [images, setImages] = useState<Record<string, boolean>>({})
  const mx = d.live ? undefined : MAIL_X[m.id]
  const down = x.backendDown
  const empty = v.mails.length === 0

  return (
    <div className="ct-cols ct-cols-2 ct-inbox">
      <aside className="ct-side ct-left ct-mail-side" aria-label="Threads">
        <div className="ct-mail-tabs">
          <div className="ct-choice" role="group" aria-label="Show">
            <button type="button" aria-pressed={filter === 'all'} onClick={() => d.setMailFilter('all')}>
              All <span className="ct-num">{v.mailCounts.all}</span>
            </button>
            <button type="button" aria-pressed={filter === 'priority'} onClick={() => d.setMailFilter('priority')}>
              Needs reply / Priority <span className="ct-num">{v.mailCounts.priority}</span>
            </button>
          </div>
          <span className="ct-hint">{syncedText(d.view.sync.rows[0])}</span>
          <button type="button" className="ct-btn is-small" onClick={() => emit({ type: 'page', page: 'sync' })}>
            Sync
          </button>
        </div>
        {down ? (
          <div className="ct-banner" role="alert">
            <span>Couldn't load mail.</span>
            <button type="button" className="ct-btn is-small" onClick={d.syncMail}>
              Try again
            </button>
          </div>
        ) : empty ? (
          <p className="ct-quiet">{filter === 'priority' ? 'Nothing flagged.' : 'No mail.'}</p>
        ) : (
          <ul className="ct-threads">
            {v.mails.map((t) => {
              const tx = d.live ? undefined : MAIL_X[t.id]
              return (
                <li key={t.id} className="ct-thread" data-current={t.id === m.id || undefined} data-unread={tx?.unread || undefined}>
                  <button type="button" className="ct-thread-main" aria-current={t.id === m.id ? 'true' : undefined} onClick={() => d.selectMail(t.id)}>
                    <span className="ct-thread-top">
                      <span className="ct-thread-from">
                        {tx?.unread ? <i className="ct-unread" aria-label="Unread" /> : null}
                        {t.from}
                        {tx && tx.count > 1 ? <span className="ct-meta ct-num"> ({tx.count})</span> : null}
                      </span>
                      <span className="ct-meta ct-num">{t.age}</span>
                    </span>
                    <span className="ct-thread-subj">{t.subject}</span>
                    {t.needsReply ? <span className="ct-thread-flag">Needs reply</span> : null}
                  </button>
                  <button
                    type="button"
                    className="ct-prio"
                    aria-pressed={t.priority}
                    aria-label={`Priority, ${t.subject}`}
                    title={t.priority ? 'Priority (a Waypoint flag). Click to clear.' : 'Flag as priority (a Waypoint flag, never a Gmail label)'}
                    onClick={() => d.togglePriority(t.id)}
                  >
                    <span className="ct-prio-mark" aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </aside>

      <section className="ct-center ct-reading ct-reader" aria-label={m.subject}>
        {empty || down ? (
          <p className="ct-quiet">{down ? "Couldn't load this thread." : 'Nothing to read.'}</p>
        ) : (
          <>
            <p className="ct-meta">
              {wsName(m.ws, d.state.data.workspaces)} workspace{m.needsReply ? ' · needs reply' : ''}
            </p>
            <h2 className="ct-note-title">{m.subject}</h2>
            <div className="ct-actions">
              <button type="button" className="ct-btn" aria-pressed={m.priority} onClick={() => d.togglePriority(m.id)}>
                <span className="ct-prio-mark" aria-hidden="true" /> {m.priority ? 'Priority' : 'Flag priority'}
              </button>
              {!d.live && <button type="button" className="ct-btn" aria-pressed={m.original} onClick={d.toggleOriginal}>
                {m.original ? 'HUD' : 'Original'}
              </button>}
              <button type="button" className="ct-btn" onClick={d.openInGmail}>
                Open in Gmail
              </button>
              {!d.live && m.original ? (
                <button type="button" className="ct-btn" aria-pressed={!!images[m.id]} onClick={() => setImages((z) => ({ ...z, [m.id]: true }))}>
                  {images[m.id] ? 'Images loaded' : 'Load images'}
                </button>
              ) : null}
            </div>
            {mx?.earlier ? (
              <article className="ct-msg">
                <p className="ct-meta">
                  <b>{mx.earlier.from}</b>, {mx.earlier.time}
                </p>
                <p>{mx.earlier.text}</p>
              </article>
            ) : null}
            <article className="ct-msg">
              <p className="ct-meta">
                <b>{m.from}</b>, {mx?.time ?? m.age}
              </p>
              {!d.live && m.original ? (
                <div className="ct-original" aria-label="The email as sent">
                  <dl>
                    <div>
                      <dt>From</dt>
                      <dd>{m.from}</dd>
                    </div>
                    <div>
                      <dt>To</dt>
                      <dd>{d.state.data.mailSent[m.id]?.to}</dd>
                    </div>
                    <div>
                      <dt>Date</dt>
                      <dd>{d.state.data.mailSent[m.id]?.date}</dd>
                    </div>
                    <div>
                      <dt>Subject</dt>
                      <dd>{m.subject}</dd>
                    </div>
                  </dl>
                  {m.body.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                  {images[m.id] ? <p className="ct-meta">[logo.png] [banner.png]</p> : <p className="ct-hint">Images are not loaded.</p>}
                </div>
              ) : (
                <div className="ct-mail-body">
                  {m.body.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              )}
              {mx?.link ? (
                <p>
                  <button type="button" className="ct-link" onClick={() => d.doAct('Opened', 'link in the browser')}>
                    {mx.link}
                  </button>
                </p>
              ) : null}
              {mx?.attach.length ? (
                <ul className="ct-attach" aria-label="Attachments">
                  {mx.attach.map((a) => (
                    <li key={a} className="ct-meta">
                      {a}
                    </li>
                  ))}
                </ul>
              ) : null}
            </article>
          </>
        )}
      </section>
    </div>
  )
}
