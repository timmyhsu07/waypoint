// Cyber code: Prep. Pattern coverage is a test report, weakest first: a cell per problem, solid once solved. Beside it
// the reviews due, then practice, a field for a new problem, Obsidian and the LeetCode log.

import { useRef, useState } from 'react'
import { problemTitle } from '../../demo'
import { useKeys } from '../../kit/keys'
import { daysAgo, useProblemNote } from '../../kit/liveMore'
import { count, share, weakestFirst } from '../../kit/rules'
import { dueText, isLate } from '../../kit/todo'
import type { Rating, Verdict } from './ctx'
import { hasNote, problemSlugOf, slug } from './helpers'
import { wait } from './ctx'
import { Shine } from './fx'
import { Cmd, Field, Frame, Head, KV, Practice, Seg, Sure, type Ctx } from './parts'

/** Days between reviews, by step; then every 60. */
const STEPS = [1, 3, 7, 14, 30, 60]
const VERDICTS = [['ok', 'accepted'], ['no', 'not accepted'], ['hint', 'needed a hint']] as const
const WORD: Record<Verdict, string> = { ok: 'accepted', no: 'not accepted', hint: 'hint' }
const CONF = [[1, '1'], [2, '2'], [3, '3'], [4, '4']] as const

function Rate({ value, onChange }: { value: Rating; onChange: (r: Rating) => void }) {
  return (
    <>
      <Seg label="Result" value={value.verdict} of={VERDICTS} onPick={(verdict) => onChange({ ...value, verdict })} />
      <span className="cc-conf">
        <span className="k">confidence</span>
        <Seg label="Confidence" value={value.confidence} of={CONF} onPick={(confidence) => onChange({ ...value, confidence })} />
      </span>
    </>
  )
}

const patternOf = (ctx: Ctx, problem: string) => ctx.d.state.patternEdit[problem] ?? ctx.hub.v.reviews.find((r) => r.problem === problem)?.pattern ?? ctx.hub.v.attempts.find((a) => a.problem === problem)?.pattern ?? null

