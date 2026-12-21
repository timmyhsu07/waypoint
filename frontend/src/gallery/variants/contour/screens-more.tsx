// Contour: Inbox (plain, for reading), Calendar (the week as seven stacked profiles), Prep (hours on a
// segmented scale, coverage as strata) and Models (accounts, the token cap, each job's order, the run log).

import { useRef, useState } from 'react'
import { wsName } from '../../demo'
import { ACCOUNTS, COOLDOWNS, NOW, PATTERNS, PREP_SYNC, RUNS, TOKENS_14D, TOKENS_TODAY_K, WEEK_DAYS, hourLabel12, type SampleEvent } from '../../sample'
import { useKeyFocus } from './hooks'
import { Gauge, Label } from './parts'
import { nextEvent, stepInterval, strata, INTERVAL_DAYS } from './profile'
import { Strata, TokenProfile, WeekRidges } from './profiles'
import type { ScreenProps } from './screens'

// ---- Inbox

export function InboxScreen({ d }: ScreenProps) {
  const v = d.view
  const m = v.mail
  const filter = d.state.mailFilter === 'priority' ? 'priority' : 'all'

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
          <button type="button" className="ct-btn is-small" onClick={d.syncMail}>
            Sync now
          </button>
        </div>
        <p className="ct-hint">Gmail Primary, synced every 3 minutes.</p>
        <ul className="ct-threads">
          {v.mails.map((t) => (
            <li key={t.id} className="ct-thread" data-current={t.id === m.id || undefined}>
              <button type="button" className="ct-thread-main" aria-current={t.id === m.id ? 'true' : undefined} onClick={() => d.selectMail(t.id)}>
                <span className="ct-thread-top">
                  <span className="ct-thread-from">{t.from}</span>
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
          ))}
        </ul>
      </aside>

      <section className="ct-center ct-reading ct-reader" aria-label={m.subject}>
        <p className="ct-meta">
          From {m.from}, {m.age} ago <span aria-hidden="true">·</span> {wsName(m.ws)} workspace
          {m.needsReply ? ' · needs reply' : ''}
        </p>
        <h2 className="ct-note-title">{m.subject}</h2>
        <div className="ct-actions">
          <button type="button" className="ct-btn" aria-pressed={m.priority} onClick={() => d.togglePriority(m.id)}>
            <span className="ct-prio-mark" aria-hidden="true" /> {m.priority ? 'Priority' : 'Flag priority'}
          </button>
          <button type="button" className="ct-btn" aria-pressed={m.original} onClick={d.toggleOriginal}>
            Original
          </button>
          <button type="button" className="ct-btn" onClick={d.openInGmail}>
            Open in Gmail
          </button>
        </div>
        {m.original ? (
          <div className="ct-original" aria-label="The email as sent">
            <dl>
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
            {m.body.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            <p className="ct-hint">As sent, sandboxed. Images load only after Load images.</p>
          </div>
        ) : (
          <div className="ct-mail-body">
            {m.body.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        )}
        <form
          className="ct-reply"
          onSubmit={(e) => {
            e.preventDefault()
            d.saveDraft()
          }}
        >
          <label className="ct-field">
            <span className="ct-meta">Reply</span>
            <textarea value={m.draft} onChange={(e) => d.setDraft(m.id, e.target.value)} rows={4} placeholder="Write a reply" />
          </label>
          <div className="ct-actions">
            <button type="submit" className="ct-btn is-primary">
              Save draft
            </button>
            <span className="ct-hint" role="status">
              {m.saved ? 'Saved to Gmail as a draft. Not sent.' : 'Saves a draft in Gmail. Waypoint never sends mail.'}
            </span>
          </div>
        </form>
      </section>
    </div>
  )
}

// ---- Calendar

const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function CalendarScreen({ d, o }: ScreenProps) {
  const wk = d.view.week
  const fallback = wk.sample ? nextEvent(wk.events.filter((e) => e.day === 0), NOW.hour) : null
  const [picked, setPicked] = useState<SampleEvent | null>(null)
  const sel = picked && wk.events.includes(picked) ? picked : fallback
  const deadlines = wk.events.filter((e) => e.kind === 'deadline').sort((a, b) => a.day - b.day || a.start - b.start)

  return (
    <div className="ct-cols ct-cols-2r ct-cal">
      <section className="ct-center" aria-label={`${wk.label}, ${wk.range}`}>
        <div className="ct-cal-head">
          <div>
            <h2 className="ct-display ct-cal-title">{wk.label}</h2>
            <p className="ct-serif">{wk.range}</p>
          </div>
          <div className="ct-actions">
            <button type="button" className="ct-btn" onClick={d.prevWeek}>
              Previous
            </button>
            <button type="button" className="ct-btn" aria-pressed={d.state.weekOffset === 0} onClick={() => d.thisWeek(d.state.weekOffset)}>
              This week
            </button>
            <button type="button" className="ct-btn" onClick={d.nextWeek}>
              Next
            </button>
          </div>
        </div>
        <WeekRidges events={wk.events} sample={wk.sample} selected={sel} onSelect={setPicked} narrow={o.narrow} />
        <p className="ct-legend-line ct-meta">
          {wk.sample ? 'Events stand as ridges on each day; deadlines are peaks. Today is on top, with now as the line.' : 'Nothing in the sample for this week. This week goes back.'}
        </p>
      </section>

      <aside className="ct-side ct-right" aria-label="Add and details">
        <Label as="h2">Add an event</Label>
        <form
          className="ct-add"
          onSubmit={(e) => {
            e.preventDefault()
            d.addEvent()
          }}
        >
          <label className="ct-add-row">
            <span className="ct-sr">Event in plain words</span>
            <span className="ct-add-prompt" aria-hidden="true">
              +
            </span>
            <input value={d.state.eventText} onChange={(e) => d.setEventText(e.target.value)} placeholder="Lunch with lab Friday 12:30" autoComplete="off" />
          </label>
          <p className="ct-hint">A title, a day and a time. Enter adds it to the week.</p>
          <button type="submit" className="ct-btn">
            Add to calendar
          </button>
        </form>

        <Label as="h2">Selected</Label>
        {sel ? (
          <div className="ct-evcard">
            <p className="ct-evcard-title">{sel.title}</p>
            <p className="ct-num ct-t2">
              {DAY_SHORT[sel.day]} {WEEK_DAYS[sel.day].split(' ')[1]}, {hourLabel12(sel.start)} to {hourLabel12(sel.end)}
            </p>
            <p className="ct-meta">
              {wsName(sel.ws)}
              {sel.kind === 'deadline' ? ', deadline' : ''}
            </p>
          </div>
        ) : (
          <p className="ct-quiet">Pick an event on the week.</p>
        )}

        <Label as="h2">Deadlines</Label>
        {deadlines.length ? (
          <ul className="ct-rows ct-deadlines">
            {deadlines.map((e) => (
              <li key={e.title}>
                <button type="button" className="ct-row ct-row-btn" aria-pressed={sel === e} onClick={() => setPicked(e)}>
                  <span className="ct-dl-mark" aria-hidden="true" />
                  <span className="ct-row-main">{e.title}</span>
                  <span className="ct-row-meta ct-num">
                    {DAY_SHORT[e.day]}, {hourLabel12(e.start)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ct-quiet">No deadlines this week.</p>
        )}
      </aside>
    </div>
  )
}

// ---- Prep

export function PrepScreen({ d, o }: ScreenProps) {
  const v = d.view
  const p = v.prep
  const [text, setText] = useState('')
  const input = useRef<HTMLInputElement | null>(null)
  useKeyFocus('a', input, !o.embed)
  const due = v.reviews.filter((r) => !r.reviewed).length

  return (
    <div className="ct-cols ct-prep">
      <aside className="ct-side ct-left" aria-label="Reviews due">
        <Label as="h2" aside={`${due} due`}>
          Reviews
        </Label>
        <ul className="ct-reviews">
          {v.reviews.map((r) => (
            <li key={r.problem} className="ct-review" data-done={r.reviewed || undefined}>
              <div className="ct-review-body">
                <span className="ct-review-name">{r.problem}</span>
                <span className="ct-meta">
                  {r.pattern}, <span className={r.due.includes('late') ? 'ct-late' : undefined}>{r.due === 'Today' ? 'due today' : r.due.includes('late') ? r.due : `due ${r.due}`}</span>
                </span>
                <span className="ct-ladder" aria-label={`Step ${r.step}, a ${stepInterval(r.step)} day interval`}>
                  {INTERVAL_DAYS.map((n, i) => (
                    <span key={n} data-on={i === Math.min(r.step, INTERVAL_DAYS.length) - 1 || undefined} aria-hidden="true">
                      {n}
                    </span>
                  ))}
                  <span className="ct-meta" aria-hidden="true">
                    days
                  </span>
                </span>
              </div>
              <button type="button" className="ct-btn is-small" disabled={r.reviewed} onClick={() => d.review(r.problem)}>
                {r.reviewed ? 'Reviewed' : 'Review'}
              </button>
            </li>
          ))}
        </ul>
        <p className="ct-hint">Reviews come back after 1, 3, 7, 14 and 30 days, then every 60.</p>
      </aside>

      <section className="ct-center ct-prep-center" aria-label="Practice this week">
        <div className="ct-hours">
          <p className="ct-display ct-hours-big">
            <span className="ct-stat">{p.hours}</span> h
          </p>
          <p className="ct-serif">
            of {p.target} to {p.targetHigh} h this week
          </p>
        </div>
        <Gauge
          value={p.hours}
          max={p.targetHigh}
          cells={30}
          band={[p.target, p.targetHigh]}
          label={`${p.hours} of ${p.target} to ${p.targetHigh} hours this week`}
          ticks={[0, 3, 6, 9, 12, 15].map((h) => ({ at: h, text: h === 15 ? '15 h' : String(h) }))}
        />
        <div className="ct-timer">
          <button type="button" className={p.running ? 'ct-btn is-stop' : 'ct-btn is-go'} aria-pressed={p.running} onClick={d.togglePrepTimer}>
            <span className="ct-focus-mark" aria-hidden="true" />
            {p.running ? `Stop and log ${p.run}` : 'Start practice'}
          </button>
          <span className="ct-meta" role="status">
            {p.running ? `Counting up, ${p.run}` : p.loggedMin ? `${p.loggedMin} min logged here` : 'Counts up; Stop logs the minutes.'}
          </span>
          <span className="ct-meta">Next mock {p.nextMock}</span>
        </div>
        <Label as="h3" aside="weakest first">
          Pattern coverage
        </Label>
        <Strata rows={strata(PATTERNS)} />
      </section>

      <aside className="ct-side ct-right" aria-label="Add, sync and log">
        <Label as="h2">Add a problem</Label>
        <form
          className="ct-add"
          onSubmit={(e) => {
            e.preventDefault()
            if (!text.trim()) return
            d.addProblem(text)
            setText('')
          }}
        >
          <label className="ct-add-row">
            <span className="ct-sr">LeetCode or NeetCode link, or a slug</span>
            <span className="ct-add-prompt" aria-hidden="true">
              +
            </span>
            <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder="leetcode.com/problems/two-sum" autoComplete="off" spellCheck={false} />
            <kbd aria-hidden="true">A</kbd>
          </label>
          <p className="ct-hint">A LeetCode or NeetCode link, or a slug like two-sum.</p>
        </form>

        <Label as="h2">Obsidian</Label>
        <dl className="ct-kv">
          <div>
            <dt>Vault</dt>
            <dd className="ct-num">{PREP_SYNC.vault}</dd>
          </div>
          <div>
            <dt>Folder</dt>
            <dd>{PREP_SYNC.folder}</dd>
          </div>
        </dl>
        <p className="ct-hint">A sync would mark {PREP_SYNC.wouldMarkDone.length} done: {PREP_SYNC.wouldMarkDone.join(', ')}.</p>
        <button type="button" className="ct-btn" onClick={d.prepSync}>
          Sync
        </button>

        <Label as="h2" aside={v.attempts.length}>
          Log
        </Label>
        <ul className="ct-rows">
          {v.attempts.map((a, i) => (
            <li key={`${a.problem}-${i}`} className="ct-row" data-bad={a.result !== 'Accepted' || undefined}>
              <span className="ct-row-time">{a.day}</span>
              <span className="ct-row-main">
                {a.problem}
                <span className="ct-row-sub">
                  {a.result === 'Accepted' ? 'Accepted' : 'Wrong answer'}, {a.tries} {a.tries === 1 ? 'try' : 'tries'}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  )
}

// ---- Models

export function ModelsScreen({ d }: ScreenProps) {
  const v = d.view
  const capK = d.state.capK

  return (
    <div className="ct-cols ct-models">
      <aside className="ct-side ct-left" aria-label="Accounts">
        <Label as="h2" aside={`${ACCOUNTS.filter((a) => a.connected).length} of ${ACCOUNTS.length} connected`}>
          Accounts
        </Label>
        <ul className="ct-accounts">
          {ACCOUNTS.map((a) => (
            <li key={a.name} className="ct-account" data-off={!a.connected || undefined}>
              <div className="ct-account-body">
                <span className="ct-account-name">{a.name}</span>
                <span className="ct-meta">{a.via}</span>
                <span className="ct-account-state">
                  <span className="ct-okmark" aria-hidden="true" />
                  {a.connected ? 'Connected' : 'Not connected'}, {a.note.charAt(0).toLowerCase() + a.note.slice(1)}
                </span>
              </div>
              <button type="button" className="ct-btn is-small" onClick={() => d.testAccount(a.name)} aria-label={`Test ${a.name}`}>
                Test
              </button>
            </li>
          ))}
        </ul>
        <p className="ct-hint">Every model call goes through the router. The API key stays in the Keychain.</p>
      </aside>

      <section className="ct-center ct-models-center" aria-label="Tokens and jobs">
        <div className="ct-hours">
          <p className="ct-display ct-hours-big">
            <span className="ct-stat">{TOKENS_TODAY_K}K</span>
          </p>
          <p className="ct-serif">of a {capK}K daily cap, today</p>
        </div>
        <div className="ct-cap">
          <Gauge value={TOKENS_TODAY_K} max={capK} cells={25} label={`${TOKENS_TODAY_K}K of ${capK}K tokens today`} />
          <div className="ct-actions">
            <button type="button" className="ct-btn" onClick={d.capDown} aria-label="Lower the cap by 10K">
              −10K
            </button>
            <button type="button" className="ct-btn" onClick={d.capUp} aria-label="Raise the cap by 10K">
              +10K
            </button>
          </div>
        </div>
        <Label as="h3" aside="1 to 14 Dec">
          Tokens a day
        </Label>
        <TokenProfile values={TOKENS_14D} height={64} />

        <Label as="h3" aside="click the first to change it">
          Models per job, in the order tried
        </Label>
        <ul className="ct-jobs">
          {v.jobs.map((j) => {
            const rest = j.models.filter((m) => m !== j.model)
            return (
              <li key={j.job} className="ct-job">
                <span className="ct-job-name">{j.job}</span>
                <button type="button" className="ct-btn is-small ct-model" onClick={() => d.cycleModel(j.job)} aria-label={`${j.job}: ${j.model}. Change model`}>
                  {j.model}
                </button>
                <span className="ct-t2">{rest.length ? `then ${rest.join(', then ')}` : ''}</span>
                <span className="ct-meta">Fallback: {j.fallback}</span>
              </li>
            )
          })}
        </ul>
      </section>

      <aside className="ct-side ct-right" aria-label="Cooldowns and runs">
        <Label as="h2" aside={COOLDOWNS.length}>
          Cooldowns
        </Label>
        <ul className="ct-rows">
          {COOLDOWNS.map((c) => (
            <li key={c.via} className="ct-row ct-row-stack" data-bad>
              <span className="ct-row-main">
                {c.via} until {c.until}
              </span>
              <span className="ct-row-meta">{c.why}</span>
            </li>
          ))}
        </ul>
        <Label as="h2" aside={RUNS.length}>
          Run log
        </Label>
        <ul className="ct-rows">
          {RUNS.map((r) => (
            <li key={`${r.time}-${r.job}`} className="ct-row">
              <span className="ct-row-time ct-num">{r.time}</span>
              <span className="ct-row-main">{r.job}</span>
              <span className="ct-row-meta">
                {r.via}, {r.tokens}
              </span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  )
}
