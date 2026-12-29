// Terminal, commands: Inbox (read only: nothing here writes mail), Calendar, Prep, Models and the Google account.

import { openUrl } from '../../../shell'
import { eventKey, problemSlug, problemTitle } from '../../demo'
import { weekOf } from '../../kit/rules'
import type { SampleQuestion } from '../../sample'
import { turner } from '../../kit/WeekPick'
import { bad, num, say, type Command } from './line'
import type { Ctx, Verdict } from './ctx'
import { dayValues, hasNote, mondayOf, problemSlugOf, slug } from './helpers'
import { openSync } from '../../kit/sync'

const VERDICT: Record<Verdict, string> = { ok: 'accepted', no: 'not accepted', hint: 'with a hint' }

const problems = (x: Ctx) => [...new Set([...x.hub.v.reviews.map((r) => r.problem), ...x.hub.v.attempts.map((a) => a.problem)])]

/** `ok 3`: a result and a confidence, both optional. */
function rating(words: string[]): { verdict: Verdict; confidence: number } | null {
  const verdict = words.find((w): w is Verdict => w === 'ok' || w === 'no' || w === 'hint')
  const c = words.map(num).find((n) => n !== null && n <= 4)
  return verdict ? { verdict, confidence: c ?? 3 } : null
}

/** `Two aces #cond right 3 6m`: the topic, how it went, how sure and the minutes come after the question. A bare number
 *  counts as how sure only after the result, so "Walk to 3 wrong" keeps its 3. */
export function readQuestion(text: string, topics: string[]): Omit<SampleQuestion, 'id' | 'day'> | string {
  const words = text.trim().split(/\s+/).filter(Boolean)
  const out: { topic?: string; result?: SampleQuestion['result']; sure?: number; minutes?: number } = {}
  for (let w = words[words.length - 1]; w && words.length > 1; w = words[words.length - 1]) {
    const topic = w.startsWith('#') ? topics.find((t) => slug(t).startsWith(slug(w.slice(1)))) : undefined
    const min = /^(\d{1,3})m$/.exec(w)
    if (w.startsWith('#') && !topic) return `topics: ${topics.map(slug).join(', ')}`
    if (topic && !out.topic) out.topic = topic
    else if (/^(right|wrong|hint)$/i.test(w) && !out.result) out.result = w.toLowerCase() as SampleQuestion['result']
    else if (/^[1-4]$/.test(w) && !out.sure && !out.result) out.sure = Number(w)
    else if (min && !out.minutes) out.minutes = Number(min[1])
    else break
    words.pop()
  }
  if (!words.length) return 'type the question, like: prob Two aces #conditional right 3'
  if (!out.topic || !out.result) return `it needs ${out.topic ? 'right, wrong or hint' : 'a topic, like #conditional'} at the end`
  return { question: words.join(' '), topic: out.topic, result: out.result, ...(out.sure ? { sure: out.sure } : {}), ...(out.minutes ? { minutes: out.minutes } : {}) }
}

