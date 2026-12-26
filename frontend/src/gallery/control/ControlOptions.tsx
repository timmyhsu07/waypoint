// The three candidate control panels (model.ts says why there are three). One structure, four skins (control.css).

import { useState, type ReactNode } from 'react'
import { PICKS, type StyleId } from '../../styles/styles'
import { PLACES, SWATCH, type Choice, type ControlModel, type Flip, type Option, type Skin } from './model'
import { Sketch } from './Sketch'
import './control.css'

type Props = { m: ControlModel; skin: Skin }
const colorsOf = (style: StyleId, theme: string) => SWATCH[style]?.[theme] ?? Object.values(SWATCH[style] ?? {})[0] ?? ['#000000', '#ffffff', '#ffffff', '#888888']
const TABS = [
  { id: 'look', label: 'Look', file: 'look.json' },
  { id: 'map', label: 'Map', file: 'map.json' },
  { id: 'screen', label: 'Screen', file: 'screen.json' },
  { id: 'size', label: 'Size', file: 'size.json' },
] as const

/** On or off in the design's own mark. */
function Mark({ skin, on }: { skin: Skin; on: boolean }) {
  return (
    <span className="cx-mark" data-on={on || undefined} aria-hidden>
      {skin === 'code' ? (on ? '[x]' : '[ ]') : skin === 'wire' ? (on ? 'On' : 'Off') : null}
    </span>
  )
}

export function Row({ f, skin, brief }: { f: Flip; skin: Skin; brief?: boolean }) {
  return (
    <button type="button" className="cx-row" role="switch" aria-checked={f.on} title={brief ? f.hint : undefined} onClick={f.flip}>
      {skin === 'code' && <Mark skin={skin} on={f.on} />}
      <span className="cx-name">{f.label}</span>
      {!brief && <span className="cx-hint">{f.hint}</span>}
      {skin !== 'code' && <Mark skin={skin} on={f.on} />}
    </button>
  )
}

export function Designs({ m, small }: { m: ControlModel; small?: boolean }) {
  return (
    <div className="cx-designs" data-small={small || undefined} role="group" aria-label="Design">
      {PICKS.map((s) => (
        <button key={s.id} type="button" className="cx-design" aria-pressed={s.id === m.style} onClick={() => m.pick(s.id)}>
          <Sketch style={s.id} colors={colorsOf(s.id, s.id === m.style ? m.theme : s.themes[0].id)}>
            {Object.entries(PLACES[s.id] ?? {}).map(([id, [x, y, w, h]]) => <rect key={id} x={x} y={y} width={w} height={h} stroke={colorsOf(s.id, s.id === m.style ? m.theme : s.themes[0].id)[1]} opacity={0.7} />)}
          </Sketch>
          <span>{s.label}</span>
        </button>
      ))}
    </div>
  )
}

/** Only the colors of the design in use. */
export function Colors({ m }: { m: ControlModel }) {
  const themes = PICKS.find((s) => s.id === m.style)?.themes ?? []
  return (
    <div className="cx-colors" role="group" aria-label="Color">
      {themes.map((t) => {
        const [bg, a, b, c] = colorsOf(m.style, t.id)
        return (
          <button key={t.id} type="button" className="cx-color" aria-pressed={t.id === m.theme} onClick={() => m.pick(m.style, t.id)}>
            <i aria-hidden style={{ background: bg }}>
              <b style={{ background: a }} />
              <b style={{ background: b }} />
              <b style={{ background: c }} />
            </i>
            {t.label}
          </button>
        )
      })}
    </div>
  )
}

/** The whole app's size as seven steps; the lit one is now. */
export function Zoom({ m }: { m: ControlModel }) {
  const steps = [70, 80, 90, 100, 110, 120, 130]
  return (
    <div className="cx-zoom" role="group" aria-label="Size of everything">
      <div>
        {steps.map((z) => (
          <button key={z} type="button" aria-pressed={z === m.zoom} aria-label={`${z}%`} title={`${z}%`} onClick={() => m.setZoom(z)}>
            <i aria-hidden style={{ height: `${10 + (z - 70) / 2.6}px` }} />
            <span aria-hidden>{z}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export const Pick = ({ c }: { c: Choice }) => (
  <div className="cx-row cx-choice" role="group" aria-label={c.label}>
    <span className="cx-name">{c.label}</span>
    <span className="cx-hint">{c.hint}</span>
    <span className="cx-seg">
      {c.of.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === c.value} onClick={() => c.pick(o.id)}>
          {o.label}
        </button>
      ))}
    </span>
  </div>
)

const Group = ({ title, aside, children, className = '' }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`cx-group ${className}`}>
    <h3>
      <span>{title}</span>
      {aside}
    </h3>
    {children}
  </section>
)

function AllPanels({ m }: { m: ControlModel }) {
  const all = m.panels.every((p) => p.on)
  return (
    <button type="button" className="cx-link" onClick={() => m.allPanels(!all)}>
      {all ? 'Hide all' : 'Show all'}
    </button>
  )
}
const Reset = ({ m, short }: { m: ControlModel; short?: boolean }) => (
  <button type="button" className="cx-btn" disabled={m.isDefault} onClick={m.reset}>
    {short ? 'Reset' : 'Reset everything'}
  </button>
)

/** 1: four short tabs; each says one thing. */
function Tabs({ m, skin }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('look')
  const design = PICKS.find((s) => s.id === m.style)?.label ?? ''
  return (
    <>
      <div className="cx-tabs" role="tablist" aria-label="Control">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={t.id === tab} onClick={() => setTab(t.id)}>
            {skin === 'code' ? t.file : t.label}
          </button>
        ))}
      </div>
      <div className="cx-pane" role="tabpanel">
        {tab === 'look' && (
          <>
            <Group title="Design">
              <Designs m={m} />
            </Group>
            <Group title={`Color of ${design}`}>
              <Colors m={m} />
            </Group>
          </>
        )}
        {tab === 'map' && (
          <Group title="Beside the map" aside={<AllPanels m={m} />}>
            {m.panels.map((p) => <Row key={p.id} f={p} skin={skin} />)}
          </Group>
        )}
        {tab === 'screen' && (
          <Group title="On every page">
            {m.screen.map((p) => <Row key={p.id} f={p} skin={skin} />)}
            {m.choices.filter((c) => c.id !== 'size').map((c) => <Pick key={c.id} c={c} />)}
          </Group>
        )}
        {tab === 'size' && (
          <Group title="Size of everything">
            <Zoom m={m} />
            {m.choices.filter((c) => c.id === 'size').map((c) => <Pick key={c.id} c={c} />)}
          </Group>
        )}
      </div>
    </>
  )
}

