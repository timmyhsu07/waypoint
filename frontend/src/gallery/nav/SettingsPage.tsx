// Settings (build 0.15): everything that can be set, in one list with a filter. A row that belongs to a page (a job's
// models) opens that page; the rest works here, through the same calls and the same saved keys as before.

import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { PageTools } from '../../styles/pageTools'
import { Colors, Designs, Pick, Row, useTipsRow } from '../control/Dock'
import { PageZoom, PopupZoom } from '../control/Zoom'
import type { ControlModel, Flip, Skin } from '../control/model'
import { SCREENS } from '../demo'
import { DEFAULT_VAULT } from '../../live/hubMore'
import { useSheet, useVault } from '../kit/liveMore'
import { readTreeView, saveTreeView } from '../kit/noteTree'
import { setFrames, setOldNotes, setPopupLook, usePrefs } from '../../prefs'
import { saveAutoDate, useAutoDate } from '../../notes/newpage'
import { PopupPreview } from '../../popup/PopupPreview'
import { PopupColor } from '../../popup/ColorSelect'
import { LOOKS, MATCH, type LookPick } from '../../popup/looks'
import type { Demo } from '../useDemo'
import { keepOpen, type Nav } from './model'
import { CallAccount, testOf, TestAccount } from '../kit/TestAccount'
import { Ask, Btn, Cap, Change, Line, Sure } from './parts'
import { toneVars } from './tones'
import './nav.css'

/** A model ("anthropic:claude-haiku-5-5"), in plain words. A name not known here is shown as it is. */
const FROM: Record<string, string> = { claude: 'Claude Pro', anthropic: 'API', chatgpt: 'ChatGPT', gemini: 'Gemini', ollama: 'Ollama' }
export function plainModel(id: string): string {
  const [from, name] = id.split(':')
  if (!name || !FROM[from]) return id
  if (name === 'default') return FROM[from]
  const words = name.replace(/^claude-/, '').replace(/-(\d+)-(\d+)$/, ' $1.$2').replace(/-/g, ' ')
  return `${words[0].toUpperCase()}${words.slice(1)} (${FROM[from]})`
}

/** Switches that change the Map alone. */
const ON_MAP = ['todos_on_map']

type Entry = { name: string; hint: string; node: ReactNode; wide?: boolean }
type Section = { id: string; label: string; about: string; rows: Entry[] }

