import { useEffect, useRef, useState } from 'react'
import {
  getStoryCheck,
  getSuggestions,
  skipSuggestion,
  startStoryCheck,
  type StoryCheck as Check,
  type Suggestion,
} from '../api'
import { isoDate } from '../calendar/week'
import { storyLine } from '../internships/labels'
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
 * G2: Add puts a role in my internship spreadsheet, so it stays off until the sheet is linked; Skip drops one.
 */
export function StoryCheck({ ix, shown }: { ix: string; shown: number }) {
  const today = isoDate(useNow())
  const [suggested, setSuggested] = useState<Suggestion[]>([])
  const [story, setStory] = useState<Check | null>(null)
  const [tick, setTick] = useState(0)
  const wasRunning = useRef(false)

  // The suggestions, and the check's counts; polled while a check runs, the list reloads when it ends.
  useEffect(() => {
    let live = true
    Promise.all([getStoryCheck(), getSuggestions()])
      .then(([s, list]) => {
        if (!live) return
        wasRunning.current = s.running
        setStory(s)
        setSuggested(list)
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
            <button className="chip" disabled title="Adding to your spreadsheet waits for its link (G2)">
              Add
            </button>
            <button className="chip" onClick={() => skip(g)}>
              Skip
            </button>
          </div>
        ))}
        {suggested.length ? <div className="k pl-note">Adding to your spreadsheet waits for its link (G2).</div> : null}
      </div>
    </>
  )
}
