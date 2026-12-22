// The command line: a block cursor, a short history on the arrow keys, and the app's own log as its output.
// Typing stays in here, so nothing else on screen redraws while you type.

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Demo } from '../../useDemo'
import { command, type Effect } from './commands'

const inField = (t: EventTarget | null) => t instanceof HTMLElement && (t.matches('input, textarea, select') || t.isContentEditable)

export default function CommandLine({ d, setTheme }: { d: Demo; setTheme: (id: string) => void }) {
  const [text, setText] = useState('')
  const [at, setAt] = useState(0)
  const [said, setSaid] = useState<{ cmd: string; say: string; error: boolean; after: unknown } | null>(null)
  const past = useRef<string[]>([])
  const back = useRef(0)
  const input = useRef<HTMLInputElement>(null)

  // As on a terminal, typing a letter anywhere lands here.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || inField(e.target) || !/^[a-z]$/i.test(e.key)) return
      if (document.querySelector('[role="dialog"]')) return
      input.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const apply = useCallback(
    (e: Effect) => {
      switch (e.do) {
        case 'go':
          return d.go(e.screen)
        case 'select':
          return d.selectWorkspace(e.index)
        case 'flip':
          return d.flipWindow(e.ws, e.index)
        case 'park':
          return d.park()
        case 'openAll':
          return d.openAll()
        case 'toggleTodo':
          return d.toggleTodo(e.id)
        case 'startTodo':
          return d.startTodo(e.id)
        case 'focus':
          return d.toggleFocus()
        case 'practice':
          return e.on ? d.practiceStart() : d.practiceStop()
        case 'note':
          return d.selectNote(e.id)
        case 'theme':
          return setTheme(e.id)
        case 'add':
          return d.addTodo(e.text)
      }
    },
    [d, setTheme],
  )

  const put = (t: string) => {
    setText(t)
    setAt(t.length)
  }
  const submit = () => {
    const line = text.trim()
    if (!line) return
    const r = command(line, d.view)
    r.effects.forEach(apply)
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
  const rows = answer ? [last] : [...older.slice(0, 2).reverse(), last]

  return (
    <section className="pt-term" aria-label="Command line" onClick={() => input.current?.focus()}>
      <div className="pt-term-head">
        <span>Command line</span>
        <button type="button" onClick={() => setSaid({ cmd: 'help', say: command('help', d.view).say, error: false, after: last })}>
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
