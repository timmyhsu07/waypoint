// Cyber code: the command line along the bottom. Enter runs, the arrows walk the history, Tab takes the completion,
// Esc closes the output, then leaves the field. A clicked button shows here as the line it ran.

import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { usePrefs } from '../../../prefs'
import { complete } from './commands'
import { Tear } from './parts'

export type Entry = { cmd: string; out: string[]; bad?: boolean }
type Props = { input: RefObject<HTMLInputElement | null>; entries: Entry[]; words: string[]; open: boolean; setOpen: (o: boolean) => void; onRun: (cmd: string) => void; last: string; say: string; bad: boolean }

export function CommandLine({ input, entries, words, open, setOpen, onRun, last, say, bad }: Props) {
  const { tips } = usePrefs()
  const [text, setText] = useState('')
  const [at, setAt] = useState<number | null>(null)
  const out = useRef<HTMLDivElement>(null)
  const past = entries.map((e) => e.cmd)
  const hint = complete(text, words)
  useEffect(() => {
    if (out.current) out.current.scrollTop = out.current.scrollHeight
  }, [entries, open])
  const walk = (by: number) => {
    const i = Math.min(past.length, Math.max(0, (at ?? past.length) + by))
    setAt(i === past.length ? null : i)
    setText(past[i] ?? '')
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Enter') {
      // This Enter ends here: when the line opens Search, the kit would run its first row with it.
      e.stopPropagation()
      if (text.trim()) onRun(text)
      setText('')
      setAt(null)
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      walk(e.key === 'ArrowUp' ? -1 : 1)
    } else if (hint && (e.key === 'Tab' || (e.key === 'ArrowRight' && e.currentTarget.selectionStart === text.length)) && !e.shiftKey) {
      e.preventDefault()
      setText(hint)
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation()
      setOpen(false)
    }
  }
  return (
    <div className="cc-cli">
      {open && (
        <div className="cc-out" role="region" aria-label="Command output">
          <button type="button" className="cc-pill" onClick={() => setOpen(false)}>
            Close
          </button>
          <div ref={out} tabIndex={0}>
            {entries.map((e, i) => (
              <div key={i}>
                <div>
                  <span className="osd">❯ </span>
                  {e.cmd}
                </div>
                {e.out.map((l, k) => (
                  <pre key={k} className={e.bad ? 'hot' : 'com'}>
                    {l}
                  </pre>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
      <label className="osd" htmlFor="cc-cli">
        waypoint ❯
      </label>
      <span className="field">
        <i className="cc-caret" aria-hidden />
        <span className="ghost" aria-hidden>
          <i>{text}</i>
          {hint?.slice(text.length)}
        </span>
        <input id="cc-cli" ref={input} value={text} placeholder={tips ? 'type a command, or help' : ''} autoComplete="off" autoCapitalize="off" spellCheck={false} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} />
      </span>
      <span className="say" role="status">
        {last && say && <span className="com">{last} → </span>}
        <Tear value={say} className={bad ? 'hot' : ''}>
          {say}
        </Tear>
      </span>
      <kbd title="Press / to type a command">/</kbd>
    </div>
  )
}
