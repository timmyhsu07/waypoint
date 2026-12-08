import { useEffect, useState } from 'react'
import { getPrepSyncPreview, setPrepWrite, syncPrep } from '../api'

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/** P3c: [SYNC] with the Obsidian notes, a counts-only result line, and the write-back chip (starts OFF). */
export default function PrepSync({ onSynced }: { onSynced: () => void }) {
  const [busy, setBusy] = useState(false)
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

  const sync = () => {
    setBusy(true)
    syncPrep()
      .then((r) => {
        setLine(`${r.read} notes · ${r.done_from_vault} done from Obsidian · ${r.would_write} to write back (${write ? 'on' : 'off'})`)
        onSynced()
      })
      .catch((e: unknown) => setLine(errorText(e)))
      .finally(() => setBusy(false))
  }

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
        <button className="chip" onClick={sync} disabled={busy}>
          [SYNC]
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
