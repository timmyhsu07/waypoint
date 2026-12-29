// The command line: a block cursor, a short history on the arrow keys, and the app's own log as its output.
// Typing stays in here, so nothing else on screen redraws while you type.

import { useEffect, useRef, useState } from 'react'
import type { Screen } from '../../demo'
import type { Hub } from '../../kit/hub'
import type { Demo } from '../../useDemo'
import { helpFor } from '../../kit/help'
import { ROWS, command, type Ctx, type Effect } from './commands'
import { HelpPanel } from './HelpPanel'
import { mmss } from './levels'
import { openSync } from '../../kit/sync'

const inField = (t: EventTarget | null) => t instanceof HTMLElement && (t.matches('input, textarea, select') || t.isContentEditable)

/** Letters a page keeps for itself; every other letter typed outside a field lands here, and / always does. */
const KEPT: Record<Screen, string> = { map: '', today: 'a', workspaces: 'a', notes: 'a', inbox: 'op', calendar: 'wm', prep: 'a', models: '' }

/** `slim` is one row, for the pages that need the height. */
export default function CommandLine({ d, hub, setTheme, slim }: { d: Demo; hub: Hub; setTheme: (id: string) => void; slim: boolean }) {
  const [text, setText] = useState('')
  const [at, setAt] = useState(0)
  const [said, setSaid] = useState<{ cmd: string; say: string; error: boolean; after: unknown } | null>(null)
  /** The word the list is narrowed to, empty for all of it; null while it is shut. */
  const [help, setHelp] = useState<string | null>(null)
  const past = useRef<string[]>([])
  const back = useRef(0)
  const input = useRef<HTMLInputElement>(null)

  // As on a terminal, typing a letter anywhere lands here.
  const kept = KEPT[d.state.screen]
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || inField(e.target) || !/^[a-z/]$/i.test(e.key) || kept.includes(e.key.toLowerCase())) return
      if (document.querySelector('[role="dialog"]')) return
      if (e.key === '/') e.preventDefault()
      input.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [kept])

  const ctx = (): Ctx => {
    const t = hub.timer.get()
    return { workspaces: hub.workspaces, ws: hub.ws, todos: hub.todos, pages: hub.pages, focus: { running: t.running, left: mmss(t.leftS) }, practice: d.view.practice.running }
  }
  const winOf = (key: string) => hub.workspaces.flatMap((w) => w.windows).find((w) => w.key === key)

  // Live, park and openAll act on the workspace the app last drew, so a `select` in the same line is followed here.
  const apply = (e: Effect, at: { ws: typeof hub.ws | undefined }) => {
    switch (e.do) {
      case 'go':
        return d.go(e.screen)
      case 'select':
        at.ws = hub.workspaces.find((w) => w.id === e.id) ?? at.ws
        return hub.select(e.id)
      case 'open':
      case 'flip': {
        const w = winOf(e.key)
        return w && (e.do === 'open' ? hub.openWindow(w) : hub.flip(w))
      }
      case 'park':
        return d.live ? at.ws?.windows.forEach((w) => w.status === 'open' && hub.flip(w)) : d.park()
      case 'openAll':
        return d.live ? at.ws && hub.openAll(at.ws) : d.openAll()
      case 'toggleTodo':
        return d.toggleTodo(e.id)
      case 'startTodo': {
        const t = hub.todos.find((x) => x.id === e.id)
        return t && hub.focusOn(t)
      }
      case 'focus':
        return e.to === 'start' ? hub.timer.start() : e.to === 'pause' ? hub.timer.pause() : hub.timer.reset()
      case 'practice':
        return e.on ? d.practiceStart() : d.practiceStop()
      case 'note':
        return hub.openPage(e.id)
      case 'theme':
        return setTheme(e.id)
      case 'add':
        return hub.addTodo(e.text)
      case 'sync':
        openSync()
        return d.syncMail()
      case 'help':
        return setHelp(helpFor(ROWS, e.of).length ? e.of : '')
    }
  }

  const put = (t: string) => {
    setText(t)
    setAt(t.length)
  }
  const submit = () => {
    const line = text.trim()
    if (!line) return
    const r = command(line, ctx())
    const at = { ws: hub.ws }
    r.effects.forEach((e) => apply(e, at))
    past.current = [line, ...past.current.filter((x) => x !== line)].slice(0, 20)
    back.current = 0
    setSaid({ cmd: line, say: r.say, error: !!r.error, after: d.state.log[0] })
    put('')
  }
  const recall = (by: number) => {
    back.current = Math.max(0, Math.min(past.current.length, back.current + by))
    put(back.current ? past.current[back.current - 1] : '')
  }

  const [last, ...older] = d.state.log
  // An answer stands until something else is logged; a refused action (a to do without a title) says why in status.
  const refused = d.state.status && d.state.status !== `${last?.verb} ${last?.what}` ? d.state.status : ''
  const answer = said && said.after === last ? said.say || refused : ''
  const rows = slim ? [] : answer ? [last] : [...older.slice(0, 2).reverse(), last]

  return (
    <section className="pt-term" data-slim={slim || undefined} aria-label="Command line" onClick={() => input.current?.focus()}>
      {help !== null && (
        <HelpPanel
          key={help} of={help}
          onClose={() => (setHelp(null), input.current?.focus())}
          onUse={(cmd) => {
            setHelp(null)
            put(cmd)
            input.current?.focus()
          }}
        />
      )}
      <div className="pt-term-head">
        <span>Command line</span>
        <button type="button" aria-expanded={help !== null} onClick={() => setHelp(help === null ? '' : null)}>
          Help
        </button>
      </div>
      <div className="pt-term-body">
        <div className="pt-term-out" role="log" aria-live="polite">
          {rows.map(
            (r, i) =>
              r && (
                <p key={i} data-new={r === last || undefined}>
                  <span className="pt-term-t">{r.time}</span> {r.verb} {r.what}
                </p>
              ),
          )}
          {answer && <p data-error={said?.error || (!said?.say && !!refused) || undefined} className="pt-term-say">{answer}</p>}
        </div>
        <div className="pt-prompt">
          <span aria-hidden>&gt;</span>
          <div className="pt-prompt-field">
            <input
              ref={input}
              aria-label="Type a command"
              value={text}
              maxLength={46}
              spellCheck={false}
              autoComplete="off"
              onChange={(e) => {
                setText(e.target.value)
                setAt(e.target.selectionStart ?? e.target.value.length)
              }}
              onSelect={(e) => setAt(e.currentTarget.selectionStart ?? 0)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) submit()
                else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                  e.preventDefault()
                  recall(e.key === 'ArrowUp' ? 1 : -1)
                } else if (e.key === 'Escape') {
                  put('')
                  e.currentTarget.blur()
                }
              }}
            />
            <span className="pt-cursor" style={{ left: `${at}ch` }} aria-hidden>
              {text[at] ?? ''}
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
