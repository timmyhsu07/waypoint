// Block grid: the black feature tile. Each screen has its own feature (the most important thing there); the
// rail on the right swaps in a shared panel (now playing, tokens, search, log) instead.

import type { FormEvent, ReactNode } from 'react'
import { asciiBar, parseEvent, type Screen } from '../../demo'
import { EVENTS, FREE, NOTES, NOW, PREP_HOURS, STATS, TOKENS_14D, TOKENS_TODAY_K, WEEK_DAYS, WORKSPACES, hourLabel12 } from '../../sample'
import type { Demo } from '../../useDemo'
import { durationLabel, freeLeft, linkedTodos, meterCells, nextEvent } from './helpers'
import { AddTodo, Icon, TodoRow } from './parts'
import { railItems, type PanelId } from './rail'

export function Tile({ d, panel }: { d: Demo; panel: PanelId }) {
  const screen = d.state.screen
  const item = railItems(screen).find((r) => r.id === panel) ?? railItems(screen)[0]
  return (
    <section className="bk-tile" aria-label={item.title}>
      <h2 className="bk-tile-head bk-small">{item.title}</h2>
      {panel === 'feature' ? <Feature d={d} screen={screen} /> : <Shared d={d} panel={panel} />}
    </section>
  )
}

function Feature({ d, screen }: { d: Demo; screen: Screen }) {
  switch (screen) {
    case 'map':
      return <Playing d={d} />
    case 'today':
      return <NextEvent d={d} />
    case 'workspaces':
      return <Memory d={d} />
    case 'notes':
      return <Linked d={d} />
    case 'inbox':
      return <Reply d={d} />
    case 'calendar':
      return <AddEvent d={d} />
    case 'prep':
      return <Hours />
    case 'models':
      return <Cap d={d} />
  }
}

function Shared({ d, panel }: { d: Demo; panel: PanelId }) {
  if (panel === 'playing') return <Playing d={d} />
  if (panel === 'tokens') return <Tokens d={d} />
  if (panel === 'search') return <Search d={d} />
  return <Log d={d} />
}

function Meter({ share, cells, label }: { share: number; cells: number; label: string }) {
  return (
    <div className="bk-meter" role="img" aria-label={label}>
      {meterCells(share, cells).map((c, i) => (
        <span key={i} className={c} />
      ))}
    </div>
  )
}

function Foot({ children }: { children: ReactNode }) {
  return <div className="bk-tile-foot">{children}</div>
}

// ---- shared panels

function Playing({ d }: { d: Demo }) {
  const np = d.view.nowPlaying
  return (
    <>
      <p className="bk-display" style={{ fontSize: 48 }}>
        {np.title}
      </p>
      <p className="bk-mut">
        {np.artist}, {np.album}
      </p>
      <p className="bk-ascii" aria-hidden="true">
        {asciiBar(np.progress, 18)}
      </p>
      <p className="bk-mut bk-small">
        {np.pos} of {np.length}
        {np.playing ? ', playing' : ', paused'}
      </p>
      <Foot>
        <button type="button" className="bk-btn bk-sq" aria-label="Previous track" onClick={d.prevTrack}>
          <Icon name="prev" size={18} />
        </button>
        <button type="button" className="bk-btn bk-sq" aria-label={np.playing ? 'Pause' : 'Play'} onClick={d.togglePlay}>
          <Icon name={np.playing ? 'pause' : 'play'} size={18} />
        </button>
        <button type="button" className="bk-btn bk-sq" aria-label="Next track" onClick={d.nextTrack}>
          <Icon name="next" size={18} />
        </button>
        <button type="button" className="bk-btn" onClick={d.openSpotify}>
          Open Spotify
        </button>
      </Foot>
    </>
  )
}

function Tokens({ d }: { d: Demo }) {
  const max = Math.max(...TOKENS_14D)
  return (
    <>
      <p className="bk-big">{STATS.tokensToday}</p>
      <p className="bk-mut">used today, of a {d.state.capK}K daily cap</p>
      <div className="bk-bars" role="img" aria-label={`Tokens per day, 1 to 14 December, in thousands: ${TOKENS_14D.join(', ')}`}>
        {TOKENS_14D.map((v, i) => (
          <span key={i} className={i === TOKENS_14D.length - 1 ? 'now' : ''} style={{ height: `${(v / max) * 100}%` }} />
        ))}
      </div>
      <p className="bk-mut bk-small" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
        <span>1 Dec</span>
        <span>Today</span>
      </p>
    </>
  )
}

