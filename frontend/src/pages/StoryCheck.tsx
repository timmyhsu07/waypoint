import { useEffect, useRef, useState } from 'react'
import {
  addSuggestion,
  getSheet,
  getStoryCheck,
  getSuggestions,
  linkSheet,
  skipSuggestion,
  startStoryCheck,
  type SheetState,
  type StoryCheck as Check,
  type Suggestion,
} from '../api'
import { isoDate } from '../calendar/week'
import { sheetHint, storyLine } from '../internships/labels'
import { dueLabel } from '../tasks/labels'
import { emit } from '../ui'
import { useNow } from '../useNow'
import { SectionHead } from './SectionHead'

const POLL_MS = 2000

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function say(text: string): void {
  emit({ type: 'status', text })
}

/**
 * G7: the Internships workspace's story check. Check zero2sudo reads zero2sudo's Instagram story in a background
 * Chrome tab and asks ChatGPT once for the internships in it; new ones wait under Suggested. Only on a click.
 * G2: Add writes a role into the next empty row of my Google Sheet, on the tab its link points at; it stays off
 * until the Sheet is linked and the Google sign-in allows Sheets. Skip drops one.
 */
export function StoryCheck({ ix, shown }: { ix: string; shown: number }) {
  const today = isoDate(useNow())
  const [suggested, setSuggested] = useState<Suggestion[]>([])
  const [story, setStory] = useState<Check | null>(null)
  const [sheet, setSheet] = useState<SheetState | null>(null)
  const [link, setLink] = useState('')
  const [tick, setTick] = useState(0)
  const wasRunning = useRef(false)

  // The suggestions, and the check's counts; polled while a check runs, the list reloads when it ends.
  useEffect(() => {
    let live = true
    Promise.all([getStoryCheck(), getSuggestions(), getSheet()])
      .then(([s, list, sh]) => {
        if (!live) return
        wasRunning.current = s.running
        setStory(s)
        setSuggested(list)
        setSheet(sh)
      })
      .catch((e: unknown) => live && say(errorText(e)))
    return () => {
      live = false
    }
  }, [shown, tick])
  useEffect(() => {
    if (!story?.running) return
    const t = setTimeout(() => setTick((n) => n + 1), POLL_MS)
    return () => clearTimeout(t)
  }, [story])

  const check = () => {
    startStoryCheck()
      .then(() => {
        wasRunning.current = true
        setTick((n) => n + 1)
      })
      .catch((e: unknown) => say(errorText(e)))
  }
  const add = (g: Suggestion) => {
    addSuggestion(g.id)
      .then((r) => {
        say(`${g.company}: added to ${r.tab}, row ${r.row}`)
        setTick((n) => n + 1)
      })
      .catch((e: unknown) => say(errorText(e)))
  }
  const linkIt = () => {
    linkSheet(link)
      .then((sh) => {
        setSheet(sh)
        setLink('')
        say('Sheet linked')
      })
      .catch((e: unknown) => say(errorText(e)))
  }
  const hint = sheet ? sheetHint(sheet) : null
  const skip = (g: Suggestion) => {
    skipSuggestion(g.id)
      .then(() => {
        say(`${g.company}: skipped`)
        setTick((n) => n + 1)
      })
      .catch((e: unknown) => say(errorText(e)))
  }

  return (
    <>
      <SectionHead ix={ix} title="Story check" meta={suggested.length ? `${suggested.length} suggested` : undefined} />
      <div className="sb">
        <div className="pl-story">
          <button className="chip on" onClick={check} disabled={story?.running === true}>
            Check zero2sudo
          </button>
          <span className="k" role="status">
            {story ? storyLine(story) : ''}
          </span>
        </div>
        {suggested.map((g) => (
          <div key={g.id} className="tr pl-sug">
            <span className="pl-cell pl-co">{g.company}</span>
            <span className="pl-cell">{g.role || '·'}</span>
            <span className="k">{g.deadline ? dueLabel(g.deadline, today) : '·'}</span>
            <button
              className="chip"
              disabled={!sheet || hint !== null}
              title={hint ?? 'Add a row to your Sheet'}
              onClick={() => add(g)}
            >
              Add
            </button>
            <button className="chip" onClick={() => skip(g)}>
              Skip
            </button>
          </div>
        ))}
        {suggested.length && hint ? <div className="k pl-note">{hint}.</div> : null}
        {sheet && !sheet.linked ? (
          <form
            className="pl-story"
            onSubmit={(e) => {
              e.preventDefault()
              linkIt()
            }}
          >
            <label className="todo-add pl-link">
              <span className="v">⌗</span>
              <input
                value={link}
                maxLength={500}
                onChange={(e) => setLink(e.target.value)}
                placeholder="Paste your Google Sheet's link (the tab it opens on)"
                aria-label="Google Sheet link"
              />
            </label>
            <button className="chip" type="submit" disabled={!link.trim()}>
              Link
            </button>
          </form>
        ) : null}
      </div>
    </>
  )
}
