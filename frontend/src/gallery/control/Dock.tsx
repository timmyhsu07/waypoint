// The settings popup at the top right (a dock along the bottom from 0.15 to 0.17): what changes the look, on the page being
// changed. Every setting is on the Settings page, which shares these parts. One structure, four skins (dock.css).

import { useLayoutEffect, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { setTips, usePrefs } from '../../prefs'
import { PICKS } from '../../styles/styles'
import { PopupColor, PopupLookSelect } from '../../popup/ColorSelect'
import { PopupPreview } from '../../popup/PopupPreview'
import { usePopupIn } from '../kit/motion'
import { PageTools } from '../../styles/pageTools'
import { keepOpen, type Nav } from '../nav/model'
import { colorsOf, flip, PLACES, type Choice, type ControlModel, type Flip, type Skin } from './model'
import { ColorPicker, DesignPicker } from './Picker'
import { Frames } from './Frames'
import { Sketch } from './Sketch'
import { PageZoom, ZoomBox } from './Zoom'
import './dock.css'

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

/** The short lines that explain a page: one switch for every design. */
export function useTipsRow(): Flip {
  const { tips } = usePrefs()
  return flip('tips', 'Tips', tips, setTips)
}

/** Under the button that opens it, at the right. */
function usePlace(trigger: RefObject<HTMLElement | null>, open: unknown) {
  const [top, setTop] = useState(60)
  useLayoutEffect(() => {
    const put = () => {
      const r = trigger.current?.getBoundingClientRect()
      if (r?.height) setTop(Math.round(r.bottom + 8))
    }
    put()
    window.addEventListener('resize', put)
    return () => window.removeEventListener('resize', put)
  }, [trigger, open])
  return top
}

export function Dock({ m, skin, nav, page, top }: { m: ControlModel; skin: Skin; nav: Nav; page?: string; top?: number }) {
  const { panelProps, close } = nav.dock
  usePopupIn(panelProps.ref)
  const tips = useTipsRow()
  return (
    <div {...panelProps} aria-label="Control" className="cx cx-pop" data-skin={skin} style={{ '--cx-top': `${top ?? 60}px` } as CSSProperties}>
      <Group title="Look" aside={<button type="button" className="cx-link" onClick={close}>Close</button>}>
        <DesignPicker m={m} onPick={() => keepOpen('dock')} />
        <ColorPicker m={m} />
      </Group>
      <Group title="Ctrl Option Space popup">
        <div className="cx-pop2">
          <PopupPreview style={m.style} theme={m.theme} />
          <div>
            <label><span className="cx-what">Color</span><PopupColor /></label>
            <label><span className="cx-what">Look</span><PopupLookSelect /></label>
          </div>
        </div>
      </Group>
      <Group title="Zoom" className="cx-inline" aside={<PageZoom />}>{null}</Group>
      <Group title="Map panels" aside={<AllPanels m={m} />}>
        <div className="cx-flips">{m.panels.map((p) => <Row key={p.id} f={p} skin={skin} brief />)}</div>
      </Group>
      <Group title="On every page">
        <div className="cx-flips">{[...m.screen, tips].map((p) => <Row key={p.id} f={p} skin={skin} brief />)}</div>
        {m.choices.map((c) => <Pick key={c.id} c={c} />)}
      </Group>
      <div className="cx-more">
        <button type="button" className="cx-btn" onClick={nav.openSettings}>All settings</button>
        <span onClick={() => nav.dock.setOpen(false)}><PageTools className="cx-btn" page={page} /></span>
        <button type="button" className="cx-btn" disabled={m.isDefault} onClick={m.reset}>Reset look</button>
      </div>
    </div>
  )
}

/** What opens over the page at the top right: the settings popup, and the box that answers a zoom key. */
export function Quick(p: { m: ControlModel; skin: Skin; nav: Nav; page?: string }) {
  const { zoom } = usePrefs()
  const { open, triggerProps } = p.nav.dock
  const top = usePlace(triggerProps.ref, `${open} ${zoom}`)
  return (
    <>
      {open && <Dock {...p} top={top} />}
      {!open && <ZoomBox skin={p.skin} top={top} />}
      <Frames skin={p.skin} />
    </>
  )
}

/** The header's Control button and the popup it opens. */
export function Control({ className, children, ...rest }: { m: ControlModel; skin: Skin; nav: Nav; page?: string; className: string; children: ReactNode }) {
  return (
    <>
      <button {...rest.nav.dock.triggerProps} className={className}>
        {children}
      </button>
      <Quick {...rest} />
    </>
  )
}
