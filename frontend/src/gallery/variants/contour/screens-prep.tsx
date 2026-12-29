// Contour: Prep. Reviews due on the left (with a review form), this week's hours and pattern coverage in the
// middle, adding a problem, the Obsidian sync and the LeetCode log on the right; a problem's note reads in place.

import { useRef, useState } from 'react'
import { problemSlug, problemTitle } from '../../demo'
import { useKeyFocus } from './hooks'
import { Choice, Gauge, Label } from './parts'
import { INTERVAL_DAYS, stepInterval, strata } from './profile'
import { Strata } from './profiles'
import type { ScreenProps } from './screens'
import { emit } from '../../../ui'

const LEVEL: Record<string, string> = { 'Merge Intervals': 'Medium', 'Coin Change': 'Medium', 'Course Schedule': 'Medium', 'LRU Cache': 'Medium', 'Top K Frequent': 'Medium' }
const NOTE_TEXT: Record<string, string[]> = {
  'Merge Intervals': ['Sort by start, then sweep: extend the last interval or push a new one.', 'Watch the case where one interval swallows the next.'],
  'Coin Change': ['Bottom-up over amounts; dp[a] = min(dp[a - c] + 1).', 'Start from infinity, not zero.'],
}
const LAST: Record<string, string> = { Arrays: 'Fri', 'Two pointers': 'Wed', 'Sliding window': 'Tue', Stack: 'Sat', 'Binary search': '2 weeks ago', 'Linked list': 'Mon', Trees: 'Sun', Tries: '3 weeks ago', Heap: '3 weeks ago', Backtracking: 'last week', Graphs: 'Sat', 'DP 1D': 'Sun', 'DP 2D': '3 weeks ago', Intervals: 'Sun', Greedy: 'last week', Bit: '2 weeks ago' }
const PATTERN_CHOICES = ['Arrays', 'Intervals', 'DP 1D', 'Graphs', 'Linked list', 'Trees']

type Verdict = 'Accepted' | 'Not accepted' | 'Hint'

