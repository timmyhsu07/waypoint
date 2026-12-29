// Sync (build 0.19, Y2): everything that comes from elsewhere, in one place: when each came last, when it comes next and
// what it uses, one button each. The other pages only say when theirs last came. Code terminal shows it as sync.yml.

import { useState, type CSSProperties, type ReactNode } from 'react'
import { Row } from '../control/Dock'
import type { Skin } from '../control/model'
import { atText, hours, lastText, nextText, SOURCES, startsText, USES, usesModel, type SyncRow } from '../kit/sync'
import type { Demo } from '../useDemo'
import { Btn, Cap, Line } from './parts'
import type { Nav } from './model'
import { toneVars } from './tones'
import './nav.css'
import './sync.css'

export function SyncPage({ skin, theme, d, nav }: { skin: Skin; theme: string; d: Demo; nav: Nav }) {
  const { rows, daily, connected, sheet } = d.view.sync
  const now = d.state.data.now
  const [shut, setShut] = useState<string[]>([])
  const file = skin === 'code'
  const part = (id: string, title: string, body: ReactNode) => (
    <section className="cx-group" data-part={id} aria-label={title}>
      <h3>
        {file ? (
          <button type="button" aria-expanded={!shut.includes(id)} onClick={() => setShut((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))}>
            <span className="nv-fold" aria-hidden="true">{shut.includes(id) ? '▸ ' : '▾ '}</span>
            {title.replace(/ /g, '_')}:
          </button>
        ) : <span>{title}</span>}
      </h3>
      {!(file && shut.includes(id)) && body}
    </section>
  )
  const button = (r: SyncRow) => {
    if (!connected && (r.id === 'mail' || r.id === 'calendar')) return <Btn onClick={nav.openSettings}>Connect</Btn>
    if (r.id === 'sheet' && sheet !== 'linked') return <Btn onClick={nav.openSettings}>{sheet === 'none' ? 'Link' : 'Allow'}</Btn>
    return <Btn disabled={r.busy} onClick={() => d.syncOne(r.id)}>{SOURCES[r.id].verb}</Btn>
  }
  const anyBusy = rows.some((r) => r.busy && !usesModel(r.id))
  const all = <button type="button" className="cx-btn sy-all" disabled={!rows.length || anyBusy} onClick={d.syncAll} title="Mail, calendar and Prep notes. The story, the sheet and the windows have their own button">Sync everything</button>

  return (
    <div className="cx nv-page sy" data-skin={skin} style={toneVars(theme) as CSSProperties}>
      <header className="sy-top">
        <h1>Sync</h1>
        <p>{file ? '# every' : 'Every'} sync in one place. The other pages only say when it last ran.</p>
        {all}
      </header>
      <div className="nv-list">
        {part('sources', 'Sources', (
          <div className="sy-wrap">
            <table className="sy-t">
              <thead>
                <tr><th>What</th><th>Last</th><th>Next</th><th>Uses</th><th aria-label="Now" /></tr>
              </thead>
              <tbody>
                {!rows.length && <tr><td colSpan={5}>{d.loads?.status === 'failed' ? "Couldn't load it. Try again in a minute" : 'Loading'}</td></tr>}
                {rows.map((r) => (
                  <tr key={r.id} data-bad={!r.ok || undefined} data-busy={r.busy || undefined}>
                    <th scope="row">{SOURCES[r.id].name}<small>{SOURCES[r.id].about}</small></th>
                    <td className="sy-last" role="status">{lastText(r)}</td>
                    <td>{nextText(r.id, daily, now)}</td>
                    <td className="sy-uses" data-model={usesModel(r.id) || undefined}>{usesModel(r.id) ? USES.model : USES.none}</td>
                    <td className="nv-do">{button(r)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
        <div className="sy-two">
          {part('daily', 'Every day', (
            <>
              <div><Row skin={skin} f={{ id: 'daily', label: 'On', hint: 'Mail, calendar and Prep notes', on: daily.on, flip: () => d.setDaily({ on: !daily.on }) }} /></div>
              <div>
                <Line name="At" hint="Asleep then? It syncs when the Mac wakes">
                  <select aria-label="Time of the daily sync" value={daily.at} disabled={!daily.on} onChange={(e) => d.setDaily({ at: e.target.value })}>
                    {hours(daily.at).map((h) => <option key={h} value={h}>{atText(h)}</option>)}
                  </select>
                </Line>
              </div>
              <div><Line name="Starts" hint={daily.started ? 'New mail shows after a sync, not all day long' : 'Until then mail and calendar sync every 3 minutes'}>{startsText(daily)}</Line></div>
            </>
          ))}
          {part('tokens', 'Tokens', (
            <>
              <div><Line name="Used today" hint="By everything in Waypoint">{d.view.tokensTodayK}K</Line></div>
              <div><Line name="Daily limit" hint="Waypoint calls no model after this"><Cap d={d} /></Line></div>
              <div><Line name="Uses a model" hint="Only when you press Check, and only for frames it has not read">Internship story</Line></div>
            </>
          ))}
        </div>
      </div>
    </div>
  )
}
