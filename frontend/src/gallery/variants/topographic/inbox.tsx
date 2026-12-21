// Topographic: the Inbox is a quiet lowland by the lake. Its foreground is a section across the water, and the
// ground holds the two tabs (All, Needs reply / Priority), the threads with their priority flags, and the
// reader: cleaned or as sent, Load images on request, priority, attachments, and Open in Gmail.

import { useEffect, useState } from 'react'
import type { Demo } from '../../useDemo'
import { LandSil, Place, PlateHead } from './place'
import { ICON } from './icons'
import { Icon } from './parts'
import { BAND } from './frames'
import type { Look } from './spatial'

function Flag({ on, onClick, subject }: { on: boolean; onClick: () => void; subject: string }) {
  return (
    <button
      type="button"
      className={`tp-flag-btn${on ? ' is-on' : ''}`}
      aria-pressed={on}
      onClick={onClick}
      aria-label={`Priority: ${subject}`}
      title={on ? 'Priority (a Waypoint flag, not a Gmail label). Click to clear' : 'Mark as priority (a Waypoint flag, not a Gmail label)'}
    >
      <Icon d={ICON.flag} />
    </button>
  )
}

export function InboxScreen({ d, compact, look }: { d: Demo; compact: boolean; look: Look }) {
  const m = d.view.mail
  const f = d.state.mailFilter
  const counts = d.view.mailCounts
  const [images, setImages] = useState(false)
  const [state, setState] = useState<'mail' | 'empty' | 'error'>('mail')
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!m.id || document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement) return
      if (e.key.toLowerCase() === 'p') d.togglePriority(m.id)
      if (e.key.toLowerCase() === 'o') d.openInGmail()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [d, m.id])
  const tools = (
    <div className="tp-inbox-tools">
      <div className="tp-seg" role="group" aria-label="Threads">
        <button type="button" aria-pressed={f === 'all'} onClick={() => d.setMailFilter('all')}>
          All <span className="tp-count">{counts.all}</span>
        </button>
        <button type="button" aria-pressed={f === 'priority'} onClick={() => d.setMailFilter('priority')}>
          Needs reply / Priority <span className="tp-count">{counts.priority}</span>
        </button>
      </div>
      <button type="button" className="tp-btn tp-btn-quiet" onClick={d.syncMail}>
        <Icon d={ICON.sync} />
        Sync now
      </button>
    </div>
  )
  return (
    <Place
      id="inbox"
      compact={compact}
      look={look}
      band={BAND.inbox}
      silH={compact ? 60 : 78}
      plate={
        <PlateHead title="Inbox" sub={`${d.state.data.stats.repliesWaiting} threads need attention. Primary only. Read-only mail.`}>
          {tools}
        </PlateHead>
      }
      sil={(w, topo) => <LandSil id="tp-inb" p={look.palette} a={[13.5, 6.9]} b={[35.5, 7.4]} w={w} h={compact ? 60 : 78} topo={topo} maxPx={18} />}
    >
      <div className="tp-cols tp-inbox-cols">
        <section className="tp-sec tp-threads" aria-labelledby="tp-threads-h">
          <h2 id="tp-threads-h" className="tp-sr">
            Threads
          </h2>
          <ul className="tp-thread-list">
            {state === 'mail' && d.view.mails.map((x, i) => (
              <li key={x.id} className={x.id === m.id ? 'is-open' : undefined}>
                <button type="button" className="tp-thread" aria-current={x.id === m.id} onClick={() => d.selectMail(x.id)}>
                  <span className="tp-thread-from">
                    {!d.live && <span className={`tp-unread${i < 2 ? ' is-on' : ''}`} aria-label={i < 2 ? 'Unread' : 'Read'} />}
                    {x.from}
                    {x.needsReply && <span className="tp-reply-word">Needs reply</span>}
                  </span>
                  <span className="tp-thread-sub">{x.subject} {!d.live && <span className="tp-ink2">({i % 3 + 1})</span>}</span>
                  <span className="tp-mono tp-thread-age">{x.age}</span>
                </button>
                <Flag on={x.priority} onClick={() => d.togglePriority(x.id)} subject={x.subject} />
              </li>
            ))}
          </ul>
          {(state === 'empty' || d.view.mails.length === 0) && <p className="tp-ink2">{f === 'priority' ? 'Nothing flagged.' : 'No mail.'}</p>}
          {state === 'error' && <p className="tp-warning">Couldn't load mail.</p>}
          {!d.live && <div className="tp-state-samples"><button type="button" onClick={() => setState('mail')}>Mail</button><button type="button" onClick={() => setState('empty')}>Empty</button><button type="button" onClick={() => setState('error')}>Error</button></div>}
        </section>
        {(!d.live || d.view.mails.length > 0) && <article className="tp-sec tp-reader" aria-label="Message">
          <header className="tp-reader-head">
            <div>
              <p className="tp-ink2">
                {m.from}, {m.age} ago{m.priority && ', priority'}
              </p>
              <h2 className="tp-reader-subject">{m.subject}</h2>
            </div>
            <div className="tp-reader-tools">
              <Flag on={m.priority} onClick={() => d.togglePriority(m.id)} subject={m.subject} />
              <button type="button" className="tp-btn tp-btn-quiet tp-btn-sm" aria-pressed={m.original} onClick={d.toggleOriginal}>
                {m.original ? 'HUD' : 'Original'}
              </button>
              <button type="button" className="tp-btn tp-btn-quiet tp-btn-sm" onClick={d.openInGmail}>
                <Icon d={ICON.out} />
                Open in Gmail
              </button>
            </div>
          </header>
          {m.original ? (
            <div className="tp-original" aria-label="The email as sent">
              <dl className="tp-orig-head tp-mono">
                <div>
                  <dt>From</dt>
                  <dd>{m.from}</dd>
                </div>
                <div>
                  <dt>To</dt>
                  <dd>{m.sent?.to}</dd>
                </div>
                <div>
                  <dt>Date</dt>
                  <dd>{m.sent?.date}</dd>
                </div>
                <div>
                  <dt>Subject</dt>
                  <dd>{m.subject}</dd>
                </div>
              </dl>
              {m.body.map((line) => (
                <p key={line}>{line}</p>
              ))}
              {!d.live && (!images ? <button type="button" className="tp-btn tp-btn-quiet tp-btn-sm" onClick={() => setImages(true)}>Load images</button> : <p className="tp-ink2">Images loaded for this message.</p>)}
            </div>
          ) : (
            <div className="tp-body">
              {m.body.map((line) => (
                <p key={line}>{line}</p>
              ))}
              {!d.live && <p><a href="https://example.com/details" target="_blank" rel="noreferrer">Open the linked details ↗</a></p>}
            </div>
          )}
          {!d.live && <div className="tp-attachments"><strong>Attachments</strong><button type="button" className="tp-link" onClick={() => d.doAct('Opened', 'schedule.pdf')}>schedule.pdf · 84 KB</button></div>}
        </article>}
      </div>
    </Place>
  )
}