export function PrepScreen({ d, o }: ScreenProps) {
  const v = d.view
  const p = v.prep
  const [reviewing, setReviewing] = useState<string | null>(null)
  const [verdict, setVerdict] = useState<Verdict>('Accepted')
  const [conf, setConf] = useState(3)
  const [aVerdict, setAVerdict] = useState<Verdict>('Accepted')
  const [aConf, setAConf] = useState(3)
  const [note, setNote] = useState<string | null>(null)
  const [done, setDone] = useState<Record<string, boolean>>({})
  const [confirm, setConfirm] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const input = useRef<HTMLInputElement | null>(null)
  useKeyFocus('a', input, !o.embed)
  const due = v.reviews.filter((r) => !r.reviewed).length
  const url = d.state.prepUrl
  const slug = problemSlug(url)
  const title = slug ? problemTitle(url) : null
  const sync = d.state.prepSynced
  const PREP_SYNC = d.state.data.prepSync
  const rows = strata(d.state.data.patterns)

  const save = (problem: string) => {
    if (verdict === 'Hint') {
      d.doAct('Reviewed', `${problem}, with a hint, confidence ${conf}`)
      d.review(problem)
    } else d.reviewResult(problem, verdict === 'Accepted' ? 'Accepted' : 'Wrong answer', conf)
    setReviewing(null)
  }
  const patternOf = (problem: string) => v.reviews.find((r) => r.problem === problem)?.pattern ?? 'Not set'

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
                <span className="ct-review-name">
                  {r.problem} {!d.live && <span className="ct-meta">{LEVEL[r.problem] ?? 'Medium'}</span>}
                </span>
                <span className="ct-meta">
                  {r.pattern}, <span className={r.due.includes('late') ? 'ct-late' : undefined}>{r.due === 'Today' ? 'due today' : r.due.includes('late') ? r.due : `due ${r.due}`}</span>
                </span>
                <span className="ct-ladder" aria-label={`Step ${r.step}, a ${stepInterval(r.step)} day interval`}>
                  {INTERVAL_DAYS.map((n, i) => (
                    <span key={n} data-on={i === Math.min(r.step, INTERVAL_DAYS.length) - 1 || undefined} aria-hidden="true">
                      {n}
                    </span>
                  ))}
                  <span className="ct-meta" aria-hidden="true">days</span>
                </span>
                <span className="ct-actions">
                  {!d.live && <button type="button" className="ct-btn is-small" onClick={() => d.doAct('Opened', `${r.problem} on LeetCode`)}>Open ↗</button>}
                  <button type="button" className="ct-btn is-small" disabled={r.reviewed} aria-expanded={reviewing === r.problem} onClick={() => setReviewing(reviewing === r.problem ? null : r.problem)}>
                    {r.reviewed ? 'Reviewed' : 'Review'}
                  </button>
                  {!d.live && <button type="button" className="ct-btn is-small" onClick={() => setNote(r.problem)}>[NOTE]</button>}
                  {!d.live && <button type="button" className="ct-btn is-small" disabled={r.reviewed} onClick={() => d.review(r.problem)}>Mark done</button>}
                </span>
                {reviewing === r.problem ? (
                  <form className="ct-revform" onSubmit={(e) => { e.preventDefault(); save(r.problem) }}>
                    <Choice<Verdict> label="Result" value={verdict} options={[['Accepted', 'Accepted'], ['Not accepted', 'Not accepted'], ...(d.live ? [] : [['Hint', 'Hint'] as [Verdict, string]])]} onChange={setVerdict} />
                    <Choice<string> label="Confidence" value={String(conf)} options={[['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']]} onChange={(n) => setConf(Number(n))} />
                    <button type="submit" className="ct-btn is-small is-primary">Save</button>
                  </form>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        <p className="ct-hint">Reviews come back after 1, 3, 7, 14 and 30 days, then every 60.</p>
      </aside>

      <section className="ct-center ct-prep-center" aria-label="Practice this week">
        {note ? (
          <div className="ct-noteview" role="region" aria-label={`Note: ${note}`}>
            <Label as="h3" aside={<button type="button" className="ct-btn is-small" onClick={() => setNote(null)}>[CLOSE]</button>}>
              {note}
            </Label>
            {(NOTE_TEXT[note] ?? ['No note for this problem yet.']).map((t, i) => (
              <p key={i}>{t}</p>
            ))}
          </div>
        ) : null}
        <div className="ct-hours">
          <p className="ct-display ct-hours-big">
            <span className="ct-stat">{p.hours}</span> h
          </p>
          <p className="ct-serif">
            of {p.target} to {p.targetHigh} h this week
          </p>
        </div>
        <Gauge value={p.hours} max={p.targetHigh} cells={30} band={[p.target, p.targetHigh]} label={`${p.hours} of ${p.target} to ${p.targetHigh} hours this week`} ticks={[0, 3, 6, 9, 12, 15].map((h) => ({ at: h, text: h === 15 ? '15 h' : String(h) }))} />
        <div className="ct-timer">
          <button type="button" className={p.running ? 'ct-btn is-stop' : 'ct-btn is-go'} aria-pressed={p.running} onClick={d.togglePrepTimer}>
            <span className="ct-focus-mark" aria-hidden="true" />
            {p.running ? 'STOP' : 'START'}
          </button>
          <span className="ct-num ct-timer-clock" role="timer" aria-label="Practice timer">
            {p.run}
          </span>
          <span className="ct-meta" role="status">
            {p.running ? 'Counting up' : p.loggedMin ? `${p.loggedMin} min logged here` : 'Counts up; Stop logs the minutes.'}
          </span>
          {!d.live && <span className="ct-meta">Next mock {p.nextMock}</span>}
        </div>
        <Label as="h3" aside="weakest first">
          Pattern coverage
        </Label>
        <Strata rows={rows} />
        <table className="ct-table">
          <caption className="ct-sr">Pattern coverage details</caption>
          <thead>
            <tr>
              <th scope="col">Pattern</th>
              <th scope="col">Solved</th>
              {!d.live && <th scope="col">Confidence</th>}
              {!d.live && <th scope="col">Last practiced</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <th scope="row">{r.name}</th>
                <td className="ct-num">
                  {r.solved} of {r.total}
                </td>
                {!d.live && <td className="ct-num">{(1 + 3 * r.share).toFixed(1)} of 4</td>}
                {!d.live && <td>{LAST[r.name] ?? 'Never'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <aside className="ct-side ct-right" aria-label="Add, sync and log">
        <Label as="h2">Add a problem</Label>
        <form
          className="ct-add"
          onSubmit={(e) => {
            e.preventDefault()
            if (!url.trim()) return
            const t = title
            d.addProblem(url, aVerdict === 'Accepted' ? 'Accepted' : 'Wrong answer', aConf)
            if (!d.live && t && slug) d.doAct('Marked', `${t} ${aVerdict.toLowerCase()}, confidence ${aConf}`)
          }}
        >
          <label className="ct-add-row">
            <span className="ct-sr">LeetCode or NeetCode link, or a slug</span>
            <span className="ct-add-prompt" aria-hidden="true">+</span>
            <input ref={input} value={url} onChange={(e) => d.setPrepUrl(e.target.value)} placeholder="leetcode.com/problems/two-sum" autoComplete="off" spellCheck={false} />
            <kbd aria-hidden="true">A</kbd>
          </label>
          <Choice<Verdict> label="Verdict" value={aVerdict} options={[['Accepted', 'Accepted'], ['Not accepted', 'Not accepted'], ...(d.live ? [] : [['Hint', 'Hint'] as [Verdict, string]])]} onChange={setAVerdict} />
          <Choice<string> label="Confidence" value={String(aConf)} options={[['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']]} onChange={(n) => setAConf(Number(n))} />
          <p className="ct-preview" aria-live="polite">
            {title ? `${title}, ${aVerdict}, confidence ${aConf}` : url.trim() ? 'Not a LeetCode or NeetCode link' : ''}
          </p>
          <button type="submit" className="ct-btn is-small is-primary">
            Add
          </button>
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
        <p className="ct-hint">{sync ? `Synced: ${PREP_SYNC.wouldMarkDone.length} marked done.` : `A sync would mark ${PREP_SYNC.wouldMarkDone.length} done: ${PREP_SYNC.wouldMarkDone.join(', ')}.`}</p>
        <div className="ct-actions">
          <button type="button" className="ct-btn is-small" onClick={() => emit({ type: 'page', page: 'sync' })}>
            Sync
          </button>
          <button
            type="button"
            className="ct-btn is-small"
            aria-pressed={d.state.writeBack}
            onClick={() => (d.state.writeBack ? d.setWriteBack(false) : setConfirm(true))}
          >
            Write done to Obsidian: {d.state.writeBack ? 'ON' : 'OFF'}
          </button>
        </div>
        {confirm ? (
          <div className="ct-actions" role="alertdialog" aria-label="Turn on writing to Obsidian">
            <span className="ct-meta">Waypoint will write status: done into your notes.</span>
            <button type="button" className="ct-btn is-small is-primary" onClick={() => { d.setWriteBack(true); setConfirm(false) }}>
              Turn on
            </button>
            <button type="button" className="ct-btn is-small" onClick={() => setConfirm(false)}>
              Cancel
            </button>
          </div>
        ) : null}

        <Label as="h2" aside={v.attempts.length}>
          LeetCode log
        </Label>
        <ul className="ct-rows ct-logrows">
          {v.attempts.map((a, i) => {
            const key = `${a.problem}-${i}`
            const pat = patternOf(a.problem)
            return (
              <li key={key} className="ct-row ct-row-stack" data-bad={a.result !== 'Accepted' || undefined}>
                <span className="ct-row-main">
                  <span className="ct-row-time">{a.day}</span> {a.problem} {!d.live && <span className="ct-meta">{LEVEL[a.problem] ?? 'Medium'}</span>}
                </span>
                <span className="ct-row-meta">
                  {a.result === 'Accepted' ? 'Accepted' : 'Wrong answer'}, {a.tries} {a.tries === 1 ? 'try' : 'tries'}, confidence {Math.min(4, a.tries)} of 4
                </span>
                <span className="ct-actions">
                  {editing === key ? (
                    <span className="ct-choice" role="group" aria-label={`Patterns for ${a.problem}`}>
                      {PATTERN_CHOICES.map((c) => (
                        <button key={c} type="button" aria-pressed={pat === c} onClick={() => { d.editPatterns(a.problem, c); setEditing(null) }}>
                          {c}
                        </button>
                      ))}
                    </span>
                  ) : (
                    <button type="button" className="ct-link" onClick={() => setEditing(key)} aria-label={`Change patterns for ${a.problem}`}>
                      {pat}
                    </button>
                  )}
                  {!d.live && <button type="button" className="ct-btn is-small" onClick={() => setNote(a.problem)}>[NOTE]</button>}
                  {!d.live && <button type="button" className="ct-btn is-small" aria-pressed={!!done[key]} onClick={() => { setDone((z) => ({ ...z, [key]: !z[key] })); d.doAct(done[key] ? 'Reopened' : 'Marked done', a.problem) }}>
                    {done[key] ? 'Done' : 'Mark done'}
                  </button>}
                </span>
              </li>
            )
          })}
        </ul>
      </aside>
    </div>
  )
}