function Search({ d }: { d: Demo }) {
  const rows = d.view.switcherRows.slice(0, 7)
  const add = d.view.switcherAdd
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (add || rows.length) d.runRow(0)
  }
  return (
    <>
      <form onSubmit={submit}>
        <input
          className="bk-input"
          style={{ width: '100%' }}
          value={d.state.query}
          onChange={(e) => d.setQuery(e.target.value)}
          placeholder="Workspaces, windows, to dos, mail"
          aria-label="Search"
        />
      </form>
      <ul style={{ marginTop: 10 }}>
        {rows.map((r) => (
          <li key={`${r.group}-${r.label}`}>
            <button type="button" className="bk-row" onClick={() => d.runRow(r.index)}>
              <span className="bk-grow">{r.label}</span>
              <span className="bk-mut bk-small">{r.group}</span>
            </button>
          </li>
        ))}
        {add && (
          <li>
            <button type="button" className="bk-row" onClick={() => d.runRow(0)}>
              <span className="bk-grow">Add a to do: {add}</span>
            </button>
          </li>
        )}
      </ul>
    </>
  )
}

function Log({ d }: { d: Demo }) {
  return (
    <ol className="bk-tile-list bk-log">
      {d.state.log.map((l, i) => (
        <li key={`${l.time}-${i}`}>
          <span className="bk-mut bk-small" style={{ width: 70, flex: 'none' }}>
            {l.time}
          </span>
          <span>
            {l.verb} {l.what}
          </span>
        </li>
      ))}
    </ol>
  )
}

// ---- features

function NextEvent({ d }: { d: Demo }) {
  const today = [...EVENTS, ...d.state.addedEvents.filter((e) => e.day === 0)]
  const ev = nextEvent(today, NOW.hour)
  if (!ev) return <p className="bk-display" style={{ fontSize: 28 }}>Nothing else today</p>
  const wsIndex = WORKSPACES.findIndex((w) => w.id === ev.ws)
  return (
    <>
      <p className="bk-big">{hourLabel12(ev.start)}</p>
      <p className="bk-display" style={{ fontSize: 28, marginTop: 10 }}>
        {ev.title}
      </p>
      <p className="bk-mut" style={{ marginTop: 6 }}>
        Until {hourLabel12(ev.end)}, in {durationLabel(ev.start - NOW.hour)}
      </p>
      <Foot>
        <div style={{ marginRight: 'auto' }}>
          <p className="bk-mut bk-small">Free time before it</p>
          <p className="bk-display" style={{ fontSize: 24 }}>
            {durationLabel(freeLeft(FREE, NOW.hour))}
          </p>
        </div>
        {wsIndex >= 0 && (
          <button type="button" className="bk-btn" onClick={() => d.openWorkspace(wsIndex)}>
            Open {WORKSPACES[wsIndex].name}
          </button>
        )}
      </Foot>
    </>
  )
}

function Memory({ d }: { d: Demo }) {
  const ws = d.view.workspace
  const hot = ws.memShare >= 0.9
  const liveGb = ws.windows.filter((w) => w.mode === 'live').reduce((s, w) => s + w.memGb, 0)
  return (
    <>
      <p className="bk-big">{ws.memGb.toFixed(1)} GB</p>
      <p className="bk-mut" style={{ marginTop: 8 }}>
        of the 2 GB budget for {ws.name}
        {hot && (
          <>
            {' '}
            <span className="bk-chip">Near the budget</span>
          </>
        )}
      </p>
      <Meter share={ws.memShare} cells={20} label={`${Math.round(ws.memShare * 100)}% of the budget`} />
      <ul className="bk-tile-list" style={{ marginTop: 8 }}>
        {ws.windows.map((w) => (
          <li key={w.index}>
            <span>{w.title}</span>
            <span className="bk-mut bk-small">{w.mode === 'live' ? 'Live' : 'Asleep'}</span>
            <span>{w.memGb.toFixed(2)} GB</span>
          </li>
        ))}
      </ul>
      <Foot>
        <p className="bk-mut bk-small">
          Live windows use {liveGb.toFixed(2)} GB. All workspaces: {STATS.memoryGb.toFixed(1)} GB.
        </p>
      </Foot>
    </>
  )
}

