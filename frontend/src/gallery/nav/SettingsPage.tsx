// One Settings page: everything that can be set, in one list with a filter (gallery only). Today these are spread over
// the Control panel, the Models page, Prep, Notes and Search's commands; docs/build-0.15-ui.md says where each one is.
// Look and Models rows work on the sample here. Google, the Sheet and the vault are drawn, and need wiring in the app.

import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Colors, Designs, Pick, Row, Zoom } from '../control/ControlOptions'
import type { ControlModel, Flip, Skin } from '../control/model'
import type { Demo } from '../useDemo'
import type { Nav } from './model'
import './nav.css'

type Entry = { name: string; hint: string; node: ReactNode; wide?: boolean }
type Section = { id: string; label: string; about: string; rows: Entry[] }

const Btn = ({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) => (
  <button type="button" className="cx-btn" disabled={disabled} onClick={onClick}>
    {children}
  </button>
)

export function SettingsPage({ m, skin, d, nav }: { m: ControlModel; skin: Skin; d: Demo; nav: Nav }) {
  const [find, setFind] = useState('')
  const [local, setLocal] = useState({ google: true, dated: true, byDate: true })
  const page = useRef<HTMLDivElement>(null)
  const v = d.view
  const key = v.accounts.some((a) => /api/i.test(a.name) && a.connected)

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
  const own = (id: keyof typeof local, name: string, hint: string): Entry => flips([{ id, label: name, hint, on: local[id], flip: () => setLocal((l) => ({ ...l, [id]: !l[id] })) }])[0]

  const sections: Section[] = [
    {
      id: 'look', label: 'Look', about: 'Design, color and size',
      rows: [
        { name: 'Design', hint: 'Code terminal Wireframe Cyber Mono code', node: <Designs m={m} small />, wide: true },
        { name: 'Color', hint: 'theme Orbital Mono', node: <Colors m={m} />, wide: true },
        { name: 'Size of everything', hint: 'zoom percent', node: <Zoom m={m} />, wide: true },
        ...m.choices.map((c) => ({ name: c.label, hint: c.hint, node: <Pick c={c} /> })),
        ...flips(m.screen.filter((f) => f.id !== 'todos_on_map')),
      ],
    },
    { id: 'map', label: 'Map', about: 'Panels beside the map', rows: [...flips([...m.panels, ...m.screen.filter((f) => f.id === 'todos_on_map')]), line('Moved boxes', 'Put every box back in its place', <Btn onClick={() => d.doAct('Reset', 'the Map’s boxes')}>Put back</Btn>)] },
    {
      id: 'accounts', label: 'Accounts', about: 'What Waypoint is signed in to',
      rows: [
        line('Google', local.google ? 'Read only, synced 2 min ago' : 'Not signed in', (
          <>
            {local.google && <Btn onClick={d.syncMail}>Sync now</Btn>}
            <Btn onClick={() => setLocal((l) => ({ ...l, google: !l.google }))}>{local.google ? 'Disconnect' : 'Connect'}</Btn>
          </>
        )),
        line('Internships sheet', 'Where Add writes a new internship', <Btn onClick={() => d.doAct('Opened', 'the Sheet link')}>Change link</Btn>),
        ...v.accounts.map((a) => line(a.name, a.connected ? a.note || 'Connected' : a.note || 'Not connected', <Btn onClick={() => d.testAccount(a.name)}>Test</Btn>)),
        line('Anthropic API key', key ? 'Saved in the Keychain, never shown' : 'Not saved. Kept in the Keychain', key ? <Btn onClick={d.removeKey}>Remove</Btn> : <Btn onClick={() => d.saveKey(true)}>Paste key</Btn>),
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
        ...v.jobs.map((j) => line(j.job, `${j.models.join(', then ')}${j.fallback ? `, then ${j.fallback}` : ''}`, <Btn onClick={() => d.cycleModel(j.job)}>Change</Btn>)),
        line('Runs and cooldowns', 'What each model did today', <Btn onClick={() => nav.go('models')}>Open Models</Btn>),
      ],
    },
    {
      id: 'notes', label: 'Notes and Prep', about: 'Folders and Obsidian',
      rows: [
        own('byDate', 'Folders by date', 'Year, month and week. Off: by workspace'),
        own('dated', 'Date new pages', 'Puts the day before the title'),
        line('Obsidian vault', '~/Documents/Obsidian Vault', <Btn onClick={() => d.doAct('Opened', 'the folder picker')}>Change</Btn>),
        line('Prep folder', '30 Prep/NeetCode 150', <Btn onClick={() => d.doAct('Opened', 'the folder picker')}>Change</Btn>),
        ...flips([{ id: 'write', label: 'Mark done in Obsidian', hint: 'Writes status: done in a solved note', on: d.state.writeBack, flip: () => d.setWriteBack(!d.state.writeBack) }]),
        line('Prep notes', 'Reads done problems from the vault', <Btn onClick={d.prepSync}>Sync now</Btn>),
      ],
    },
    {
      id: 'keys', label: 'Keys', about: 'Shortcuts worth knowing',
      rows: ([['Switcher', 'Jump to any window, from any app', 'Ctrl Option Space'], ['Search', 'Find a page, to do, mail or note', 'Cmd K'], ['Pages', 'Home, Work, Plan, Prep. Again: its other page', 'Cmd 1 to 4'], ['Settings', 'This page', 'Cmd ,'], ['Add', 'The page’s add field', 'A']] as const).map(([a, b, k]) => line(a, b, <kbd>{k}</kbd>)),
    },
  ]
  const words = find.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const shown = sections.map((s) => ({ ...s, rows: s.rows.filter((r) => words.every((w) => `${s.label} ${r.name} ${r.hint}`.toLowerCase().includes(w))) })).filter((s) => s.rows.length)
  const count = useMemo(() => shown.reduce((n, s) => n + s.rows.length, 0), [shown])
  const jump = (id: string) => page.current?.querySelector(`#set-${id}`)?.scrollIntoView({ block: 'start' })

  return (
    <div className="cx nv-page" data-skin={skin}>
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
        </div>
      </aside>
      <div className="nv-list" ref={page}>
        {!count && <p className="cx-hint">No setting matches “{find}”.</p>}
        {shown.map((s) => (
          <section key={s.id} id={`set-${s.id}`} className="cx-group">
            <h3>
              <span>{s.label}</span>
            </h3>
            {s.rows.map((r) => (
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