export const PAGE_CMDS: Command[] = [
  // ---- inbox
  {
    names: ['mail'], use: 'mail <n>, mail all, mail priority', help: 'open thread n, or choose what the list shows',
    run: (l, x) => {
      const { d, hub } = x
      if (l.args[0] === 'all' || l.args[0] === 'priority') {
        d.setMailFilter(l.args[0])
        d.go('inbox')
        return say(l.args[0] === 'all' ? 'Every thread' : 'Needs reply or priority')
      }
      const m = hub.mail[(num(l.args[0]) ?? 0) - 1]
      if (!m) return bad(`there are ${hub.mail.length} threads`)
      if (!d.view.mails.some((k) => k.id === m.id)) d.setMailFilter('all')
      d.selectMail(m.id)
      if (l.args[1] === 'original' && !d.state.original) d.toggleOriginal()
      if (l.args[1] === 'clean' && d.state.original) d.toggleOriginal()
      d.go('inbox')
      return say(d.live ? 'Opened 1 thread' : `Opened ${m.subject}`)
    },
  },
  { names: ['flag'], use: 'flag <n>', help: 'priority on or off, in Waypoint only', run: (l, { d, hub }) => { const m = l.args[0] ? hub.mail[(num(l.args[0]) ?? 0) - 1] : d.view.mail; return m ? d.togglePriority(m.id) : bad(`there are ${hub.mail.length} threads`) } },
  { names: ['original', 'clean'], use: 'original, clean, images', help: 'the email as sent, or cleaned; load its images', run: (l, { d }) => { if (d.state.original !== (l.head === 'original')) d.toggleOriginal(); d.go('inbox'); return say(l.head === 'original' ? 'As it was sent' : 'Cleaned up') } },
  {
    names: ['images'], use: '', help: '',
    run: (_, x) => {
      // Live, the reader's own Load images button is pressed; it is there only when the thread has remote images.
      if (x.d.live) {
        const load = document.querySelector<HTMLButtonElement>('.ex-mail .kit-mail > button')
        if (!load) return bad('no images to load on screen')
        load.click()
        return say('Loading images')
      }
      if (!x.d.state.original) return bad('images load in original')
      x.setUi({ images: x.d.view.mail.id })
      return say('This email has no images')
    },
  },
  { names: ['gmail'], use: 'gmail', help: 'open the thread in Gmail', run: (_, { d }) => d.openInGmail() },
  { names: ['sync'], use: 'sync, connect', help: 'sync mail and calendar, and open Sync; sign in to Google', run: (_, { d }) => (openSync(), d.syncMail()) },
  { names: ['connect'], use: '', help: '', run: (_, { d }) => (d.live ? void d.hub?.more?.connectGoogle() : d.doAct('Opened', 'the Google sign-in in Chrome')) },
  { names: ['sweep'], use: 'sweep', help: 'refresh the window list on every Space', run: (_, { d }) => (d.live ? d.hub?.more?.sweep() : d.doAct('Swept', 'every Space for windows')) },
  { names: ['waypoint'], live: null, use: 'waypoint', help: 'open the full window', run: (_, { d }) => d.doAct('Opened', 'Waypoint') },

  // ---- calendar
  { names: ['gcal'], use: 'gcal', help: 'Google Calendar in Chrome', run: (_, { d }) => (d.live ? openUrl('https://calendar.google.com/') : d.doAct('Opened', 'Google Calendar in Chrome')) },
  {
    names: ['cal'], use: 'cal week|month|prev|next|now|<date>', help: 'turn the Calendar to a view, a step, a week or a month',
    run: (l, { d, hub }) => {
      const w = l.args[0]
      const s = d.state
      const month = s.calView === 'month'
      const { toWeek, toMonth, view } = turner(d)
      if (w === 'week' || w === 'month') view(w)
      else if (w === 'prev' || w === 'next') {
        const by = w === 'prev' ? -1 : 1
        if (month || l.args[1] === 'month') d.moveMiniMonth(by)
        else if (by < 0) d.prevWeek()
        else d.nextWeek()
      } else if (w === 'now') {
        d.moveMiniMonth(-s.miniMonth)
        d.thisWeek(s.weekOffset)
      } else if (/^\d{4}-\d\d-\d\d$/.test(w ?? '') && !Number.isNaN(Date.parse(w))) {
        toWeek(weekOf(mondayOf(hub.v.now), new Date(`${w}T12:00:00`)))
      } else if (/^\d{4}-(0[1-9]|1[0-2])$/.test(w ?? '')) {
        const [y, m] = w.split('-').map(Number)
        const at = new Date(`${hub.v.now.iso}T12:00:00`)
        toMonth((y - at.getFullYear()) * 12 + m - 1 - at.getMonth())
      } else return bad('cal takes week, month, prev, next, now, a date like 2026-12-21 or a month like 2027-01')
      d.go('calendar')
      return say(w === 'prev' || w === 'next' ? `Turned to the ${w === 'prev' ? 'one before' : 'next'}` : w === 'now' ? 'Back to now' : `Showing ${w === 'week' || w === 'month' ? `the ${w}` : w.length === 7 ? w : `the week of ${w}`}`)
    },
  },
  {
    names: ['event'], use: 'event <n>, event done, event remove [one|all], event off', help: 'pick event n of this week, mark it done, remove it from Waypoint, let it go',
    run: (l, { d, hub }) => {
      const p = d.view.pickedEvent
      if (l.args[0] === 'off') return d.pickEvent(null), say('Back to the next event')
      if (l.args[0] === 'done') return p ? d.toggleEventDone(p.key) : bad('pick one first, like: event 4')
      if (l.args[0] === 'remove') {
        if (!p) return bad('pick one first, like: event 4')
        const which = l.args[1]
        if (which && which !== 'one' && which !== 'all') return bad('event remove takes one or all')
        return d.removeEvent(p, which ? which === 'all' : undefined), p.repeats && !which ? say('It repeats: event remove one, or event remove all') : undefined
      }
      const e = hub.events[(num(l.args[0]) ?? 0) - 1]
      if (!e) return bad(`there are ${hub.events.length} events this week`)
      d.pickEvent(eventKey(e))
      if (d.state.screen !== 'today') {
        d.thisWeek(d.state.weekOffset)
        d.go('calendar')
      }
      return say(d.live ? 'Picked 1 event' : `Picked ${e.title}`)
    },
  },

  // ---- prep
  {
    names: ['lc'], use: 'lc open|review|note|done|tag <problem>', help: 'a problem by name: lc review coin-change ok 3 (ok, no or hint; 1 to 4)',
    live: { use: 'lc open|review|note|done|tag <problem>, lc add <link>', help: 'a problem by name: lc review coin-change ok 3 (ok, no or hint; 1 to 4)' },
    run: (l, x) => {
      const { d, hub } = x
      const [how, ref, ...more] = l.args.map((a) => a.toLowerCase())
      if (how === 'sync') return (openSync(), d.prepSync())
      if (how === 'write') {
        if (ref !== 'on' && ref !== 'off') return bad('lc write on --yes, or lc write off')
        if (ref === 'on' && !l.flags.includes('yes')) return bad('this lets Waypoint change your Obsidian notes. To do it: lc write on --yes')
        return d.setWriteBack(ref === 'on')
      }
      if (how === 'pattern') {
        const p = hub.v.patterns.find((k) => slug(k.name) === ref)
        if (!p) return bad(`patterns: ${hub.v.patterns.map((k) => slug(k.name)).join(', ')}`)
        x.setUi({ pattern: p.name })
        return d.go('prep'), say(p.total ? `${p.name}, ${p.solved} of ${p.total} solved` : `${p.name}, no problems yet`)
      }
      if (how === 'add') {
        const title = problemTitle(l.args[1] ?? '')
        if (!title) return bad('paste a LeetCode or NeetCode link, or a name like two-sum')
        if (problems(x).includes(title)) return bad(`${title} is already in the log`)
        const rated = rating(more) ?? { verdict: 'ok', confidence: 3 }
        // The live log needs a result with the problem; what it shows afterwards is the server's.
        d.addProblem(l.args[1], d.live && rated.verdict === 'hint' ? 'Hint' : rated.verdict === 'ok' ? 'Accepted' : 'Wrong answer', rated.confidence)
        if (!d.live) x.setUi({ rated: { ...x.ui.rated, [title]: rated } })
        return
      }
      const p = problems(x).find((k) => slug(k) === (problemSlug(ref ?? '') ?? ref))
      if (how === 'note' && ref === 'off') return x.setUi({ lcNote: null }), say('Note closed')
      if (!how || !['open', 'review', 'note', 'done', 'tag'].includes(how)) return bad('lc takes open, review, note, done, tag, add, sync, write or pattern')
      if (!p) return bad(`no problem "${ref ?? ''}" in the log. lc add <link> adds one`)
      if (how === 'open') return d.live ? d.hub?.more?.openProblem(problemSlugOf(hub.v, p)) : d.doAct('Opened', `${p} on LeetCode`)
      if (how === 'done') return d.live ? void d.hub?.more?.markDone(problemSlugOf(hub.v, p)) : d.review(p)
      if (how === 'note') {
        if (d.live && !hasNote(hub.v, p)) return bad('that problem has no note')
        return x.setUi({ lcNote: p }), d.go('prep'), say(d.live ? 'Note open, read only' : `${p}, read only`)
      }
      if (how === 'tag') {
        const t = hub.v.patterns.find((k) => slug(k.name) === more[0])
        return t ? d.editPatterns(p, t.name) : bad(`patterns: ${hub.v.patterns.map((k) => slug(k.name)).join(', ')}`)
      }
      const r = rating(more)
      if (!r) {
        hub.logAttempt(hub.attempt === p ? null : p)
        return d.go('prep'), say(`Review ${p}`)
      }
      if (!d.live) x.setUi({ rated: { ...x.ui.rated, [p]: r } })
      hub.logAttempt(null)
      if (r.verdict === 'hint' && d.live) d.reviewResult(p, 'Hint', r.confidence)
      else if (r.verdict === 'hint') {
        d.review(p)
        d.doAct('Reviewed', `${p}, ${VERDICT.hint}, confidence ${r.confidence}`)
      } else d.reviewResult(p, r.verdict === 'ok' ? 'Accepted' : 'Wrong answer', r.confidence)
    },
  },

  {
    names: ['prob'], use: 'prob <question> #topic right 3 9m, prob rm <n>', help: 'log a probability question, or delete question n',
    run: (l, { d, hub }) => {
      if (l.args[0] === 'rm') {
        const q = hub.v.questions[(num(l.args[1]) ?? 0) - 1]
        return q ? d.removeQuestion(q.id) : bad(`there are ${hub.v.questions.length} questions`)
      }
      const q = readQuestion(l.rest, d.state.data.allTopics)
      if (typeof q === 'string') return bad(q)
      d.addQuestion(q)
      return d.go('prep')
    },
  },

  // ---- models
  {
    names: ['model'], use: 'model <job> next|backup|reset|up <n>|rm <n>', help: 'the models a job tries, in order',
    run: (l, { d, hub }) => {
      const j = hub.v.jobs.find((k) => slug(k.job) === l.args[0]?.toLowerCase())
      if (!j) return bad(`jobs: ${hub.v.jobs.map((k) => slug(k.job)).join(', ')}`)
      const n = num(l.args[2])
      const how = l.args[1]
      if (how === 'next') return d.cycleModel(j.job)
      if (how === 'backup') return d.jobBackup(j.job)
      if (how === 'reset') return d.jobReset(j.job)
      if (how !== 'up' && how !== 'rm') return bad('a job takes next, backup, reset, up <n> or rm <n>')
      if (!n || n > j.models.length) return bad(`${j.job} has ${j.models.length} models`)
      if (how === 'up') return n > 1 ? d.jobUp(j.job, n - 1) : bad(`${j.models[0]} is already first`)
      return j.models.length > 1 ? d.jobRemove(j.job, n - 1) : bad('a job keeps one model')
    },
  },
  {
    names: ['test'], use: 'test <account> [call]', help: 'ask an account if it is signed in; `call` makes one short model call, which uses tokens',
    run: (l, x) => {
      const call = l.args.length > 1 && l.args.at(-1)!.toLowerCase() === 'call'
      const a = x.hub.v.accounts.find((k) => slug(k.name) === (call ? l.args.slice(0, -1) : l.args).join('-').toLowerCase())
      if (!a) return bad(`accounts: ${x.hub.v.accounts.map((k) => slug(k.name)).join(', ')}`)
      if (call) x.d.callAccount(a.name)
      else x.d.testAccount(a.name)
    },
  },
  {
    names: ['show'], use: 'show <account or job>', help: 'open or close its details on Models',
    run: (l, x) => {
      const n = [...x.hub.v.accounts.map((a) => a.name), ...x.hub.v.jobs.map((j) => j.job)].find((k) => slug(k) === l.args.join('-').toLowerCase())
      if (!n) return bad('show takes an account or a job, like: show claude-pro')
      x.setUi({ fold: x.ui.fold === n ? null : n })
      return x.d.go('models'), say(`${n} ${x.ui.fold === n ? 'closed' : 'open'}`)
    },
  },
  {
    names: ['key'], use: 'key, key rm --yes', help: 'the Anthropic API key: goes to its own field, never through this line',
    run: (l, { d }) => {
      if (l.args[0] === 'rm') return !d.state.keySaved ? bad('no key is saved') : l.flags.includes('yes') ? d.removeKey() : bad('this removes the key. To do it: key rm --yes')
      if (l.args.length) return bad('type the key in its own field on Models, not here')
      d.go('models')
      window.requestAnimationFrame(() => document.getElementById('ex-key')?.focus())
      return say('Paste it in the key field')
    },
  },
  { names: ['cap'], use: 'cap +10, cap -10', help: 'raise or lower the daily token cap by 10K', run: (l, { d }) => { const m = /^([+-])\s*10k?$/i.exec(l.rest); return m ? (m[1] === '+' ? d.capUp() : d.capDown()) : bad('try: cap +10 or cap -10') } },
  {
    names: ['tokens'], use: 'tokens 7|14|30, tokens ago <n>', help: 'how many days show, and which one is read out',
    run: (l, x) => {
      const n = Number(l.args[0])
      if ([7, 14, 30].includes(n)) return x.setUi({ range: n, ago: Math.min(x.ui.ago, n - 1) }), say(`Tokens, ${n} days`)
      const ago = l.args[0] === 'ago' && /^\d+$/.test(l.args[1] ?? '') ? Number(l.args[1]) : -1
      const days = dayValues(x.d.state.data.tokens30d, x.hub.v.tokens14d)
      if (ago < 0 || ago >= days.length) return bad(`tokens takes 7, 14 or 30, or ago 0 to ${days.length - 1}`)
      x.setUi({ ago })
      return say(`${days[days.length - 1 - ago]}K tokens`)
    },
  },
]
