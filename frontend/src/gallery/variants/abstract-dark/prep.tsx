// Abstract, white on black: Prep. This week's hours and the practice timer with the review queue in the center;
// pattern coverage and the Obsidian sync at the left; the add field and the LeetCode log at the right.

import { useEffect, useRef, useState } from 'react'
import { problemTitle } from '../../demo'
import type { Demo } from '../../useDemo'
import { NOTE_TEXT, PATTERN_META, levelOf } from './data'
import { Head, Seg, useKeys } from './parts'

type Verdict = 'Accepted' | 'Not accepted' | 'Hint'
const VERDICTS: [Verdict, string][] = [['Accepted', 'Accepted'], ['Not accepted', 'Not accepted'], ['Hint', 'Hint']]
const CONF: [number, string][] = [[1, '1'], [2, '2'], [3, '3'], [4, '4']]
const ratio = (p: { solved: number; total: number }) => (p.total > 0 ? p.solved / p.total : 0)

export function PrepScreen({ d }: { d: Demo }) {
  const v = d.view
  const reviews = v.reviews
  const prep = v.prep
  const PREP_SYNC = d.state.data.prepSync
  const COVERAGE = [...d.state.data.patterns].sort((a, b) => ratio(a) - ratio(b))
  const [reviewing, setReviewing] = useState<string | null>(null)
  const [verdict, setVerdict] = useState<Verdict>('Accepted')
  const [conf, setConf] = useState(3)
  const [noteFor, setNoteFor] = useState<string | null>(null)
  const [addVerdict, setAddVerdict] = useState<Verdict>('Accepted')
  const [addConf, setAddConf] = useState(3)
  const [confirmWrite, setConfirmWrite] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const field = useRef<HTMLInputElement | null>(null)
  useKeys({ a: () => field.current?.focus() })

  useEffect(() => {
    if (!noteFor) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNoteFor(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [noteFor])

  const saveReview = (problem: string) => {
    if (verdict === 'Accepted') d.reviewResult(problem, 'Accepted', conf)
    else if (verdict === 'Not accepted') d.reviewResult(problem, 'Wrong answer', conf)
    else {
      d.review(problem)
      d.doAct('Reviewed', `${problem} with a hint, confidence ${conf}`)
    }
    setReviewing(null)
  }
  const patternOf = (problem: string) => d.state.patternEdit[problem] ?? reviews.find((r) => r.problem === problem)?.pattern ?? 'Not set'
  const confOf = (problem: string) => d.state.reviewResult[problem]?.confidence ?? 3
  const title = problemTitle(d.state.prepUrl)
  const queueOpen = reviews.filter((r) => !r.reviewed).length

  return (
    <div className="ad-screen">
      <section className="ad-side" aria-label="Coverage and Obsidian">
        <div>
          <Head aside="weakest first">Pattern coverage</Head>
          <ul>
            {COVERAGE.map((p) => {
              const m = PATTERN_META(p.solved, p.total)
              return (
                <li key={p.name} className="ad-cov ad-cov-4">
                  <span>{p.name}</span>
                  <span className="ad-cov-bar" aria-hidden="true">
                    <span style={{ width: `${ratio(p) * 100}%` }} />
                  </span>
                  <span className="ad-num ad-t2" style={{ textAlign: 'right', fontSize: 'var(--f-meta)' }}>
                    {p.solved}/{p.total}
                  </span>
                  {!d.live && <><span className="ad-meta ad-cov-more">
                    conf {m.conf}, {m.last}
                  </span></>}
                </li>
              )
            })}
          </ul>
        </div>

        <div>
          <Head aside={d.state.writeBack ? 'Write on' : 'Write off'}>Obsidian</Head>
          <div className="ad-actions">
            <button type="button" className="ad-btn" onClick={d.prepSync}>
              [SYNC]
            </button>
            <button
              type="button"
              className="ad-btn"
              aria-pressed={d.state.writeBack}
              onClick={() => (d.state.writeBack ? d.setWriteBack(false) : setConfirmWrite(true))}
            >
              Write done to Obsidian {d.state.writeBack ? 'ON' : 'OFF'}
            </button>
          </div>
          <p className="ad-meta" style={{ marginTop: 8 }}>
            {d.state.prepSynced ? `Synced: ${PREP_SYNC.wouldMarkDone.length} marked done.` : `A sync would mark ${PREP_SYNC.wouldMarkDone.length} done, from ${PREP_SYNC.folder}.`}
          </p>
          {confirmWrite ? (
            <div className="ad-banner" role="alertdialog" aria-label="Turn on writing to Obsidian">
              <span>Waypoint will write status: done into your notes.</span>
              <button type="button" className="ad-btn is-primary" onClick={() => { d.setWriteBack(true); setConfirmWrite(false) }}>
                Turn on
              </button>
              <button type="button" className="ad-btn" onClick={() => setConfirmWrite(false)}>
                Cancel
              </button>
            </div>
          ) : null}
        </div>
      </section>

      <section className="ad-center" aria-label="This week and the review queue">
        <div className="ad-focal">
          <p className="ad-meta">Hours this week</p>
          <p style={{ display: 'flex', alignItems: 'baseline', gap: 18, flexWrap: 'wrap', marginTop: 6 }}>
            <span className="ad-display ad-big">{prep.hours} h</span>
            <span className="ad-serif" style={{ fontSize: 20 }}>
              of {prep.target} to {prep.targetHigh}
            </span>
          </p>
          <div className="ad-scale" role="img" aria-label={`${prep.hours} of ${prep.target} hours`}>
            <span className="ad-scale-fill" style={{ width: `${prep.share * 100}%` }} />
            {Array.from({ length: prep.target + 1 }, (_, i) => (
              <span key={i} className="ad-scale-tick" style={{ left: `${(i / prep.target) * 100}%` }} />
            ))}
          </div>
          <div className="ad-practice" style={{ marginTop: 12 }}>
            <span className="ad-num">{prep.running ? prep.run : '0:00'}</span>
            <button type="button" className={`ad-btn${prep.running ? '' : ' is-primary'}`} onClick={d.togglePrepTimer}>
              {prep.running ? 'STOP' : 'START'}
            </button>
            {!d.live && <><span className="ad-meta">Next mock interview: {prep.nextMock}</span></>}
          </div>

          <Head aside={`${queueOpen} due`}>Review queue</Head>
          <ul className="ad-rows">
            {reviews.map((r) => (
              <li key={r.problem} className="ad-review ad-review-4">
                <span>
                  <span className="ad-review-name" style={{ display: 'block' }}>
                    {r.problem}
                  </span>
                  <span className="ad-meta">
                    {!d.live && `${levelOf(r.problem)}, `}{r.pattern}, review {r.step}, {r.due}
                  </span>
                </span>
                <span className="ad-actions">
                  {!d.live && <><button type="button" className="ad-link" onClick={() => d.doAct('Opened', `${r.problem} on LeetCode`)}>
                    Open ↗
                  </button></>}
                  <button type="button" className="ad-btn ad-mini" onClick={() => { setReviewing(reviewing === r.problem ? null : r.problem); setVerdict('Accepted'); setConf(3) }} disabled={r.reviewed} aria-expanded={reviewing === r.problem}>
                    {r.reviewed ? 'Reviewed' : 'Review'}
                  </button>
                  {!d.live && <><button type="button" className="ad-link" onClick={() => setNoteFor(r.problem)}>
                    [NOTE]
                  </button></>}
                  <button type="button" className="ad-btn ad-mini" onClick={() => d.review(r.problem)} disabled={r.reviewed}>
                    Mark done
                  </button>
                </span>
                {reviewing === r.problem ? (
                  <div className="ad-reviewform" role="group" aria-label={`Review ${r.problem}`}>
                    <Seg label="Result" value={verdict} options={VERDICTS} onPick={setVerdict} />
                    <Seg label="Confidence" value={conf} options={CONF} onPick={setConf} />
                    <button type="button" className="ad-btn is-primary" onClick={() => saveReview(r.problem)}>
                      Save
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>

          {noteFor ? (
            <div className="ad-noteview" role="dialog" aria-label={`Note: ${noteFor}`}>
              <div className="ad-head ad-label">
                <span>Note, read only</span>
                {!d.live && <><button type="button" className="ad-link" onClick={() => setNoteFor(null)}>
                  [CLOSE]
                </button></>}
              </div>
              <pre>{NOTE_TEXT(noteFor, patternOf(noteFor))}</pre>
            </div>
          ) : null}
        </div>
      </section>

      <section className="ad-side" aria-label="Add a problem and the log">
        <form
          className="ad-field"
          onSubmit={(e) => {
            e.preventDefault()
            d.addProblem(d.state.prepUrl, addVerdict === 'Accepted' ? 'Accepted' : 'Wrong answer', addConf)
          }}
        >
          <label className="ad-label" htmlFor="ad-prep-url" style={{ marginBottom: 0 }}>
            Add a problem
          </label>
          <input
            id="ad-prep-url"
            ref={field}
            className="ad-input"
            value={d.state.prepUrl}
            onChange={(e) => d.setPrepUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') d.setPrepUrl('')
            }}
            placeholder="LeetCode or NeetCode link"
            autoComplete="off"
          />
          <Seg label="Verdict" value={addVerdict} options={VERDICTS} onPick={setAddVerdict} />
          <Seg label="Confidence" value={addConf} options={CONF} onPick={setAddConf} />
          <p className="ad-meta" aria-live="polite">
            {title ? `${title}${d.live ? '' : ', ' + levelOf(title)}, ${addVerdict}, confidence ${addConf}` : 'Paste a link to see the problem'}
          </p>
          <div>
            <button type="submit" className="ad-btn is-primary">
              Add
            </button>
          </div>
        </form>

        <div>
          <Head>LeetCode log</Head>
          <ul className="ad-rows">
            {v.attempts.map((a, i) => {
              const done = reviews.find((r) => r.problem === a.problem)?.reviewed
              return (
                <li key={`${a.day}${a.problem}${i}`} className="ad-logrow">
                  <span style={{ display: 'block' }}>{a.problem}</span>
                  <span className="ad-meta">
                    {a.day}, {!d.live && `${levelOf(a.problem)}, `}{a.result}{!d.live && `, confidence ${confOf(a.problem)}`}
                  </span>
                  {editing === a.problem ? (
                    <input
                      className="ad-input"
                      autoFocus
                      aria-label={`Patterns for ${a.problem}`}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && draft.trim()) {
                          d.editPatterns(a.problem, draft.trim())
                          setEditing(null)
                        } else if (e.key === 'Escape') setEditing(null)
                      }}
                    />
                  ) : (
                    <button type="button" className="ad-link" onClick={() => { setEditing(a.problem); setDraft(patternOf(a.problem) === 'Not set' ? '' : patternOf(a.problem)) }} title="Change the patterns">
                      {patternOf(a.problem)}
                    </button>
                  )}
                  <span className="ad-actions">
                    {!d.live && <><button type="button" className="ad-link" onClick={() => setNoteFor(a.problem)}>
                      [NOTE]
                    </button></>}
                    <button type="button" className="ad-link" onClick={() => d.review(a.problem)} disabled={!!done || !reviews.some((r) => r.problem === a.problem)}>
                      Mark done
                    </button>
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      </section>
    </div>
  )
}