/** 2: the page in small. Click a part of it to show or hide that part. */
function Picture({ m, skin }: Props) {
  const colors = colorsOf(m.style, m.theme)
  const places = PLACES[m.style] ?? {}
  const parts = [...m.panels, ...m.screen].filter((f) => places[f.id])
  const rest = m.screen.filter((f) => !places[f.id])
  const [over, setOver] = useState<string | null>(null)
  const at = parts.find((p) => p.id === over)
  return (
    <>
      <Group title="Click a part of the page to show or hide it" aside={<AllPanels m={m} />}>
        <div className="cx-page" style={{ '--p-bg': colors[0], '--p-ink': colors[1], '--p-hi': colors[2] } as React.CSSProperties}>
          <Sketch style={m.style} colors={colors} />
          {parts.map((p) => {
            const [x, y, w, h] = places[p.id]
            return (
              <button key={p.id} type="button" className="cx-part" role="switch" aria-checked={p.on} aria-label={p.label} data-low={h < 5 || undefined}
                style={{ left: `${x / 1.44}%`, top: `${y / 0.98}%`, width: `${w / 1.44}%`, height: `${h / 0.98}%` }}
                onClick={p.flip} onPointerEnter={() => setOver(p.id)} onPointerLeave={() => setOver(null)} onFocus={() => setOver(p.id)} onBlur={() => setOver(null)}>
                <span>{p.id === 'wordmark' ? (p.on ? 'Name' : 'W') : p.id === 'timer' ? 'Timer' : p.label}</span>
              </button>
            )
          })}
        </div>
        <p className="cx-say" role="status">{at ? `${at.label}: ${at.hint.toLowerCase()}. Click to ${at.on ? 'hide' : 'show'}.` : 'Solid parts are on. Dashed parts are off.'}</p>
      </Group>
      <Group title="Design and color">
        <Designs m={m} small />
        <Colors m={m} />
      </Group>
      <div className="cx-two">
        <Group title="Effects">
          {rest.map((p) => <Row key={p.id} f={p} skin={skin} brief />)}
          {m.choices.map((c) => <Pick key={c.id} c={c} />)}
        </Group>
        <Group title="Size">
          <Zoom m={m} />
        </Group>
      </div>
    </>
  )
}

/** 3: a dock along the bottom: every setting in one row of columns, the page still in view above it. */
function Dock({ m, skin, close }: Props & { close: () => void }) {
  return (
    <>
      <Group title="Design" className="cx-c1">
        <Designs m={m} small />
      </Group>
      <Group title="Color" className="cx-c2">
        <Colors m={m} />
      </Group>
      <Group title="Map panels" aside={<AllPanels m={m} />} className="cx-c3">
        {m.panels.map((p) => <Row key={p.id} f={p} skin={skin} brief />)}
      </Group>
      <Group title="On every page" className="cx-c4">
        <div className="cx-flips">{m.screen.map((p) => <Row key={p.id} f={p} skin={skin} brief />)}</div>
        {m.choices.map((c) => <Pick key={c.id} c={c} />)}
      </Group>
      <Group title="Size" className="cx-c5" aside={<button type="button" className="cx-link" onClick={close}>Close</button>}>
        <Zoom m={m} />
        <Reset m={m} />
      </Group>
    </>
  )
}

const OPTION_NAMES = ['Current', 'Tabs', 'Picture', 'Dock'] as const

export function ControlOptions({ m, skin, option, setOption, panelProps, close }: Props & { option: 1 | 2 | 3; setOption: (o: Option) => void; panelProps: object; close: () => void }) {
  return (
    <div {...panelProps} aria-label="Control" className="cx" data-skin={skin} data-kind={OPTION_NAMES[option].toLowerCase()}>
      {option === 1 ? <Tabs m={m} skin={skin} /> : option === 2 ? <Picture m={m} skin={skin} /> : <Dock m={m} skin={skin} close={close} />}
      <TryRow option={option} setOption={setOption}>{option !== 3 && <Reset m={m} short={option === 1} />}</TryRow>
    </div>
  )
}

/** Gallery only: which of the candidates is on screen. */
export function TryRow({ option, setOption, children }: { option: Option; setOption: (o: Option) => void; children?: ReactNode }) {
  return (
    <div className="cx-try">
      <span>Trying</span>
      <span className="cx-seg" role="group" aria-label="Control panel to try">
        {OPTION_NAMES.map((n, i) => (
          <button key={n} type="button" aria-pressed={i === option} onClick={() => setOption(i as Option)}>
            {n}
          </button>
        ))}
      </span>
      {children}
    </div>
  )
}
