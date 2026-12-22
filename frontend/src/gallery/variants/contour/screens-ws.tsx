// Contour: Workspaces (one summit from above: a band of rings per window, saved tabs as dotted rings outside)
// and Notes (plain: a tree, the page, and its links).

import { useBoxLine } from '../../../styles/drafts'
import { useEffect, useRef, useState } from 'react'
import { liveGb } from './helpers'
import { places } from './layout'
import { Choice, Gauge, Label, TodoRow } from './parts'
import { SummitRings } from './profiles'
import { WsBoard } from './screens-board'
import { ChromeFacts, Internships, LeftOff, NewWorkspace, RenameDelete, SavedTabs, WsNotes } from './ws-parts'
import type { ScreenProps } from './screens'

export function WorkspacesScreen({ d, o }: ScreenProps) {
  const [board, setBoard] = useState(false)
  return (
    <div className="ct-ws-frame">
      <div className="ct-ws-mode">
        <Choice label="Workspaces view" value={board ? 'board' : 'summit'} options={[['summit', 'Summit'], ['board', 'Board']]} onChange={(m) => setBoard(m === 'board')} />
      </div>
      {board ? <WsBoard d={d} embed={o.embed} /> : <SummitView d={d} o={o} />}
    </div>
  )
}

function SummitView({ d, o }: ScreenProps) {
  const v = d.view
  const w = v.workspace
  const live = liveGb(w.windows)
  const asleep = Math.round((w.windows.reduce((s, x) => s + x.memGb, 0) - live) * 100) / 100
  const [closing, setClosing] = useState(false)
  const [note, setNote] = useBoxLine(d, 'close', w.id)
  const noteRef = useRef<HTMLInputElement | null>(null)
  const seed = places(false).find((p) => p.id === w.id)?.seed ?? 1

  useEffect(() => {
    if (closing) noteRef.current?.focus()
  }, [closing])

  const tabsLive = v.tabs.filter((t) => t.mode === 'live').length
  const tabsSleep = v.tabs.filter((t) => t.mode === 'sleep').length
  const tabsClose = v.tabs.filter((t) => t.mode === 'close').length

  return (
    <div className="ct-cols ct-ws">
      <aside className="ct-side ct-left" aria-label="Workspaces and saved tabs">
        <Label as="h2" aside={`${v.workspaces.filter((x) => x.state !== 'Asleep').length} of ${v.workspaces.length} awake`}>
          Workspaces
        </Label>
        <ul className="ct-wslist" aria-label="Workspaces">
          {v.workspaces.map((x, i) => (
            <li key={x.id}>
              <button type="button" className="ct-wsrow" aria-current={x.id === w.id ? 'true' : undefined} data-ws={x.id} onClick={() => d.selectWorkspace(i)}>
                <span className="ct-wsrow-name">{x.name}</span>
                <span className="ct-state" data-state={x.state}>
                  {x.state}
                </span>
                <span className="ct-wsrow-meta ct-num">
                  {x.live} of {x.windows.length} live, {x.memGb.toFixed(1)} GB
                </span>
              </button>
            </li>
          ))}
        </ul>

        <NewWorkspace d={d} />
        <SavedTabs d={d} id={w.id} />
      </aside>

      <section className="ct-center ct-ws-center" aria-label={w.name}>
        {o.narrow ? (
          <div className="ct-ws-pick" role="group" aria-label="Workspace">
            {v.workspaces.map((x, i) => (
              <button key={x.id} type="button" aria-pressed={x.id === w.id} data-ws={x.id} onClick={() => d.selectWorkspace(i)}>
                {x.name}
              </button>
            ))}
          </div>
        ) : null}
        <div className="ct-ws-head">
          <h2 className="ct-display ct-ws-name" data-ws={w.id}>
            {w.name}
          </h2>
          <p className="ct-serif">{w.sub}</p>
          <p className="ct-meta">
            <span className="ct-state" data-state={w.state}>
              {w.state}
            </span>
            : {w.live} of {w.windows.length} windows live
          </p>
        </div>

        <SummitRings windows={w.windows} tabs={v.tabs} interval={o.interval} seed={seed} narrow={o.narrow} liveGb={live} onFlip={(i) => d.flipWindow(w.id, i)} />
        <p className="ct-legend-line ct-meta">
          Each band is a window, as wide as its memory; solid is live, dashed asleep. Dotted rings: {tabsLive} tab{tabsLive === 1 ? '' : 's'} kept live, {tabsSleep} to sleep, {tabsClose} to close.
        </p>

        {o.narrow ? (
          <ul className="ct-winlist" aria-label="Windows">
            {w.windows.map((win) => (
              <li key={win.title}>
                <button type="button" className="ct-winrow" aria-pressed={win.mode === 'live'} onClick={() => d.flipWindow(w.id, win.index)}>
                  <span className="ct-dot" aria-hidden="true" />
                  <span className="ct-winrow-name">{win.title}</span>
                  <span className="ct-meta">
                    {win.app}, {win.estimated && '≈'}{win.memGb.toFixed(2)} GB
                  </span>
                  <span className="ct-state">{win.mode === 'live' ? 'Live' : 'Asleep'}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="ct-mem">
          {w.windows.some(win => win.estimated) && <span className="ct-meta">Includes estimates for missing window readings.</span>}
          <Gauge
            value={live}
            outline={asleep}
            max={d.state.data.memBudgetGb}
            cells={20}
            label={`Memory: ${live.toFixed(2)} GB live of the ${d.state.data.memBudgetGb} GB budget`}
            ticks={[0, 0.25, 0.5, 0.75, 1].map((f) => ({ at: f * d.state.data.memBudgetGb, text: f === 1 ? `${d.state.data.memBudgetGb} GB` : String(Math.round(f * d.state.data.memBudgetGb * 100) / 100) }))}
          />
          <p className="ct-mem-text">
            <span className="ct-stat">{live.toFixed(2)} GB</span> live, <span className="ct-num">{asleep.toFixed(2)} GB</span> asleep, of the {d.state.data.memBudgetGb} GB budget
          </p>
        </div>

        <div className="ct-actions">
          <button type="button" className="ct-btn is-primary" onClick={d.openAll}>
            Open all
          </button>
          <button type="button" className="ct-btn" aria-expanded={closing} onClick={() => setClosing((c) => !c)}>
            Close…
          </button>
          <button type="button" className="ct-btn" onClick={d.saveTabs}>
            Save tabs
          </button>
          <button type="button" className="ct-btn" onClick={d.addLastWindow}>
            Add last window
          </button>
          <button type="button" className="ct-btn" onClick={d.fileHere}>
            File front window here
          </button>
        </div>
        {closing ? (
          <form
            className="ct-close"
            onSubmit={(e) => {
              e.preventDefault()
              d.closeWorkspace(note)
              setNote('')
              setClosing(false)
            }}
          >
            <label className="ct-field">
              <span className="ct-meta">One line on where you stopped</span>
              <input ref={noteRef} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Seed 2 drifts after epoch 40" autoComplete="off" />
            </label>
            <p className="ct-hint">
              Saves the Chrome window, then closes {tabsClose}, sleeps {tabsSleep} and keeps {tabsLive} of its tabs live, and sleeps its windows.
            </p>
            <div className="ct-actions">
              <button type="submit" className="ct-btn is-primary">
                Close {w.name}
              </button>
              <button type="button" className="ct-btn" onClick={() => setClosing(false)}>
                Cancel
              </button>
            </div>
          </form>
        ) : null}
        <LeftOff d={d} id={w.id} />
        <ChromeFacts id={w.id} />
        <RenameDelete d={d} id={w.id} name={w.name} fixed />
      </section>

      <aside className="ct-side ct-right" aria-label={`${w.name} to dos and links`}>
        <Label as="h2" aside={`${w.todos.filter((t) => !t.done).length} open`}>
          To do here
        </Label>
        {w.todos.length ? (
          <ul className="ct-todos">
            {w.todos.map((t) => (
              <TodoRow key={t.id} t={t} d={d} showWs={false} />
            ))}
          </ul>
        ) : (
          <p className="ct-quiet">Nothing to do here.</p>
        )}
        <Label as="h2">Links</Label>
        <ul className="ct-rows">
          {(d.state.data.wsLinks[w.id] ?? []).map((l) => (
            <li key={l.label} className="ct-row">
              <span className="ct-row-main">{l.label}</span>
              <span className="ct-row-meta">{l.site}</span>
            </li>
          ))}
        </ul>
        <WsNotes d={d} id={w.id} />
        {w.id === 'internships' ? <Internships d={d} /> : null}
      </aside>
    </div>
  )
}

