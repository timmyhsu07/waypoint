// Notes' editor, the same in every design: a real text field whose own letters are clear, over the same text in color, so
// typing, undo and copy stay plain. The text is handed on 1 s after the last key, on Cmd S, on leaving, and when the
// window hides. Tab goes to the next [part] of a template line.

import { memo, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { flusher } from '../../flush'
import { ARROW, duesOf } from './dues'
import { DueSign } from './DueSign'
import { addTemplate, inkOf, lineBits, nextPart, type Inks } from './inks'
import type { Page } from './notes'
import './pad.css'

export type PadApi = { insert: (template: string) => void; jump: (line: number) => void; save: () => void }
/** What was typed since the page was opened: nothing, not handed on yet, or handed on. */
export type Typed = 'saved' | 'typing' | null
export type Paint = (ink: string) => string | undefined
type Sign = { typed?: boolean; still?: boolean }

const Row = memo(function Row({ line, inks, days, cur, paint, typed, still }: { line: string; inks: Inks; days?: number; cur: boolean; paint: Paint } & Sign) {
  return (
    <div data-cur={cur || undefined}>
      {lineBits(line, inks).map((b, k) => {
        const color = b.ink && paint(b.ink)
        // A workspace's own color, in a design that keeps those by `data-ws`.
        return (
          <span key={k} style={b.ink ? { color: color ?? 'var(--ws)' } : undefined} data-ws={color ? undefined : b.ink} data-bold={b.bold} data-strike={b.strike}>
            {b.text}
          </span>
        )
      })}
      {days !== undefined && <DueSign days={days} typed={typed} still={still} over />}
      {'\u200b'}
    </div>
  )
})

/** A line of the small map: a bar for each part, as long as its words. */
const Small = memo(function Small({ line, inks, cur, paint }: { line: string; inks: Inks; cur: boolean; paint: Paint }) {
  const parts = line.split(ARROW)
  const color = (i: number) => (parts.length > 1 ? paint(inkOf(inks, i)) : /^#{1,3} /.test(line) ? paint(inks.heading) : undefined)
  return <p data-cur={cur || undefined}>{parts.map((x, i) => x.trim() && <i key={i} style={{ width: Math.min(70, x.trim().length * 1.1), background: color(i) }} />)}</p>
})

type Props = {
  page: Page
  inks: Inks
  paint: Paint
  /** Today's date, for the due signs. */
  iso: string
  save: (id: string, md: string, rev: number) => void
  /** Settles when nothing is being saved. */
  flush: () => Promise<unknown>
  onTyped: (t: Typed) => void
  onText: (text: string) => void
  apiRef: RefObject<PadApi | null>
  /** Cmd S, when it does more than save. */
  onSave?: () => void
  sign?: Sign
  /** Code terminal: the line you are on is lit, and a small map of the page stands at the right. */
  editor?: boolean
  onCaret?: (line: number, col: number) => void
}

export function Pad({ page, inks, paint, iso, save, flush, onTyped, onText, apiRef, onSave, sign, editor, onCaret }: Props) {
  const [text, setText] = useState(page.md)
  const [at, setAt] = useState(-1)
  const latest = useRef({ text, dirty: false, save, timer: 0 })
  const area = useRef<HTMLTextAreaElement>(null)
  const under = useRef<HTMLDivElement>(null)
  const small = useRef<HTMLDivElement>(null)
  /** The field was used: from then on its caret says where a template goes. */
  const used = useRef(false)
  const say = useRef(onTyped)
  useEffect(() => {
    latest.current.save = save
    say.current = onTyped
  })
  const handOn = useCallback(() => {
    const now = latest.current
    window.clearTimeout(now.timer)
    if (!now.dirty) return
    now.dirty = false
    now.save(page.id, now.text, page.rev)
    say.current('saved')
  }, [page.id, page.rev])
  // Leaving the page or the editor hands on what was typed.
  useEffect(() => handOn, [handOn])
  useEffect(() => flusher.on(() => (handOn(), flush())), [handOn, flush])
  // Nothing typed here since: show what the page holds now (its file reloaded).
  useEffect(() => {
    if (!latest.current.dirty) {
      latest.current.text = page.md
      setText(page.md)
    }
  }, [page.md])

  const put = (next: string) => {
    const now = latest.current
    now.text = next
    now.dirty = true
    window.clearTimeout(now.timer)
    now.timer = window.setTimeout(handOn, 1000)
    setText(next)
    onTyped('typing')
    onText(next)
  }
  const scrolled = () => {
    const a = area.current
    if (!a) return
    if (under.current) under.current.scrollTop = a.scrollTop
    const m = small.current
    if (m) m.scrollTop = ((m.scrollHeight - m.clientHeight) * a.scrollTop) / Math.max(1, a.scrollHeight - a.clientHeight)
  }
  /** A selection made after the text on screen has changed. */
  const [select, setSelect] = useState<{ from: number; to: number; end: boolean } | null>(null)
  useEffect(() => {
    const a = area.current
    if (!select || !a) return
    a.focus()
    a.setSelectionRange(select.from, select.to)
    if (select.end) a.scrollTop = a.scrollHeight
    scrolled()
  }, [select])
  useEffect(() => {
    apiRef.current = {
      insert: (template) => {
        const a = area.current
        if (!a || a.readOnly) return
        const t = addTemplate(latest.current.text, template, used.current ? a.selectionEnd : null)
        a.focus()
        a.setSelectionRange(t.at, t.end)
        // As if typed, so Cmd Z takes it back; where that is not there the text is set.
        if (!document.execCommand?.('insertText', false, t.put)) put(t.text)
        setSelect({ from: t.from, to: t.to, end: t.at + t.put.length >= t.text.length })
      },
      jump: (line) => {
        const lines = latest.current.text.split('\n')
        const from = lines.slice(0, line).reduce((k, l) => k + l.length + 1, 0)
        setSelect({ from, to: from + (lines[line]?.length ?? 0), end: false })
      },
      save: handOn,
    }
    return () => void (apiRef.current = null)
  })
  const caret = useRef(onCaret)
  useEffect(() => void (caret.current = onCaret))
  useEffect(() => {
    if (!editor) return
    const moved = () => {
      const a = area.current
      if (!a || document.activeElement !== a) return
      const before = a.value.slice(0, a.selectionDirection === 'backward' ? a.selectionStart : a.selectionEnd)
      const line = before.split('\n').length - 1
      setAt(line)
      caret.current?.(line + 1, before.length - before.lastIndexOf('\n'))
    }
    document.addEventListener('selectionchange', moved)
    return () => document.removeEventListener('selectionchange', moved)
  }, [editor])

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault()
      if (onSave) onSave()
      else handOn()
    } else if (e.key === 'Tab' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      // On a line of the template Tab goes to its next [part]; anywhere else it leaves the field, as it always does.
      const a = e.currentTarget
      const to = nextPart(a.value, e.shiftKey ? a.selectionStart : a.selectionEnd, e.shiftKey)
      if (!to) return
      e.preventDefault()
      a.setSelectionRange(to.from, to.to)
    }
  }
  const lines = useMemo(() => text.split('\n'), [text])
  const dues = useMemo(() => new Map(duesOf(text, iso).map((x) => [x.line, x.days])), [text, iso])
  return (
    <div className="kit-pad" data-editor={editor || undefined}>
      <div>
        <div className="under" ref={under} aria-hidden>
          {lines.map((l, i) => <Row key={i} line={l} inks={inks} days={dues.get(i)} cur={i === at} paint={paint} {...sign} />)}
        </div>
        <textarea
          ref={area}
          aria-label={`Edit ${page.title}`}
          placeholder="Type anything"
          readOnly={!page.loaded}
          spellCheck={false}
          value={text}
          onFocus={() => void (used.current = true)}
          onScroll={scrolled}
          onChange={(e) => put(e.target.value)}
          onKeyDown={onKey}
        />
      </div>
      {editor && (
        <div className="small" ref={small} aria-hidden onClick={(e) => {
          const p = [...e.currentTarget.children].indexOf((e.target as Element).closest('p') as Element)
          const to = under.current?.children[p] as HTMLElement | undefined
          if (to && area.current) area.current.scrollTop = to.offsetTop - area.current.clientHeight / 2
        }}>
          {lines.map((l, i) => <Small key={i} line={l} inks={inks} cur={i === at} paint={paint} />)}
        </div>
      )}
    </div>
  )
}

/** What the page says about its text. "Saved" only once the page's own state says so. */
export function savedWord(page: Page, typed: Typed, now: string): string {
  if (typed === 'typing') return 'Not saved yet'
  if (page.state === 'conflict') return 'Not saved: changed outside Waypoint'
  if (page.state === 'saving') return 'Saving'
  if (page.state === 'failed') return 'Not saved: the last save failed'
  if (page.state !== 'saved') return 'Not saved yet'
  return typed === 'saved' ? `Saved ${now}` : page.edited ? `Last saved ${page.edited}` : 'No changes'
}
