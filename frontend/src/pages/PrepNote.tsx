import { useEffect, useState } from 'react'
import { getPrepNote, type PrepNoteData } from '../api'
import NotePreview from './NotePreview'
import { SectionHead } from './SectionHead'

/** P3c: a problem's Obsidian note, read only. Esc or [CLOSE] goes back to the log. */
export default function PrepNote({ slug, onClose }: { slug: string; onClose: () => void }) {
  const [note, setNote] = useState<PrepNoteData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    getPrepNote(slug)
      .then((n) => live && setNote(n))
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      live = false
    }
  }, [slug])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.isComposing) {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <>
      <SectionHead ix="04" title="Note" meta="read only" />
      <div className="sb prep-scroll">
        <div className="prep-notehead">
          <button className="chip" onClick={onClose}>
            [CLOSE]
          </button>
          {note ? (
            <span className="k">
              {note.number !== null ? `#${note.number} · ` : ''}
              {note.category ? `${note.category} · ` : ''}
              {note.done ? 'done' : 'not done'}
            </span>
          ) : null}
        </div>
        {note ? <div className="big prep-notetitle">{note.title}</div> : null}
        {note ? <NotePreview text={note.body} /> : null}
        {error ? <div className="v">{error}</div> : null}
      </div>
    </>
  )
}