function Coverage({ ctx }: { ctx: Ctx }) {
  const { v } = ctx.hub
  const live = ctx.d.live
  const list = weakestFirst(v.patterns)
  const loading = wait(ctx, 'prep')
  const picked = ctx.ui.pattern
  const solved = v.patterns.reduce((n, x) => n + x.solved, 0)
  const total = v.patterns.reduce((n, x) => n + x.total, 0)
  return (
    <Frame tag="COVERAGE" label="Pattern coverage, weakest first" focal className="cc-cover">
      <h1 className="cc-h1">Prep</h1>
      <div className="com">
        {loading ?? (list.length && !total ? '// no problems yet' : `// ${solved} solved, ${total - solved} to go, weakest first`)}
      </div>
      <div className="row head com" data-live={live || undefined} aria-hidden>
        <span>pattern</span>
        <span>problems</span>
        <span>solved</span>
        <span>conf</span>
        <span>last</span>
      </div>
      <div className="list">
        <Shine />
        {!loading && !list.length && <div className="com">// no patterns yet</div>}
        {list.map((p) => {
          const tried = v.attempts.filter((a) => patternOf(ctx, a.problem) === p.name)
          const conf = live ? p.confidence : tried.map((a) => ctx.ui.rated[a.problem]?.confidence).find((n) => n !== undefined)
          const last = !live ? tried[0]?.day : p.lastMs ? daysAgo(p.lastMs, ctx.d.state.data.now) : undefined
          return (
            <button key={p.name} type="button" className="row" data-live={live || undefined} aria-pressed={p.name === picked} title={`lc pattern ${slug(p.name)}`} onClick={() => ctx.run(`lc pattern ${slug(p.name)}`)}>
              <span>{p.name}</span>
              {p.total ? (
                <span className="cells" aria-hidden>
                  {Array.from({ length: p.total }, (_, i) => (
                    <i key={i} data-on={i < p.solved || undefined} />
                  ))}
                </span>
              ) : (
                <span className="com none">no problems yet</span>
              )}
              {p.total > 0 && (
                <span className={share(p) === 1 ? 'osd flat' : ''}>
                  {p.solved}/{p.total}
                </span>
              )}
              <span className={conf ? '' : 'com'}>{conf ? `${Math.round(conf * 10) / 10}/4` : '—'}</span>
              <span className="com">{last ?? '—'}</span>
            </button>
          )
        })}
      </div>
    </Frame>
  )
}

function Queue({ ctx }: { ctx: Ctx }) {
  const { v, attempt } = ctx.hub
  const [r, setR] = useState<Rating>({ verdict: 'ok', confidence: 3 })
  const list = v.reviews.filter((x) => !x.reviewed).sort((a, b) => Number(isLate({ when: b.due })) - Number(isLate({ when: a.due })))
  const live = ctx.d.live
  return (
    <Frame tag="REVIEW" label="Reviews due" className="cc-queue">
      <Head title="reviews due">
        <span className="com">{wait(ctx, 'prep') ?? `// ${list.length} waiting`}</span>
      </Head>
      {list.map((x) => {
        const s = slug(x.problem)
        const late = isLate({ when: x.due })
        return (
          <div key={x.problem} className="cc-prob">
            <b>{x.problem}</b>
            <span className={late ? 'hot' : 'com'}>{late ? x.due : dueText(x.due)}</span>
            <span className="com sub">
              // {x.pattern && `${x.pattern}, `}{STEPS[Math.min(x.step, STEPS.length) - 1]}-day step
            </span>
            <span className="cc-cmds">
              <Cmd ctx={ctx} cmd={`lc review ${s}`} text="log review" label={`Review ${x.problem}`} on={attempt === x.problem} />
              <Cmd ctx={ctx} cmd={`lc open ${s}`} text="open ↗" label={`Open ${x.problem} on LeetCode`} />
              {(!live || hasNote(v, x.problem)) && <Cmd ctx={ctx} cmd={`lc note ${s}`} text="note" label={`Note on ${x.problem}`} />}
              <Cmd ctx={ctx} cmd={`lc done ${s}`} text={x.done ? 'finished' : 'finish problem'} disabled={x.done} label={`Finish ${x.problem}`} />
            </span>
            {attempt === x.problem && (
              <div className="cc-rate">
                <Rate value={r} onChange={setR} />
                <Cmd ctx={ctx} cmd={`lc review ${s} ${r.verdict} ${r.confidence}`} text="save" label={`Save the review of ${x.problem}`} />
              </div>
            )}
          </div>
        )
      })}
      {!list.length && <div className="com">{wait(ctx, 'prep') ?? '// nothing due'}</div>}
    </Frame>
  )
}

function Add({ ctx, input }: { ctx: Ctx; input: React.RefObject<HTMLInputElement | null> }) {
  const { d, hub } = ctx
  const [r, setR] = useState<Rating>({ verdict: 'ok', confidence: 3 })
  return (
    <Frame tag="ADD" label="Add a problem">
      <Head title="add a problem" />
      <Field
        // Shared by every layout; Search can send a link here ("lc two-sum"), and logging it empties it.
        line={[d.state.prepUrl, d.setPrepUrl]}
        keep
        label="LeetCode or NeetCode link"
        name="link"
        inputRef={input}
        cmd={(t) => ctx.run(`lc add ${t} ${r.verdict} ${r.confidence}`)}
        read={(t) => {
          const title = problemTitle(t)
          if (!title) return { text: '// not a LeetCode or NeetCode link', bad: true }
          return hub.v.attempts.some((a) => a.problem === title) ? { text: `// ${title} is already in the log`, bad: true } : { text: `// ${title}, ${WORD[r.verdict]}, confidence ${r.confidence}` }
        }}
      />
      <div className="cc-rate">
        <Rate value={r} onChange={setR} />
      </div>
    </Frame>
  )
}

function Log({ ctx }: { ctx: Ctx }) {
  const { v } = ctx.hub
  const { ui, d } = ctx
  const [tagging, setTagging] = useState<string | null>(null)
  const note = ui.lcNote
  // Live, the note itself, read only; the gallery has none to read.
  const noteSlug = note && d.live && hasNote(v, note) ? problemSlugOf(v, note) : null
  const read = useProblemNote(d, noteSlug)
  return (
    <Frame tag={note ? 'NOTE' : 'LOG'} label={note ? `Note: ${note}` : 'LeetCode log'} className="cc-lclog">
      {note ? (
        <>
          <Head title={note.toLowerCase()}>
            <Cmd ctx={ctx} cmd="lc note off" text="close" label="Close the note" />
          </Head>
          <div className="com">
            // {v.prepSync.folder && `${v.prepSync.folder}/`}
            {note}.md, read only
          </div>
          <KV k="pattern">{patternOf(ctx, note) ?? 'not set'}</KV>
          <KV k="last result">{(v.attempts.find((a) => a.problem === note)?.result ?? 'none logged').toLowerCase()}</KV>
          <KV k="next review">{v.reviews.find((r) => r.problem === note && !r.reviewed)?.due ?? 'none waiting'}</KV>
          {read?.state === 'loading' && <div className="com">// loading note…</div>}
          {read?.state === 'failed' && (
            <div className="com">
              // could not load the note{' '}
              <button type="button" className="cc-cmd" onClick={() => noteSlug && void d.hub?.more?.openProblemNote(noteSlug)}>
                Retry
              </button>
            </div>
          )}
          {read?.note && <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{read.note.body}</div>}
        </>
      ) : (
        <>
          <Head title="leetcode log" />
          {!v.attempts.length && <div className="com">{wait(ctx, 'prep') ?? '// no attempts yet'}</div>}
          {v.attempts.map((a, i) => {
            const s = slug(a.problem)
            const rated = ui.rated[a.problem]
            const good = rated ? rated.verdict === 'ok' : a.result === 'Accepted'
            const done = d.state.reviewed[a.problem] || a.done
            const pattern = patternOf(ctx, a.problem)
            return (
              <div key={`${a.problem}${i}`} className="cc-prob">
                <b>{a.problem}</b>
                <span className={good ? 'osd flat' : rated?.verdict === 'hint' ? '' : 'fail'}>{rated ? WORD[rated.verdict] : good ? 'accepted' : 'wrong answer'}</span>
                <span className="com sub">
                  // {a.day.toLowerCase()}, {a.tries} {a.tries === 1 ? 'try' : 'tries'}{d.live && !rated ? '' : ', '}{rated ? `confidence ${rated.confidence}` : d.live ? '' : 'not rated'}
                </span>
                <span className="cc-cmds">
                  <button type="button" className="cc-cmd" aria-expanded={tagging === a.problem} aria-label={`Patterns of ${a.problem}: ${pattern ?? (d.live ? 'change' : 'not set')}`} title={`lc tag ${s} <pattern>`} onClick={() => setTagging(tagging === a.problem ? null : a.problem)}>
                    <i aria-hidden>▸ </i>
                    {pattern ? pattern.toLowerCase() : 'set pattern'} ✎
                  </button>
                  {(!d.live || hasNote(v, a.problem)) && <Cmd ctx={ctx} cmd={`lc note ${s}`} text="note" label={`Note on ${a.problem}`} />}
                  <Cmd ctx={ctx} cmd={`lc done ${s}`} text={done ? 'finished' : 'finish problem'} disabled={done} label={`Finish ${a.problem}`} />
                </span>
                {tagging === a.problem && (
                  <div className="cc-rate">
                    {v.patterns.map((p) => (
                      <button key={p.name} type="button" className="cc-chip" aria-pressed={pattern === p.name} onClick={() => (ctx.run(`lc tag ${s} ${slug(p.name)}`), setTagging(null))}>
                        {p.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </>
      )}
    </Frame>
  )
}

export function PrepPage({ ctx }: { ctx: Ctx }) {
  const { d, hub, ui } = ctx
  const { v } = hub
  const field = useRef<HTMLInputElement>(null)
  useKeys(d, { a: () => field.current?.focus(), Escape: () => ui.lcNote && ctx.run('lc note off') })
  const sync = v.prepSync
  return (
    <div className="cc-prep">
      <Coverage ctx={ctx} />
      <div className="cc-side">
        <Queue ctx={ctx} />
        <Add ctx={ctx} input={field} />
      </div>
      <div className="cc-side">
        <Frame tag="WEEK" label="This week">
          <Head title="this week">
            {v.prep.nextMock && <span className="com">// next mock {v.prep.nextMock}</span>}
          </Head>
          <Practice ctx={ctx} cells={18} />
        </Frame>
        <Frame tag="VAULT" label="Obsidian">
          <Head title="obsidian">
            <Cmd ctx={ctx} cmd="lc sync" text="read from obsidian" />
          </Head>
          <div className="com">
            {d.live
              ? `// your NeetCode notes say which problems are done${d.state.writeBack ? `, write-back would mark ${count(sync.wouldMarkDone.length, 'note')}` : ''}`
              : `// ${sync.vault}/${sync.folder}: ${d.state.prepSynced ? `${sync.wouldMarkDone.length} marked done` : `reading now marks ${count(sync.wouldMarkDone.length, 'problem')} done`}`}
          </div>
          <div className="cc-cmds">
            <span className="k">write done to obsidian: {d.state.writeBack ? 'on' : 'off'}</span>
            {d.state.writeBack ? <Cmd ctx={ctx} cmd="lc write off" text="turn off" /> : <Sure ctx={ctx} cmd="lc write on" text="turn on" />}
          </div>
        </Frame>
        <Log ctx={ctx} />
      </div>
    </div>
  )
}