export function SettingsPage({ m, skin, d, nav, art }: { m: ControlModel; skin: Skin; d: Demo; nav: Nav; /** The design's own picture, under the sections. */ art?: ReactNode }) {
  const [find, setFind] = useState('')
  /** Code shows the page as a file, whose parts close like the ones of today.md. */
  const [shut, setShut] = useState<string[]>([])
  const file = skin === 'code'
  const [byDate, setByDate] = useState(() => readTreeView() === 'dates')
  const autoDate = useAutoDate()
  const tips = useTipsRow()
  const { frames, oldNotes, popupLook } = usePrefs()
  const removed = d.state.data.removed ?? []
  const page = useRef<HTMLDivElement>(null)
  const v = d.view
  const key = v.accounts.some((a) => /api/i.test(a.name) && a.connected)
  const more = d.hub?.more
  const google = v.status.find((x) => x.name === 'Google sync')
  // Connected with a failed sync is still connected; null until the status was read.
  const signedIn = google ? google.detail !== 'Not connected' : null
  const googleHint = !google ? 'Mail and calendar, read only' : `Read only. ${signedIn && !google.ok ? 'Connected. The last sync failed' : google.detail}`
  const sheet = useSheet(d)
  const vault = useVault(d) ?? (d.live ? null : DEFAULT_VAULT)
  const linked = !d.live || !!sheet?.linked

  const flips = (fs: Flip[]): Entry[] => fs.map((f) => ({ name: f.label, hint: f.hint, node: <Row f={f} skin={skin} /> }))
  const line = (name: string, hint: string, node: ReactNode): Entry => ({ name, hint, node: <Line name={name} hint={hint}>{node}</Line> })

  const sections: Section[] = [
    {
      id: 'look', label: 'Look', about: 'Design, color and size',
      rows: [
        { name: 'Design', hint: 'Code Night City Terminal wireframe cyber', node: <Designs m={m} small onPick={() => keepOpen('settings')} />, wide: true },
        { name: 'Color', hint: 'theme Orbital Mono', node: <Colors m={m} />, wide: true },
        line('Zoom', 'The size of everything. Cmd + and −', <PageZoom />),
        { name: 'Popup', hint: 'Ctrl Option Space preview', node: <PopupPreview style={m.style} theme={m.theme} />, wide: true },
        { name: 'Popup look', hint: 'Ctrl Option Space boxes columns list', node: <Pick c={{ id: 'popupLook', label: 'Popup look', hint: LOOKS.find((l) => l.id === popupLook)?.about ?? 'List in Code, Columns in Night City, Boxes in Terminal', value: popupLook, of: [{ id: MATCH, label: 'Match design' }, ...LOOKS], pick: (id) => setPopupLook(id as LookPick) }} /> },
        line('Popup color', 'Match with theme: always the color above', <PopupColor />),
        line('Popup zoom', 'Ctrl Option Space. Same keys, in the popup', <PopupZoom />),
        ...flips([tips]),
        ...m.choices.map((c) => ({ name: c.label, hint: c.hint, node: <Pick c={c} /> })),
        ...flips(m.screen.filter((f) => !ON_MAP.includes(f.id))),
      ],
    },
    { id: 'map', label: 'Map', about: 'Panels beside the map', rows: [...flips([...m.panels, ...m.screen.filter((f) => ON_MAP.includes(f.id))]), line('Moved boxes', 'On the Map and the Workspaces board', <Btn disabled={!m.moved} onClick={m.putBack}>{m.moved ? 'Put back' : 'In place'}</Btn>)] },
    {
      id: 'accounts', label: 'Accounts', about: 'What Waypoint is signed in to',
      rows: [
        line('Google', googleHint, (
          <>
            {signedIn && (!d.live || more) && <Sure verb="Disconnect" ask="Mail and calendar stop syncing. Disconnect?" yes="Disconnect it" onYes={() => void (more ? more.disconnectGoogle() : d.doAct('Disconnected', 'Google'))} />}
            {signedIn === false && (!d.live || more) && <Btn onClick={() => void (more ? more.connectGoogle() : d.doAct('Opened', 'the Google sign-in'))}>Connect</Btn>}
          </>
        )),
        line('Sync', 'Mail, calendar, Prep notes and the rest, on a page of their own', <Btn onClick={nav.openSync}>Open Sync</Btn>),
        ...(!d.live || more ? [line('Internships sheet', linked ? 'Linked. Add writes a new internship here' : 'Not linked. Add needs it', (
          <Ask verb={linked ? 'Change link' : 'Link'} label="Google Sheet link" onSave={(url) => (more ? more.linkSheet(url) : d.doAct('Linked', 'the internship Sheet'))} />
        ))] : []),
        ...v.accounts.map((a) => line(a.name, testOf(d, a.name)?.says ?? (a.note || (a.connected ? 'Connected' : 'Not connected')), <><CallAccount d={d} name={a.name} className="cx-btn" /><TestAccount d={d} name={a.name} className="cx-btn" /></>)),
        line('Anthropic API key', key ? 'Saved in the Keychain, never shown' : 'Not saved. Kept in the Keychain', key ? <Sure verb="Remove" ask="Remove the key?" yes="Remove it" onYes={d.removeKey} /> : <Ask verb="Paste key" label="Anthropic API key" secret onSave={(k) => d.saveKey(d.live ? k : true)} />),
      ],
    },
    {
      id: 'models', label: 'Models', about: 'Which model does which job',
      rows: [
        line('Daily token cap', `${v.tokensTodayK}K used today`, <Cap d={d} />),
        ...v.jobs.map((j) => line(j.job, [...j.models, ...(j.fallback ? [j.fallback] : [])].map(plainModel).join(', then '), <Btn onClick={() => nav.go('models')}>Open</Btn>)),
        line('Runs and cooldowns', 'What each model did today', <Btn onClick={() => nav.go('models')}>Open Models</Btn>),
      ],
    },
    {
      id: 'notes', label: 'Notes and Prep', about: 'Folders and Obsidian',
      rows: [
        ...flips([{ id: 'byDate', label: 'Folders by date', hint: 'Year, month and week. Off: by workspace', on: byDate, flip: () => (setByDate(!byDate), saveTreeView(byDate ? 'workspaces' : 'dates')) },
          { id: 'autoDate', label: 'Date new pages', hint: 'A new page in a workspace starts with its date', on: autoDate, flip: () => saveAutoDate(!autoDate) }]),
        line('Obsidian notes', vault ? `${vault.vault} › ${vault.folder}` : 'The vault and the folder with your problem notes', vault && (
          <Change
            fields={[{ label: 'Obsidian vault', value: vault.vault, max: 500 }, { label: 'Folder with the problem notes', value: vault.folder, max: 200 }]}
            onSave={async ([v2, folder]) => (more ? more.setVault(v2, folder) : (d.doAct('Saved', 'the Obsidian folder'), null))}
          />
        )),
        line('Mark done in Obsidian', d.state.writeBack ? 'On. A sync writes status: done in solved notes' : 'Off. Waypoint only reads the notes', d.state.writeBack
          ? <Btn onClick={() => d.setWriteBack(false)}>Turn off</Btn>
          : <Sure verb="Turn on" ask="Let a sync change your notes?" yes="Turn it on" onYes={() => d.setWriteBack(true)} />),
      ],
    },
    {
      id: 'calendar', label: 'Calendar', about: 'Events you removed',
      rows: [
        line('Removed events', removed.length ? `${removed.length} hidden in Waypoint. Google keeps every one` : 'None. A removed event is hidden here, and Google keeps it', <Btn onClick={() => nav.go('calendar')}>Open Calendar</Btn>),
        ...removed.map((x) => line(x.title, x.every ? 'Every one of a repeating event' : `Only the one on ${x.when}`, <Btn onClick={() => void d.putBackEvent(x.id)}>Put back</Btn>)),
      ],
    },
    {
      id: 'keys', label: 'Keys', about: 'Shortcuts worth knowing',
      rows: ([['Switcher', 'Jump to any window, from any app', 'Ctrl Option Space'], ['Search', 'Find a page, to do, mail or note', 'Cmd K'], ['Pages', 'Home, Work, Plan, Prep. Again: its other page', 'Cmd 1 to 4'], ['Settings', 'This page', 'Cmd ,'], ['Zoom', 'The whole page, in any design. Cmd 0 goes back', 'Cmd + and −'], ['Add', 'The page’s add field', 'A']] as const).map(([a, b, k]) => line(a, b, <kbd>{k}</kbd>)),
    },
    {
      id: 'dev', label: 'Dev settings', about: 'Old pages and tests',
      rows: flips([{ id: 'oldNotes', label: 'Old notes', hint: 'The page with folders and links, beside Notes', on: oldNotes, flip: () => setOldNotes(!oldNotes) },
        { id: 'frames', label: 'Frame counter', hint: 'Drawings a second, at the bottom right', on: frames, flip: () => setFrames(!frames) }]),
    },
  ]
  const words = find.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const shown = sections.map((s) => ({ ...s, rows: s.rows.filter((r) => words.every((w) => `${s.label} ${r.name} ${r.hint}`.toLowerCase().includes(w))) })).filter((s) => s.rows.length)
  const count = useMemo(() => shown.reduce((n, s) => n + s.rows.length, 0), [shown])
  const jump = (id: string) => {
    setShut((l) => l.filter((x) => x !== id))
    page.current?.querySelector(`#set-${id}`)?.scrollIntoView({ block: 'start' })
  }

  return (
    <div className="cx nv-page" data-skin={skin} style={toneVars(m.theme) as CSSProperties}>
      <aside>
        <h1>Settings</h1>
        <input type="search" aria-label="Find a setting" placeholder="Find a setting" value={find} onChange={(e) => setFind(e.target.value)} />
        <nav aria-label="Settings sections">
          {sections.map((s) => {
            const n = shown.find((x) => x.id === s.id)?.rows.length ?? 0
            return (
              <button key={s.id} type="button" disabled={!n} onClick={() => jump(s.id)}>
                <span>{s.label}</span>
                <small>{s.about}</small>
                <em>{n}</em>
              </button>
            )
          })}
        </nav>
        <div className="nv-side-do">
          <Btn onClick={nav.openLook}>Change the look on a page</Btn>
          <Btn onClick={m.reset} disabled={m.isDefault}>Reset the look</Btn>
          <PageTools className="cx-btn" page={SCREENS.find((x) => x.id === nav.screen)?.label} />
        </div>
        {art}
      </aside>
      <div className="nv-list" ref={page}>
        {!count && <p className="cx-hint">No setting matches “{find}”.</p>}
        {shown.map((s) => (
          <section key={s.id} id={`set-${s.id}`} className="cx-group">
            <h3>
              {file ? (
                <button type="button" aria-expanded={!shut.includes(s.id) || !!words.length} onClick={() => setShut((l) => (l.includes(s.id) ? l.filter((x) => x !== s.id) : [...l, s.id]))}>
                  <span className="nv-fold" aria-hidden="true">{shut.includes(s.id) && !words.length ? '▸ ' : '▾ '}</span>"{s.label}": {'{'}
                  {shut.includes(s.id) && !words.length && <span className="nv-shut"> ⋯ {s.rows.length} settings {'}'}</span>}
                </button>
              ) : <span>{s.label}</span>}
            </h3>
            {!(file && shut.includes(s.id) && !words.length) && s.rows.map((r, i) => (
              r.wide ? (
                <div key={`${r.name} ${i}`} className="nv-wide">
                  <span className="cx-name">{r.name}</span>
                  {r.node}
                </div>
              ) : <div key={`${r.name} ${i}`}>{r.node}</div>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}
