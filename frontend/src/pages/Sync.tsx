import { useCallback, useEffect, useState } from 'react'
import { getSheetColumns, getSync, putDaily, startStoryCheck, syncGoogle, syncPrep, type SyncSummary } from '../api'
import { atText, hours, lastText, nextText, SOURCES, startsText, USES, usesModel, type SyncId } from '../gallery/kit/sync'
import { toSync } from '../live/toData'
import { post } from '../shell'
import { emit } from '../ui'
import { useNow } from '../useNow'
import { SectionHead } from './SectionHead'
import './sync.css'

const POLL_MS = 1500

/** The server runs one Google sync at a time. */
const begun = (started: boolean) => (started ? null : 'Not started: a sync is still running. Try again when it is done')
/** What each row's button asks for, and what to say when that is all there is to say. */
const ASK: Record<SyncId, () => Promise<string | null>> = {
  mail: () => syncGoogle(undefined, 'gmail').then(begun),
  calendar: () => syncGoogle(undefined, 'calendar').then(begun),
  prep: () => syncPrep().then(() => null),
  sheet: () => getSheetColumns().then((r) => `Sheet: ${Object.keys(r.columns).length} columns to fill`),
  story: () => startStoryCheck().then(() => null),
  windows: async () => (post({ type: 'sweep' }), 'Sweeping all Spaces'),
}

/** Y2: the Sync page of the older layouts: when each thing last came, when it comes next, one button each. */
export default function Sync({ active, shown, onAsked }: { active: boolean; shown: number; /** The app looks at how Google's sync stands, so the other pages reload. */ onAsked: () => void }) {
  const now = useNow().getTime()
  const [data, setData] = useState<SyncSummary | null>(null)
  const [tick, setTick] = useState(0)
  const say = (e: unknown) => emit({ type: 'status', text: e instanceof Error ? e.message : String(e) })
  const again = useCallback(() => setTick((n) => n + 1), [])
  const asked = () => (again(), onAsked())

  useEffect(() => {
    if (!active) return
    let live = true
    getSync().then((s) => live && setData(s), (e: unknown) => live && say(e))
    return () => {
      live = false
    }
  }, [active, shown, tick])
  const sync = data && toSync(data, now)
  const busy = !!sync?.rows.some((r) => r.busy)
  useEffect(() => {
    if (!active || !busy) return
    const t = window.setTimeout(again, POLL_MS)
    return () => window.clearTimeout(t)
  }, [active, busy, data, again])

  const run = (...ids: SyncId[]) =>
    Promise.all(ids.map((id) => ASK[id]().then((line) => line && emit({ type: 'status', text: line }))))
      .catch(say)
      .finally(asked)
  const all = () => Promise.all([syncGoogle(), syncPrep()]).catch(say).finally(asked)
  const daily = (patch: { on?: boolean; at?: string }) => void putDaily(patch).catch(say).finally(again)

  if (!sync) return <div className="k">Loading</div>
  return (
    <div className="sync">
      <SectionHead ix="01" title="Sources" />
      {sync.rows.map((r) => (
        <div key={r.id} className="tr sync-row">
          <span>
            <b className="v">{SOURCES[r.id].name}</b> <span className="k">{SOURCES[r.id].about}</span>
          </span>
          <span className={r.ok ? 'v' : 'v sync-bad'} role="status">{lastText(r)}</span>
          <span className="k">{nextText(r.id, sync.daily, now)}</span>
          <span className="k">{usesModel(r.id) ? USES.model : USES.none}</span>
          <button className="chip" disabled={r.busy} onClick={() => void run(r.id)}>{SOURCES[r.id].verb}</button>
        </div>
      ))}
      <div className="sync-row-all">
        <button className="chip on" disabled={busy} onClick={() => void all()}>Sync everything</button>
        <span className="k">Mail, calendar and Prep notes</span>
      </div>
      <SectionHead ix="02" title="Every day" />
      <div className="sync-row-all">
        <button className={sync.daily.on ? 'chip on' : 'chip'} aria-pressed={sync.daily.on} onClick={() => daily({ on: !sync.daily.on })}>
          Daily sync: {sync.daily.on ? 'ON' : 'OFF'}
        </button>
        <select aria-label="Time of the daily sync" value={sync.daily.at} disabled={!sync.daily.on} onChange={(e) => daily({ at: e.target.value })}>
          {hours(sync.daily.at).map((h) => <option key={h} value={h}>{atText(h)}</option>)}
        </select>
        <span className="k">{sync.daily.started ? startsText(sync.daily) : `Starts ${startsText(sync.daily)}`}</span>
      </div>
    </div>
  )
}
