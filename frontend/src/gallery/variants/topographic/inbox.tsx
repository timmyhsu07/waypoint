// Topographic: the Inbox is a quiet lowland by the lake. Its foreground is a section across the water, and the
// ground holds the two tabs (All, Needs reply / Priority), the threads with their priority flags, and the
// reader: cleaned or as sent, Open in Gmail, and a reply that is only ever saved as a draft.

import { STATS } from '../../sample'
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
        <PlateHead title="Inbox" sub={`${STATS.repliesWaiting} threads need a reply. Primary only. Drafts are saved to Gmail and never sent.`}>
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
            {d.view.mails.map((x) => (
              <li key={x.id} className={x.id === m.id ? 'is-open' : undefined}>
                <button type="button" className="tp-thread" aria-current={x.id === m.id} onClick={() => d.selectMail(x.id)}>
                  <span className="tp-thread-from">
                    {x.from}
                    {x.needsReply && <span className="tp-reply-word">Needs reply</span>}
                  </span>
                  <span className="tp-thread-sub">{x.subject}</span>
                  <span className="tp-mono tp-thread-age">{x.age}</span>
                </button>
                <Flag on={x.priority} onClick={() => d.togglePriority(x.id)} subject={x.subject} />
              </li>
            ))}
          </ul>
          {d.view.mails.length === 0 && <p className="tp-ink2">Nothing here.</p>}
        </section>
        <article className="tp-sec tp-reader" aria-label="Message">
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
                {m.original ? 'Cleaned' : 'Original'}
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
              <p className="tp-ink2 tp-orig-note">Images stay off until Load images.</p>
            </div>
          ) : (
            <div className="tp-body">
              {m.body.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          )}
          <form
            className="tp-reply"
            onSubmit={(e) => {
              e.preventDefault()
              d.saveDraft()
            }}
          >
            <label htmlFor="tp-reply">Reply</label>
            <textarea id="tp-reply" className="tp-input" rows={compact ? 4 : 3} value={m.draft} onChange={(e) => d.setDraft(m.id, e.target.value)} placeholder="Write a reply" />
            <div className="tp-reply-row">
              <button type="submit" className="tp-btn">
                Save draft
              </button>
              <span className="tp-ink2" role="status">
                {m.saved ? 'Saved to Gmail as a draft. Not sent.' : 'Saves to Gmail as a draft. Nothing is sent.'}
              </span>
            </div>
          </form>
        </article>
      </div>
    </Place>
  )
}
