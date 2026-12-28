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
import { saveAutoDate, useAutoDate } from '../../notes/newpage'
import type { Demo } from '../useDemo'
import { keepOpen, type Nav } from './model'
import { toneVars } from './tones'
import './nav.css'

/** What a job is, and a model ("anthropic:claude-haiku-5-5"), in plain words. A name not known here is shown as it is. */
const JOBS: Record<string, string> = { triage: 'Email labels', parse_event: 'Read an event line', shutdown: 'Shutdown note', draft_reply: 'Draft a reply', chat: 'Chat', story_internships: 'zero2sudo check', test: 'Account test' }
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

const Btn = ({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) => (
  <button type="button" className="cx-btn" disabled={disabled} onClick={onClick}>
    {children}
  </button>
)

/** A button that opens one text field. A secret is typed hidden, and the field empties once it is handed over. */
function Ask({ verb, label, secret, onSave }: { verb: string; label: string; secret?: boolean; onSave: (text: string) => unknown }) {
  const [open, setOpen] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  if (!open) return <Btn onClick={() => setOpen(true)}>{verb}</Btn>
  return (
    <form
      className="nv-ask"
      onSubmit={(e) => {
        e.preventDefault()
        const text = field.current?.value.trim()
        if (!text) return
        if (field.current) field.current.value = ''
        setOpen(false)
        onSave(text)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
    >
      <input ref={field} type={secret ? 'password' : 'text'} aria-label={label} placeholder={label} autoComplete="off" spellCheck={false} autoFocus />
      <button type="submit" className="cx-btn">Save</button>
      <Btn onClick={() => setOpen(false)}>Cancel</Btn>
    </form>
  )
}

/** A button that opens fields holding what is set now. A refusal keeps them open, with the reason under them. */
function Change({ fields, onSave }: { fields: { label: string; value: string; max: number }[]; onSave: (texts: string[]) => Promise<string | null> }) {
  const [open, setOpen] = useState(false)
  const [why, setWhy] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const shut = () => (setOpen(false), setWhy(null))
  if (!open) return <Btn onClick={() => setOpen(true)}>Change</Btn>
  return (
    <form
      ref={form}
      className="nv-ask"
      onSubmit={(e) => {
        e.preventDefault()
        const texts = [...(form.current?.querySelectorAll('input') ?? [])].map((i) => i.value.trim())
        if (busy || texts.some((t) => !t)) return
        setBusy(true)
        void onSave(texts).then((no) => (setBusy(false), no ? setWhy(no) : shut()))
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') shut()
      }}
    >
      {fields.map((f, i) => <input key={f.label} type="text" aria-label={f.label} title={f.label} defaultValue={f.value} maxLength={f.max} autoComplete="off" spellCheck={false} autoFocus={i === 0} />)}
      <button type="submit" className="cx-btn" disabled={busy}>Save</button>
      <Btn onClick={shut}>Cancel</Btn>
      {why && <p className="nv-why" role="alert">{why}</p>}
    </form>
  )
}

/** A button that asks once more before it does anything. */
function Sure({ verb, ask, yes, onYes }: { verb: string; ask: string; yes: string; onYes: () => void }) {
  const [open, setOpen] = useState(false)
  if (!open) return <Btn onClick={() => setOpen(true)}>{verb}</Btn>
  return (
    <span className="nv-ask">
      <span>{ask}</span>
      <Btn onClick={() => (setOpen(false), onYes())}>{yes}</Btn>
      <Btn onClick={() => setOpen(false)}>Cancel</Btn>
    </span>
  )
}

export function SettingsPage({ m, skin, d, nav, art }: { m: ControlModel; skin: Skin; d: Demo; nav: Nav; /** The design's own picture, under the sections. */ art?: ReactNode }) {
  const [find, setFind] = useState('')
  /** Code terminal shows the page as a file, whose parts close like the ones of today.md. */
  const [shut, setShut] = useState<string[]>([])
  const file = skin === 'code'
  const [byDate, setByDate] = useState(() => readTreeView() === 'dates')
  const autoDate = useAutoDate()
  const tips = useTipsRow()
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
  const line = (name: string, hint: string, node: ReactNode): Entry => ({
    name, hint, node: (
      <div className="cx-row nv-line">
        <span className="cx-name">{name}</span>
        <span className="cx-hint" title={hint}>{hint}</span>
        <span className="nv-do">{node}</span>
      </div>
    ),
  })

  const sections: Section[] = [
    {
      id: 'look', label: 'Look', about: 'Design, color and size',
      rows: [
        { name: 'Design', hint: 'Code terminal Wireframe Cyber Mono code', node: <Designs m={m} small onPick={() => keepOpen('settings')} />, wide: true },
        { name: 'Color', hint: 'theme Orbital Mono', node: <Colors m={m} />, wide: true },
        line('Zoom', 'The size of everything. Cmd + and −', <PageZoom />),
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
            {signedIn && <Btn onClick={d.syncMail}>Sync now</Btn>}
            {signedIn && (!d.live || more) && <Sure verb="Disconnect" ask="Mail and calendar stop syncing. Disconnect?" yes="Disconnect it" onYes={() => void (more ? more.disconnectGoogle() : d.doAct('Disconnected', 'Google'))} />}
            {signedIn === false && (!d.live || more) && <Btn onClick={() => void (more ? more.connectGoogle() : d.doAct('Opened', 'the Google sign-in'))}>Connect</Btn>}
          </>
        )),
        ...(!d.live || more ? [line('Internships sheet', linked ? 'Linked. Add writes a new internship here' : 'Not linked. Add needs it', (
          <Ask verb={linked ? 'Change link' : 'Link'} label="Google Sheet link" onSave={(url) => (more ? more.linkSheet(url) : d.doAct('Linked', 'the internship Sheet'))} />
        ))] : []),
        ...v.accounts.map((a) => line(a.name, a.connected ? a.note || 'Connected' : a.note || 'Not connected', <Btn onClick={() => d.testAccount(a.name)}>Test</Btn>)),
        line('Anthropic API key', key ? 'Saved in the Keychain, never shown' : 'Not saved. Kept in the Keychain', key ? <Sure verb="Remove" ask="Remove the key?" yes="Remove it" onYes={d.removeKey} /> : <Ask verb="Paste key" label="Anthropic API key" secret onSave={(k) => d.saveKey(d.live ? k : true)} />),
      ],
    },
    {
      id: 'models', label: 'Models', about: 'Which model does which job',
      rows: [
        line('Daily token cap', `${v.tokensTodayK}K used today`, (
          <span className="cx-seg nv-step">
            <button type="button" aria-label="10K less" onClick={d.capDown}>−</button>
            <b>{d.state.capK}K</b>
            <button type="button" aria-label="10K more" onClick={d.capUp}>+</button>
          </span>
        )),
        ...v.jobs.map((j) => line(JOBS[j.job] ?? j.job, [...j.models, ...(j.fallback ? [j.fallback] : [])].map(plainModel).join(', then '), <Btn onClick={() => nav.go('models')}>Open</Btn>)),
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
        line('Prep notes', 'Reads which problems are done in Obsidian', <Btn onClick={d.prepSync}>Sync now</Btn>),
      ],
    },
    {
      id: 'keys', label: 'Keys', about: 'Shortcuts worth knowing',
      rows: ([['Switcher', 'Jump to any window, from any app', 'Ctrl Option Space'], ['Search', 'Find a page, to do, mail or note', 'Cmd K'], ['Pages', 'Home, Work, Plan, Prep. Again: its other page', 'Cmd 1 to 4'], ['Settings', 'This page', 'Cmd ,'], ['Zoom', 'The whole page, in any design. Cmd 0 goes back', 'Cmd + and −'], ['Canvas', 'Only the Map or the Workspaces board', 'Ctrl + and −'], ['Add', 'The page’s add field', 'A']] as const).map(([a, b, k]) => line(a, b, <kbd>{k}</kbd>)),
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
            {!(file && shut.includes(s.id) && !words.length) && s.rows.map((r) => (
              r.wide ? (
                <div key={r.name} className="nv-wide">
                  <span className="cx-name">{r.name}</span>
                  {r.node}
                </div>
              ) : <div key={r.name}>{r.node}</div>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}
