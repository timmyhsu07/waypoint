// The quick control panel (build 0.15): a dock along the bottom, so the page being changed stays in view above it. Every
// look setting in one row of columns. The parts are shared with the Settings page. One structure, four skins (dock.css).

import type { ReactNode } from 'react'
import { PICKS, type StyleId } from '../../styles/styles'
import { PageTools } from '../../styles/pageTools'
import { keepOpen, type Nav } from '../nav/model'
import { PLACES, SWATCH, type Choice, type ControlModel, type Flip, type Skin } from './model'
import { Sketch } from './Sketch'
import './dock.css'

const colorsOf = (style: StyleId, theme: string) => SWATCH[style]?.[theme] ?? Object.values(SWATCH[style] ?? {})[0] ?? ['#000000', '#ffffff', '#ffffff', '#888888']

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

/** `onPick` runs before another design takes over. */
export function Designs({ m, small, onPick }: { m: ControlModel; small?: boolean; onPick?: () => void }) {
  return (
    <div className="cx-designs" data-small={small || undefined} role="group" aria-label="Design">
      {PICKS.map((s) => (
        <button key={s.id} type="button" className="cx-design" aria-pressed={s.id === m.style} onClick={() => {
          if (s.id === m.style) return
          onPick?.()
          m.pick(s.id)
        }}>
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

export function Dock({ m, skin, nav, page }: { m: ControlModel; skin: Skin; nav: Nav; page?: string }) {
  const { panelProps, close } = nav.dock
  return (
    <div {...panelProps} aria-label="Control" className="cx cx-dock" data-skin={skin}>
      <Group title="Design">
        <Designs m={m} small onPick={() => keepOpen('dock')} />
      </Group>
      <Group title="Color">
        <Colors m={m} />
      </Group>
      <Group title="Map panels" aside={<AllPanels m={m} />}>
        {m.panels.map((p) => <Row key={p.id} f={p} skin={skin} brief />)}
      </Group>
      <Group title="On every page">
        <div className="cx-flips">{m.screen.map((p) => <Row key={p.id} f={p} skin={skin} brief />)}</div>
        {m.choices.map((c) => <Pick key={c.id} c={c} />)}
      </Group>
      <Group title="Size" aside={<button type="button" className="cx-link" onClick={close}>Close</button>}>
        <Zoom m={m} />
        <div className="cx-more">
          <button type="button" className="cx-btn" disabled={m.isDefault} onClick={m.reset}>Reset</button>
          <button type="button" className="cx-btn" onClick={nav.openSettings}>All settings</button>
          <span onClick={() => nav.dock.setOpen(false)}><PageTools className="cx-btn" page={page} /></span>
        </div>
      </Group>
    </div>
  )
}

/** The header's Control button and the dock it opens. */
export function Control({ className, children, ...dock }: { m: ControlModel; skin: Skin; nav: Nav; page?: string; className: string; children: ReactNode }) {
  const pop = dock.nav.dock
  return (
    <>
      <button {...pop.triggerProps} className={className}>
        {children}
      </button>
      {pop.open && <Dock {...dock} />}
    </>
  )
}
