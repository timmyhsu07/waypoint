import { useEffect, useState } from 'react'
import { getPrepSyncPreview, setPrepWrite } from '../api'
import { emit } from '../ui'

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/** P3c: a link to the Sync page, where the Obsidian notes sync (Y3), and the write-back chip (starts OFF). */
export default function PrepSync() {
  const [line, setLine] = useState('')
  const [write, setWrite] = useState(false)
  const [ask, setAsk] = useState<number | null>(null)

  useEffect(() => {
    let live = true
    getPrepSyncPreview()
      .then((p) => live && setWrite(p.write))
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [])

  const toggle = () => {
    if (write) {
      setPrepWrite(false)
        .then(() => setWrite(false))
        .catch((e: unknown) => setLine(errorText(e)))
      return
    }
    getPrepSyncPreview()
      .then((p) => setAsk(p.changes.length))
      .catch((e: unknown) => setLine(errorText(e)))
  }

  const confirm = () => {
    setAsk(null)
    setPrepWrite(true)
      .then(() => setWrite(true))
      .catch((e: unknown) => setLine(errorText(e)))
  }

  return (
    <div className="prep-sync">
      <span className="prep-line">
        <button className="chip" onClick={() => emit({ type: 'page', page: 'sync' })}>
          Sync
        </button>
        <button className={write ? 'chip on' : 'chip'} onClick={toggle} aria-pressed={write}>
          Write done to Obsidian: {write ? 'ON' : 'OFF'}
        </button>
      </span>
      {ask !== null ? (
        <span className="prep-line">
          <span className="k">Set status: done in {ask} notes?</span>
          <button className="chip on" onClick={confirm}>
            Yes
          </button>
          <button className="chip" onClick={() => setAsk(null)}>
            No
          </button>
        </span>
      ) : null}
      {line ? <div className="k">{line}</div> : null}
    </div>
  )
}