function Linked({ d }: { d: Demo }) {
  const note = d.view.note
  const list = linkedTodos(note, d.view.todos)
  return (
    <>
      <p className="bk-mut" style={{ marginTop: -8, marginBottom: 10 }}>
        From {note.title}
      </p>
      {list.length ? (
        <ul>
          {list.map((t) => (
            <TodoRow key={t.id} t={t} d={d} />
          ))}
        </ul>
      ) : (
        <p className="bk-mut">No to dos link here yet.</p>
      )}
      <div style={{ marginTop: 'auto', paddingTop: 12 }}>
        <AddTodo d={d} placeholder={NOTES.indexOf(note) === 0 ? 'Title fri 90m !' : `Title #${note.folder.toLowerCase()} fri`} />
      </div>
    </>
  )
}

function Reply({ d }: { d: Demo }) {
  const m = d.view.mail
  return (
    <>
      <p className="bk-display" style={{ fontSize: 24 }}>
        To {m.from}
      </p>
      <p className="bk-mut" style={{ marginBottom: 14 }}>
        Re: {m.subject}
      </p>
      <textarea
        className="bk-input"
        rows={6}
        value={m.draft}
        onChange={(e) => d.setDraft(m.id, e.target.value)}
        aria-label={`Reply to ${m.from}`}
        placeholder="Write a reply"
      />
      <Foot>
        <button type="button" className="bk-btn bk-primary" onClick={d.saveDraft}>
          Save draft
        </button>
        <p className="bk-mut bk-small" style={{ flexBasis: '100%' }}>
          {m.saved ? 'Saved to Gmail as a draft. Not sent.' : 'Saves to Gmail as a draft. Waypoint never sends mail.'}
        </p>
      </Foot>
    </>
  )
}

function AddEvent({ d }: { d: Demo }) {
  const ev = parseEvent(d.state.eventText)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    d.addEvent()
  }
  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <label className="bk-mut bk-small" htmlFor="bk-event">
        Say it in plain words
      </label>
      <textarea
        id="bk-event"
        className="bk-input"
        rows={3}
        style={{ marginTop: 6 }}
        value={d.state.eventText}
        onChange={(e) => d.setEventText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            d.addEvent()
          }
        }}
        placeholder="Lunch with lab Friday 12:30"
      />
      <div style={{ marginTop: 18 }} aria-live="polite">
        {ev ? (
          <>
            <p className="bk-display" style={{ fontSize: 22 }}>
              {ev.title}
            </p>
            <p className="bk-mut">
              {WEEK_DAYS[ev.day]}, {hourLabel12(ev.start)} to {hourLabel12(ev.end)}
            </p>
          </>
        ) : (
          <p className="bk-mut">Add a day and a time, like &ldquo;Friday 12:30&rdquo;.</p>
        )}
      </div>
      <Foot>
        <button type="submit" className="bk-btn bk-primary">
          Add to week
        </button>
      </Foot>
    </form>
  )
}

function Hours() {
  const share = PREP_HOURS.done / PREP_HOURS.target
  return (
    <>
      <p>
        <span className="bk-big" style={{ fontSize: 96 }}>
          {PREP_HOURS.done}
        </span>
        <span className="bk-display" style={{ fontSize: 22 }}>
          {' '}
          of {PREP_HOURS.target} h
        </span>
      </p>
      <Meter share={share} cells={PREP_HOURS.target} label={`${PREP_HOURS.done} of ${PREP_HOURS.target} hours`} />
      <p className="bk-mut">{PREP_HOURS.target - PREP_HOURS.done} h to go this week</p>
      <Foot>
        <div>
          <p className="bk-mut bk-small">Next mock interview</p>
          <p className="bk-display" style={{ fontSize: 24 }}>
            {PREP_HOURS.nextMock}
          </p>
        </div>
      </Foot>
    </>
  )
}

function Cap({ d }: { d: Demo }) {
  const share = TOKENS_TODAY_K / d.state.capK
  return (
    <>
      <p className="bk-big" style={{ fontSize: 96 }}>
        {d.state.capK}K
      </p>
      <p className="bk-mut" style={{ marginTop: 8 }}>
        tokens a day across every job
      </p>
      <Meter share={share} cells={20} label={`${TOKENS_TODAY_K}K of ${d.state.capK}K used today`} />
      <p>
        {TOKENS_TODAY_K}K used today{share >= 0.8 && <> <span className="bk-chip">Near the cap</span></>}
      </p>
      <Foot>
        <button type="button" className="bk-btn" onClick={d.capDown} aria-label="Lower the cap by 10K">
          &minus; 10K
        </button>
        <button type="button" className="bk-btn" onClick={d.capUp} aria-label="Raise the cap by 10K">
          + 10K
        </button>
      </Foot>
    </>
  )
}
