// Abstract, white on black: Inbox, Calendar, Prep and Models.

import { parseEvent } from '../../demo'
import { ACCOUNTS, ATTEMPTS, DAY_END, DAY_START, NOW, PATTERNS, PREP_HOURS, RUNS, TOKENS_14D, TOKENS_TODAY_K, WEEK_DAYS, WORKSPACES, hourLabel12 } from '../../sample'
import type { Demo } from '../../useDemo'

// ---- Inbox: the open thread in the center

export function InboxScreen({ d }: { d: Demo }) {
  const v = d.view
  const m = v.mail
  const filters: [Parameters<Demo['setMailFilter']>[0], string][] = [
    ['reply', 'Needs reply'],
    ['fyi', 'FYI'],
    ['all', 'All'],
  ]
  const wsIndex = WORKSPACES.findIndex((w) => w.id === m.ws)
  return (
    <div className="ad-screen">
      <section className="ad-side" aria-labelledby="ad-mail">
        <div>
          <h2 className="ad-label" id="ad-mail">
            Mail <b>{v.mails.length} shown</b>
          </h2>
          <div className="ad-filter" role="group" aria-label="Filter">
            {filters.map(([f, label]) => (
              <button key={f} type="button" aria-pressed={d.state.mailFilter === f} onClick={() => d.setMailFilter(f)}>
                {label}
              </button>
            ))}
          </div>
          <ul className="ad-rows">
            {v.mails.map((x) => (
              <li key={x.id}>
                <button type="button" className="ad-mailrow" aria-current={x.id === m.id ? 'true' : undefined} onClick={() => d.selectMail(x.id)}>
                  <span className="ad-mailrow-top">
                    <span>{x.from}</span>
                    <span>{x.age}</span>
                  </span>
                  <span className="ad-mailrow-subj">{x.subject}</span>
                  {x.needsReply ? <span className="ad-meta ad-urgent">Needs reply</span> : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="ad-center" aria-label="The open thread">
        <article className="ad-thread">
          <p className="ad-meta">
            {m.from}, {m.age} ago
          </p>
          <h2 className="ad-thread-subj">{m.subject}</h2>
          <div className="ad-thread-body">
            {m.body.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
          <div className="ad-reply ad-field">
            <label className="ad-meta" htmlFor="ad-reply">
              Your reply
            </label>
            <textarea
              id="ad-reply"
              className="ad-textarea"
              rows={4}
              value={m.draft}
              placeholder="Write a reply"
              onChange={(e) => d.setDraft(m.id, e.target.value)}
            />
            <div className="ad-reply-foot">
              <button type="button" className="ad-btn is-primary" onClick={d.saveDraft}>
                Save draft
              </button>
              <span className="ad-meta" role="status">
                {m.saved ? 'Saved to Gmail as a draft. Not sent.' : 'Waypoint never sends mail. The draft waits in Gmail.'}
              </span>
            </div>
          </div>
        </article>
      </section>

      <section className="ad-side" aria-label="About this thread">
        <div>
          <h2 className="ad-label">This thread</h2>
          <ul className="ad-rows">
            <li className="ad-kv">
              <span>Status</span>
              <span>{m.needsReply ? 'Needs reply' : 'FYI'}</span>
            </li>
            <li className="ad-kv">
              <span>Received</span>
              <span>{m.age} ago</span>
            </li>
            <li className="ad-kv">
              <span>Workspace</span>
              <span>
                <button type="button" className="ad-link" onClick={() => d.openWorkspace(wsIndex)}>
                  {WORKSPACES[wsIndex].name}
                </button>
              </span>
            </li>
            <li className="ad-kv">
              <span>Draft</span>
              <span>{m.saved ? 'Saved' : m.draft.trim() ? 'Not saved' : 'Empty'}</span>
            </li>
          </ul>
        </div>
      </section>
    </div>
  )
}

// ---- Calendar: this week in the center

const DAY_COUNT = DAY_END - DAY_START

function dayHeads(offset: number): string[] {
  if (offset === 0) return WEEK_DAYS
  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(2026, 11, 14 + 7 * offset + i)
    return `${dt.toLocaleString('en-US', { weekday: 'short' })} ${dt.getDate()}`
  })
}

export function CalendarScreen({ d }: { d: Demo }) {
  const wk = d.view.week
  const off = d.state.weekOffset
  const heads = dayHeads(off)
  const preview = parseEvent(d.state.eventText)
  const added = new Set(d.state.addedEvents)
  const deadlines = wk.events.filter((e) => e.kind === 'deadline').sort((a, b) => a.day - b.day)
  return (
    <div className="ad-screen is-wide">
      <section className="ad-center" aria-label="The week">
        <div className="ad-cal-head">
          <div className="ad-cal-title">
            <h2 className="ad-display ad-cal-week">
              {wk.label}
            </h2>
            <p className="ad-serif" style={{ fontSize: 20 }}>
              {wk.range}
            </p>
          </div>
          <div className="ad-cal-weeknav" role="group" aria-label="Change week">
            <button type="button" className="ad-btn" onClick={d.prevWeek}>
              Previous
            </button>
            <button type="button" className="ad-btn" onClick={() => d.thisWeek(off)} disabled={off === 0} aria-pressed={off === 0}>
              This week
            </button>
            <button type="button" className="ad-btn" onClick={d.nextWeek}>
              Next
            </button>
          </div>
        </div>

        <div className="ad-week" style={{ position: 'relative' }}>
          <div className="ad-week-gutter" aria-hidden="true">
            {Array.from({ length: DAY_COUNT }, (_, i) => (
              <span key={i}>{hourLabel12(DAY_START + i, true)}</span>
            ))}
          </div>
          {heads.map((h, day) => (
            <div key={h}>
              <div className={`ad-day-head${off === 0 && day === 0 ? ' is-today' : ''}`} aria-current={off === 0 && day === 0 ? 'date' : undefined}>
                {h}
              </div>
              <div className="ad-day-col">
                {wk.events
                  .filter((e) => e.day === day)
                  .map((e) => (
                    <div
                      key={`${e.title}${e.start}`}
                      className={`ad-ev${e.kind === 'deadline' ? ' is-deadline' : ''}${added.has(e) ? ' is-added' : ''}${e.end - e.start < 1 ? ' is-short' : ''}`}
                      style={{
                        top: `calc(${e.start - DAY_START} * var(--hh) + 1px)`,
                        height: `calc(${Math.max(0.55, e.end - e.start)} * var(--hh) - 2px)`,
                      }}
                    >
                      {e.end - e.start < 1 ? (
                        <>
                          {e.title}
                          <span className="ad-ev-time">{hourLabel12(e.start)}</span>
                        </>
                      ) : (
                        <>
                          <div>
                            {e.kind === 'deadline' ? 'Due: ' : ''}
                            {e.title}
                          </div>
                          <div className="ad-ev-time">{hourLabel12(e.start)}</div>
                        </>
                      )}
                    </div>
                  ))}
                {off === 0 && day === 0 ? (
                  <span className="ad-cal-now" style={{ top: `calc(${NOW.hour - DAY_START} * var(--hh))` }} aria-label={`Now, ${NOW.time}`} role="img" />
                ) : null}
              </div>
            </div>
          ))}
          {!wk.sample ? (
            <div className="ad-cal-empty">
              <p>Nothing here: the sample covers week 50 only.</p>
            </div>
          ) : null}
        </div>

        <div className="ad-weeklist">
          {!wk.sample ? <p className="ad-t2">Nothing here: the sample covers week 50 only.</p> : null}
          {heads.map((h, day) => {
            const evs = wk.events.filter((e) => e.day === day).sort((a, b) => a.start - b.start)
            if (evs.length === 0) return null
            return (
              <div key={h}>
                <h3 className="ad-label">{h}</h3>
                <ul className="ad-rows">
                  {evs.map((e) => (
                    <li key={`${e.title}${e.start}`} className="ad-kv">
                      <span>
                        {e.kind === 'deadline' ? 'Due: ' : ''}
                        {e.title}
                      </span>
                      <span>{hourLabel12(e.start)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </section>

      <section className="ad-side" aria-label="Add an event">
        <form
          className="ad-field"
          onSubmit={(e) => {
            e.preventDefault()
            d.addEvent()
          }}
        >
          <label className="ad-label" htmlFor="ad-event" style={{ marginBottom: 0 }}>
            Add an event
          </label>
          <input
            id="ad-event"
            className="ad-input"
            style={{ fontSize: 'var(--f-read)' }}
            value={d.state.eventText}
            onChange={(e) => d.setEventText(e.target.value)}
            placeholder="Lunch with lab Friday 12:30"
            autoComplete="off"
          />
          <span className="ad-meta">Type it the way you would say it: a title, a day and a time.</span>
          <ul className="ad-rows" style={{ marginTop: 8 }} aria-live="polite">
            <li className="ad-kv">
              <span className="ad-t3">Title</span>
              <span>{preview ? preview.title : 'Waiting for a day and a time'}</span>
            </li>
            <li className="ad-kv">
              <span className="ad-t3">When</span>
              <span>{preview ? `${WEEK_DAYS[preview.day]}, ${hourLabel12(preview.start)} to ${hourLabel12(preview.end)}` : 'None yet'}</span>
            </li>
          </ul>
          <div style={{ marginTop: 10 }}>
            <button type="submit" className="ad-btn is-primary">
              Add to calendar
            </button>
          </div>
        </form>

        <div>
          <h2 className="ad-label">Deadlines</h2>
          {deadlines.length ? (
            <ul className="ad-rows">
              {deadlines.map((e) => (
                <li key={e.title} className="ad-kv">
                  <span>{e.title}</span>
                  <span>
                    {heads[e.day]}, {hourLabel12(e.start)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ad-t3">None this week.</p>
          )}
        </div>
        <div className="ad-key ad-meta" aria-hidden="true">
          <span>
            <i className="is-event" style={{ width: 2, height: 14 }} />
            Event
          </span>
          <span>
            <i style={{ border: '1px dashed var(--t2)', width: 14, height: 12 }} />
            Deadline
          </span>
        </div>
      </section>
    </div>
  )
}

// ---- Prep: hours this week and the review queue in the center

const COVERAGE = [...PATTERNS].sort((a, b) => a.solved / a.total - b.solved / b.total)

export function PrepScreen({ d }: { d: Demo }) {
  const reviews = d.view.reviews
  const share = PREP_HOURS.done / PREP_HOURS.target
  return (
    <div className="ad-screen">
      <section className="ad-side" aria-labelledby="ad-cov">
        <div>
          <h2 className="ad-label" id="ad-cov">
            Pattern coverage <b>weakest first</b>
          </h2>
          <ul>
            {COVERAGE.map((p) => (
              <li key={p.name} className="ad-cov">
                <span>{p.name}</span>
                <span className="ad-cov-bar" aria-hidden="true">
                  <span style={{ width: `${(p.solved / p.total) * 100}%` }} />
                </span>
                <span className="ad-num ad-t2" style={{ textAlign: 'right', fontSize: 'var(--f-meta)' }}>
                  {p.solved}/{p.total}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="ad-center" aria-label="This week and the review queue">
        <div className="ad-focal">
        <p className="ad-meta">Hours this week</p>
        <p style={{ display: 'flex', alignItems: 'baseline', gap: 18, flexWrap: 'wrap', marginTop: 6 }}>
          <span className="ad-display ad-big">{PREP_HOURS.done} h</span>
          <span className="ad-serif" style={{ fontSize: 20 }}>
            of {PREP_HOURS.target} this week
          </span>
        </p>
        <div className="ad-scale" role="img" aria-label={`${PREP_HOURS.done} of ${PREP_HOURS.target} hours`}>
          <span className="ad-scale-fill" style={{ width: `${share * 100}%` }} />
          {Array.from({ length: PREP_HOURS.target + 1 }, (_, i) => (
            <span key={i} className="ad-scale-tick" style={{ left: `${(i / PREP_HOURS.target) * 100}%` }} />
          ))}
        </div>
        <p className="ad-meta" style={{ marginTop: 12 }}>
          Next mock interview: {PREP_HOURS.nextMock}
        </p>

        <h2 className="ad-label" style={{ marginTop: 34 }}>
          Review queue <b>{reviews.filter((r) => !r.reviewed).length} due</b>
        </h2>
        <ul className="ad-rows">
          {reviews.map((r) => (
            <li key={r.problem} className="ad-review">
              <span>
                <span className="ad-review-name" style={{ display: 'block' }}>
                  {r.problem}
                </span>
                <span className="ad-meta">
                  {r.pattern}, review {r.step}
                </span>
              </span>
              <span className="ad-meta" style={{ color: r.due === 'Today' || r.due.includes('late') ? 'var(--t1)' : undefined }}>
                {r.due}
              </span>
              <button type="button" className="ad-btn" onClick={() => d.review(r.problem)} disabled={r.reviewed}>
                {r.reviewed ? 'Reviewed' : 'Review'}
              </button>
            </li>
          ))}
        </ul>
        </div>
      </section>

      <section className="ad-side" aria-labelledby="ad-attempts">
        <div>
          <h2 className="ad-label" id="ad-attempts">
            Recent attempts
          </h2>
          <ul className="ad-rows">
            {ATTEMPTS.map((a) => (
              <li key={`${a.day}${a.problem}`} style={{ padding: '8px 0' }}>
                <span style={{ display: 'block' }}>{a.problem}</span>
                <span className="ad-meta">
                  {a.day}, {a.result}, {a.tries} {a.tries === 1 ? 'try' : 'tries'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}

// ---- Models: today's tokens against the cap in the center

const MAX_DAY = Math.max(...TOKENS_14D)

export function ModelsScreen({ d }: { d: Demo }) {
  const cap = d.state.capK
  return (
    <div className="ad-screen">
      <section className="ad-side" aria-labelledby="ad-accounts">
        <div>
          <h2 className="ad-label" id="ad-accounts">
            Accounts
          </h2>
          <ul className="ad-rows">
            {ACCOUNTS.map((a) => (
              <li key={a.name} style={{ padding: '10px 0', display: 'flex', flexDirection: 'column', gap: 3 }}>
                <span>{a.name}</span>
                <span className="ad-meta">{a.via}</span>
                <span className={`ad-acct-state ${a.connected ? 'is-on' : 'is-off'}`}>
                  <i aria-hidden="true" />
                  {a.connected ? 'Connected' : 'Not connected'}, {a.note}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="ad-center" aria-label="Tokens and models">
        <div className="ad-focal">
        <p className="ad-meta">Tokens today</p>
        <p style={{ display: 'flex', alignItems: 'baseline', gap: 18, flexWrap: 'wrap', marginTop: 6 }}>
          <span className="ad-display ad-big">{TOKENS_TODAY_K}K</span>
          <span className="ad-serif" style={{ fontSize: 20 }}>
            of a {cap}K daily cap
          </span>
        </p>
        <div className="ad-scale" role="img" aria-label={`${TOKENS_TODAY_K}K of ${cap}K tokens`}>
          <span className="ad-scale-fill" style={{ width: `${Math.min(1, TOKENS_TODAY_K / cap) * 100}%`, minWidth: 2 }} />
          {Array.from({ length: 11 }, (_, i) => (
            <span key={i} className="ad-scale-tick" style={{ left: `${i * 10}%` }} />
          ))}
        </div>
        <div className="ad-cap" role="group" aria-label="Daily token cap">
          <button type="button" className="ad-btn" onClick={d.capDown} aria-label="Lower the cap by 10K">
            -10K
          </button>
          <span className="ad-num" style={{ minWidth: 120, textAlign: 'center' }}>
            Cap {cap}K
          </span>
          <button type="button" className="ad-btn" onClick={d.capUp} aria-label="Raise the cap by 10K">
            +10K
          </button>
        </div>

        <div className="ad-bars" role="img" aria-label={`Tokens per day, 1 to 14 December, highest ${MAX_DAY}K, today ${TOKENS_TODAY_K}K`}>
          {TOKENS_14D.map((k, i) => (
            <span key={i} className={i === TOKENS_14D.length - 1 ? 'is-today' : undefined} style={{ height: `${(k / MAX_DAY) * 100}%` }} />
          ))}
        </div>
        <p className="ad-meta" style={{ marginTop: 6 }}>
          Last 14 days, 1 to 14 December. The bright bar is today.
        </p>

        <h2 className="ad-label" style={{ marginTop: 28 }}>
          Model per job <b>click to change</b>
        </h2>
        <ul className="ad-rows">
          {d.view.jobs.map((j) => (
            <li key={j.job} className="ad-job">
              <span>{j.job}</span>
              <button type="button" className="ad-btn" onClick={() => d.cycleModel(j.job)} aria-label={`${j.job}: ${j.model}. Change model`}>
                <span>{j.model}</span>
                <span className="ad-t3">then {j.fallback}</span>
              </button>
            </li>
          ))}
        </ul>
        </div>
      </section>

      <section className="ad-side" aria-labelledby="ad-runs">
        <div>
          <h2 className="ad-label" id="ad-runs">
            Run log
          </h2>
          <ul className="ad-rows">
            {RUNS.map((r) => (
              <li key={r.time} style={{ padding: '8px 0' }}>
                <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span>{r.job}</span>
                  <span className="ad-num ad-t2" style={{ fontSize: 'var(--f-meta)' }}>
                    {r.tokens}
                  </span>
                </span>
                <span className="ad-meta">
                  {r.time}, {r.via}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
