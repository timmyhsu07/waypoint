// Topo expedition: the map is the app. Workspaces are regions whose height is their load, Today is base camp,
// and each page is a place the camera travels to on the same land. An altimeter and grid readout say where you
// are; today's plan is a trail from camp outward through its stops in order.

import '@fontsource/inter-tight/400.css'
import '@fontsource/inter-tight/500.css'
import '@fontsource/inter-tight/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import './expedition.css'

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useCustomize } from '../../customize'
import { SCREENS, eventKey, type Screen } from '../../demo'
import { VARIANTS } from '../../registry'
import { href } from '../../route'
import { hourLabel12, type WorkspaceId } from '../../sample'
import type { VariantProps } from '../../types'
import { useDemo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { clampZ, fitCam, toScreen, toWorld, useCamera, useReducedMotion, useSize, type Cam, type Insets, type Size } from './camera'
import { Land } from './land'
import { NotesPanel, RegionCard, TodayPanel } from './panels'
import { WORLD, fieldKey, loadAt, traceContours, type Contours, type Field } from './terrain'
import { CAMP, REGION_AT, bbox, fieldOf, notePlaces, regionLoad, smoothPath, trail, type Pt, type Stop } from './world'

const ID = 'topo-expedition'
const DEFAULTS = { theme: 'overcast', travel: 'eased', labels: true, mapTrail: true }
type Values = typeof DEFAULTS
const THEMES = [
  { id: 'overcast', name: 'Overcast' },
  { id: 'dusk', name: 'Dusk' },
]
const PAGES: Screen[] = ['map', 'today', 'notes']

const INSETS: Record<string, Insets> = {
  map: { left: 30, right: 30, top: 30, bottom: 30 },
  mapCard: { left: 30, right: 400, top: 30, bottom: 30 },
  today: { left: 440, right: 40, top: 40, bottom: 40 },
  notes: { left: 40, right: 600, top: 40, bottom: 40 },
}

// The contours for a field, cached by its key: a hill only changes when its load does.
const contourCache = new Map<string, Contours>()
function contoursFor(f: Field): Contours {
  const k = fieldKey(f)
  let c = contourCache.get(k)
  if (!c) {
    c = traceContours(f, [CAMP, ...Object.values(REGION_AT)])
    if (contourCache.size > 8) contourCache.delete(contourCache.keys().next().value as string)
    contourCache.set(k, c)
  }
  return c
}

const grid = (p: Pt) => `${(p.x / 100).toFixed(1)} E  ${((WORLD.h - p.y) / 100).toFixed(1)} N`

export default function TopoExpedition({ initialScreen }: VariantProps) {
  const d = useDemo(initialScreen)
  const NOW = d.view.now
  const NOTES = d.view.notes
  const NOTE_PLACES = useMemo(() => notePlaces(NOTES), [NOTES])
  const c = useCustomize(ID, DEFAULTS)
  const reduced = useReducedMotion()
  const instant = reduced || c.values.travel === 'instant'
  const page: Screen = PAGES.includes(d.state.screen) ? d.state.screen : 'map'
  const unsupported = PAGES.includes(d.state.screen) ? null : SCREENS.find((s) => s.id === d.state.screen)?.label ?? null

  // ---- the land from the data
  const todayEvents = useMemo(() => d.view.week.events.filter((e) => e.day === 0), [d.view.week.events])
  const load = useMemo(() => regionLoad(d.view.workspaces, todayEvents), [d.view.workspaces, todayEvents])
  const loadSig = Object.values(load).join(',')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const field = useMemo(() => fieldOf(load), [loadSig])
  const contours = useMemo(() => contoursFor(field), [field])
  const maxLoad = Math.max(1, Math.ceil(Math.max(...Object.values(load))))

  const stops = useMemo(
    () =>
      trail(
        todayEvents.filter((e) => e.kind === 'event').map((e) => ({ ...e, key: eventKey(e), done: !!d.state.eventDone[eventKey(e)] })),
        d.view.todos.filter((t) => t.when === 'Today'),
        NOW.hour,
        NOW.time,
      ),
    [todayEvents, d.view.todos, d.state.eventDone, NOW.hour, NOW.time],
  )

  // ---- camera
  const { ref: sizeRef, size } = useSize<HTMLDivElement>()
  const [picked, setPicked] = useState<WorkspaceId | null>(null)
  const note = d.view.note
  const linked = useMemo(
    () => d.view.notePanels.linksOut.map((l) => ({ ...l, id: NOTES.find((n) => n.title === l.name)?.id ?? null })),
    [d.view.notePanels.linksOut, NOTES],
  )
  const back = useMemo(() => d.view.notePanels.backlinks.map((t) => NOTES.find((n) => n.title === t)).filter((n) => !!n), [d.view.notePanels.backlinks, NOTES])
  const notePt = NOTE_PLACES[note.id]
  const missingAt = (i: number): Pt => ({ x: notePt.x - 140 - 40 * i, y: notePt.y + 200 + 60 * i })

  const pageCam = useCallback(
    (sz: Size): Cam => {
      if (page === 'today') {
        // Camp close up, with where you are and what is still ahead.
        const ahead = stops.slice(Math.max(0, stops.findIndex((s) => s.kind === 'now')))
        const b = bbox([CAMP, ...ahead.map((s) => s.at)], 150)
        return fitCam({ ...b, x0: b.x0 - 60, x1: b.x1 + 220 }, sz, INSETS.today, 1.3)
      }
      if (page === 'notes') {
        const pts = [notePt, ...linked.map((l, i) => (l.id ? NOTE_PLACES[l.id] : missingAt(i))), ...back.map((n) => NOTE_PLACES[n.id])]
        return fitCam(bbox(pts, 220), sz, INSETS.notes, 1.4)
      }
      if (picked) {
        const b = bbox([REGION_AT[picked]], 480)
        const inWorld = { x0: Math.max(0, b.x0), y0: Math.max(0, b.y0), x1: Math.min(WORLD.w, b.x1), y1: Math.min(WORLD.h, b.y1) }
        const f = fitCam(inWorld, sz, INSETS.mapCard, 1.1)
        // Keep the view on the land: no blank edge past the world.
        const hy = (sz.h / 2) / f.z
        return { ...f, y: Math.min(WORLD.h - hy, Math.max(hy, f.y)) }
      }
      return fitCam({ x0: 60, y0: 120, x1: WORLD.w - 60, y1: WORLD.h - 60 }, sz, INSETS.map, 1)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [page, stops.length, note.id, picked],
  )
  const camera = useCamera(pageCam(size), instant)
  const { cam } = camera
  const placeKey = `${page}|${note.id}|${picked}|${stops.length}|${size.w}x${size.h}`
  const firstFly = useRef(true)
  useEffect(() => {
    if (firstFly.current) {
      firstFly.current = false
      camera.set(pageCam(size))
      return
    }
    camera.fly(pageCam(size), size)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeKey])

  // Leaving an unsupported start screen: open the Map. The notebook opens as a page to read.
  useEffect(() => {
    if (unsupported) d.go('map')
    if (d.state.noteMode === 'edit') d.setNoteMode('preview')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const panBy = useCallback((dx: number, dy: number) => {
    const c0 = camera.ref.current
    camera.set({ ...c0, x: c0.x - dx / c0.z, y: c0.y - dy / c0.z })
  }, [camera])
  const zoomAt = useCallback(
    (f: number, sx: number, sy: number) => {
      const c0 = camera.ref.current
      const z = clampZ(c0.z * f)
      const w = toWorld({ x: sx, y: sy }, c0, size)
      camera.set({ x: w.x - (sx - size.w / 2) / z, y: w.y - (sy - size.h / 2) / z, z })
    },
    [camera, size],
  )
  const zoomBy = (f: number) => {
    const c0 = camera.ref.current
    camera.fly({ ...c0, z: clampZ(c0.z * f) }, size)
  }
  const fit = () => camera.fly(pageCam(size), size)

  // ---- where you are (focus overrides the page's own place)
  const [focusAt, setFocusAt] = useState<{ name: string; at: Pt } | null>(null)
  const here = useMemo(() => {
    if (focusAt) return focusAt
    if (page === 'today') {
      const n = stops.find((s) => s.kind === 'now')
      return { name: 'You are here', at: n ? n.at : CAMP }
    }
    if (page === 'notes') return { name: note.title, at: notePt }
    const at = { x: Math.round(cam.x), y: Math.round(cam.y) }
    const near = (Object.keys(REGION_AT) as WorkspaceId[])
      .map((id) => ({ id, dist: Math.hypot(REGION_AT[id].x - at.x, REGION_AT[id].y - at.y) }))
      .sort((a, b) => a.dist - b.dist)[0]
    const camp = Math.hypot(CAMP.x - at.x, CAMP.y - at.y)
    const name = camp < 260 ? 'Base camp' : near.dist < 320 ? d.view.workspaces.find((w) => w.id === near.id)?.name ?? '' : 'Open ground'
    return { name, at }
  }, [focusAt, page, stops, note.title, notePt, cam.x, cam.y, d.view.workspaces])

  const onFocusPlace = (name: string, at: Pt) => () => {
    setFocusAt({ name, at })
    const s = toScreen(at, camera.ref.current, size)
    const ins = page === 'today' ? INSETS.today : page === 'notes' ? INSETS.notes : picked ? INSETS.mapCard : INSETS.map
    if (s.x < ins.left || s.x > size.w - ins.right || s.y < ins.top || s.y > size.h - ins.bottom) {
      const c0 = camera.ref.current
      const ax = ins.left + (size.w - ins.left - ins.right) / 2
      const ay = ins.top + (size.h - ins.top - ins.bottom) / 2
      camera.fly({ ...c0, x: at.x - (ax - size.w / 2) / c0.z, y: at.y - (ay - size.h / 2) / c0.z }, size)
    }
  }
  const blur = () => setFocusAt(null)

  // ---- keys: arrows pan, + and - zoom, 0 fits, 1 2 3 travel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (d.state.switcherOpen || e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [role="dialog"]')) return
      const step = 120
      if (e.key === 'ArrowLeft') panBy(step, 0)
      else if (e.key === 'ArrowRight') panBy(-step, 0)
      else if (e.key === 'ArrowUp') panBy(0, step)
      else if (e.key === 'ArrowDown') panBy(0, -step)
      else if (e.key === '+' || e.key === '=') zoomBy(1.25)
      else if (e.key === '-' || e.key === '_') zoomBy(0.8)
      else if (e.key === '0') fit()
      else if (e.key === '1') d.go('map')
      else if (e.key === '2') d.go('today')
      else if (e.key === '3') d.go('notes')
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const goNote = (id: string) => {
    d.selectNote(id)
    if (page !== 'notes') d.go('notes')
  }
  const pickRegion = (id: WorkspaceId) => {
    const i = d.view.workspaces.findIndex((w) => w.id === id)
    d.selectWorkspace(i)
    setPicked(id)
    if (page !== 'map') d.go('map')
  }

  // ---- what stands on the land
  const S = (p: Pt) => toScreen(p, cam, size)
  const showTrail = page === 'today' || (page === 'map' && c.values.mapTrail)
  const nowIdx = stops.findIndex((s) => s.kind === 'now')
  const walked = [CAMP, ...stops.slice(0, nowIdx + 1).map((s) => s.at)]
  const ahead = stops.slice(nowIdx).map((s) => s.at)

  const world: ReactNode[] = []
  if (showTrail) {
    world.push(<path key="walked" className="tx-trail tx-trail-walked" d={smoothPath(walked)} vectorEffect="non-scaling-stroke" />)
    world.push(<path key="ahead" className="tx-trail tx-trail-ahead" d={smoothPath(ahead)} vectorEffect="non-scaling-stroke" />)
  }
  if (page === 'notes') {
    linked.forEach((l, i) => {
      const to = l.id ? NOTE_PLACES[l.id] : missingAt(i)
      world.push(<path key={`out-${l.name}`} className={l.id ? 'tx-path' : 'tx-path tx-path-missing'} d={bend(notePt, to)} vectorEffect="non-scaling-stroke" />)
    })
    back.forEach((n) => world.push(<path key={`in-${n.id}`} className="tx-path tx-path-back" d={bend(NOTE_PLACES[n.id], notePt)} vectorEffect="non-scaling-stroke" />))
  }

  const overlay: ReactNode[] = []
  const inView = (p: Pt, m = 60) => p.x > -m && p.y > -m && p.x < size.w + m && p.y < size.h + m
  if (c.values.labels)
    for (const [i, l] of contours.labels.entries()) {
      const p = S(l)
      if (!inView(p, 0)) continue
      overlay.push(
        <span key={`el-${i}`} className="tx-elev" style={{ transform: `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) rotate(${l.angle}deg)` }} aria-hidden="true">
          {l.text}
        </span>,
      )
    }
  for (const w of d.view.workspaces) {
    const p = S(REGION_AT[w.id])
    const open = w.todos.filter((t) => !t.done).length
    overlay.push(
      <button
        key={`r-${w.id}`}
        type="button"
        className={`tx-region${picked === w.id && page === 'map' ? ' is-picked' : ''}`}
        style={{ transform: `translate(${p.x}px, ${p.y}px)` }}
        onClick={() => pickRegion(w.id)}
        onFocus={onFocusPlace(w.name, REGION_AT[w.id])}
        onBlur={blur}
        aria-label={`${w.name}, ${load[w.id]} hours of load, ${open} open to dos`}
      >
        <span className="tx-summit-wrap" aria-hidden="true">
          <span className="tx-summit" />
          {picked === w.id && page === 'map' && <span className="tx-ring" />}
        </span>
        <span className="tx-region-text">
          <span className="tx-region-name">{w.name}</span>
          <span className="tx-mono tx-region-meta">
            {fmtH(load[w.id])} · {open} to do{open === 1 ? '' : 's'}
          </span>
        </span>
      </button>,
    )
  }
  {
    const p = S(CAMP)
    overlay.push(
      <button
        key="camp"
        type="button"
        className={`tx-camp${page === 'today' ? ' is-here' : ''}`}
        style={{ transform: `translate(${p.x}px, ${p.y}px)` }}
        onClick={() => d.go('today')}
        onFocus={onFocusPlace('Base camp', CAMP)}
        onBlur={blur}
      >
        <span className="tx-camp-mark" aria-hidden="true" />
        <span className="tx-camp-text">
          <span className="tx-region-name">Base camp</span>
          <span className="tx-mono tx-region-meta">{NOW.dateShort}</span>
        </span>
      </button>,
    )
  }
  if (showTrail)
    stops.forEach((s, i) => {
      const p = S(s.at)
      if (!inView(p)) return
      const left = s.ws !== null && s.at.x < REGION_AT[s.ws].x - 20
      const cls = `tx-stop tx-stop-${s.kind}${left ? ' is-left' : ''}${s.next ? ' is-next' : ''}${s.past ? ' is-past' : ''}${s.done ? ' is-done' : ''}`
      const when = s.kind === 'event' ? hourLabel12(s.start ?? 0) : s.kind === 'todo' ? s.length || 'Any time' : s.title
      if (page !== 'today') {
        overlay.push(<span key={`s-${s.key}`} className={`${cls} is-dot`} style={{ transform: `translate(${p.x}px, ${p.y}px)` }} aria-hidden="true" />)
        return
      }
      overlay.push(
        <button
          key={`s-${s.key}`}
          type="button"
          className={cls}
          style={{ transform: `translate(${p.x}px, ${p.y}px)${left ? ' translateX(-100%)' : ''}` }}
          onFocus={onFocusPlace(s.kind === 'now' ? 'You are here' : s.title, s.at)}
          onBlur={blur}
          onClick={() => camera.fly({ ...camera.ref.current, x: s.at.x - (INSETS.today.left / 2) / camera.ref.current.z, y: s.at.y }, size)}
          aria-label={s.kind === 'now' ? `You are here, ${NOW.time}` : `Stop ${i}: ${s.title}, ${when}${s.next ? ', next' : ''}${s.done ? ', done' : ''}`}
        >
          <span className="tx-stop-mark" aria-hidden="true" />
          <span className="tx-stop-text">
            <span className="tx-mono tx-stop-when">{s.kind === 'now' ? 'Now' : s.next ? `Next · ${when}` : when}</span>
            <span className="tx-stop-title">{s.kind === 'now' ? NOW.time : s.title}</span>
          </span>
        </button>,
      )
    })
  for (const n of NOTES) {
    const p = S(NOTE_PLACES[n.id])
    if (!inView(p)) continue
    const current = page === 'notes' && n.id === note.id
    const near = page === 'notes' && (linked.some((l) => l.id === n.id) || back.some((b) => b.id === n.id))
    overlay.push(
      <button
        key={`n-${n.id}`}
        type="button"
        className={`tx-note${current ? ' is-current' : ''}${near ? ' is-near' : ''}${page === 'notes' ? ' is-labelled' : ''}`}
        style={{ transform: `translate(${p.x}px, ${p.y}px)` }}
        onClick={() => goNote(n.id)}
        onFocus={onFocusPlace(n.title, NOTE_PLACES[n.id])}
        onBlur={blur}
        aria-label={`Note: ${n.title}`}
      >
        <span className="tx-note-mark" aria-hidden="true" />
        <span className="tx-note-name">{n.title}</span>
      </button>,
    )
  }
  if (page === 'notes')
    linked.forEach((l, i) => {
      if (l.id) return
      const p = S(missingAt(i))
      overlay.push(
        <span key={`miss-${l.name}`} className="tx-missing" style={{ transform: `translate(${p.x}px, ${p.y}px)` }}>
          <span className="tx-note-mark" aria-hidden="true" />
          {l.name}, not written yet
        </span>,
      )
    })

  const theme = c.values.theme === 'dusk' ? 'dusk' : 'overcast'
  const elev = loadAt(field, here.at.x, here.at.y)
  const pickedWs = picked ? d.view.workspaces.find((w) => w.id === picked) ?? null : null

  return (
    <div className="tx-root" data-theme={theme} data-motion={instant ? 'instant' : 'eased'}>
      <header className="tx-top">
        <div className="tx-brand">
          <span className="tx-brand-name">Waypoint</span>
          <span className="tx-mono tx-brand-sub">Expedition</span>
        </div>
        <nav className="tx-nav" aria-label="Pages">
          {PAGES.map((id) => (
            <button key={id} type="button" className="tx-nav-item" aria-current={page === id ? 'page' : undefined} onClick={() => d.go(id)}>
              {SCREENS.find((s) => s.id === id)?.label}
            </button>
          ))}
        </nav>
        <div className="tx-top-right">
          {d.state.status && <span className="tx-status" role="status">{d.state.status}</span>}
          <span className="tx-mono tx-clock">
            {NOW.dateShort} · {NOW.time}
          </span>
          <Customize c={c} />
        </div>
      </header>

      <div className="tx-stage" ref={sizeRef}>
        <Land
          size={size}
          cam={cam}
          contours={contours}
          world={world}
          overlay={overlay}
          onPan={panBy}
          onPanStart={camera.stop}
          onZoomAt={zoomAt}
        />

        {page === 'map' && pickedWs && <RegionCard d={d} ws={pickedWs} load={load[pickedWs.id]} onClose={() => setPicked(null)} />}
        {page === 'today' && <TodayPanel d={d} stops={stops} onStop={(s: Stop) => camera.fly({ ...camera.ref.current, x: s.at.x - (INSETS.today.left / 2) / camera.ref.current.z, y: s.at.y }, size)} />}
        {page === 'notes' && <NotesPanel d={d} linked={linked} onNote={goNote} />}
      </div>

      <footer className="tx-foot-bar">
        <Readout here={here} elev={elev} maxLoad={maxLoad} zoom={cam.z} onIn={() => zoomBy(1.25)} onOut={() => zoomBy(0.8)} onFit={fit} />
        <p className="tx-legend">
          <span className="tx-mono tx-label">Load map</span> One line per quarter hour of load
        </p>
        <div className="tx-off">
          <span className="tx-mono tx-label">Not in this draft</span>
          {SCREENS.filter((s) => !PAGES.includes(s.id)).map((s) => (
            <button key={s.id} type="button" className="tx-off-item" disabled>
              {s.label}
            </button>
          ))}
        </div>
      </footer>
    </div>
  )
}

const fmtH = (h: number) => `${Number(h.toFixed(2))} h`

function bend(a: Pt, b: Pt): string {
  const mx = (a.x + b.x) / 2
  const my = (a.y + b.y) / 2
  const nx = -(b.y - a.y) * 0.18
  const ny = (b.x - a.x) * 0.18
  return `M${a.x} ${a.y}Q${(mx + nx).toFixed(1)} ${(my + ny).toFixed(1)} ${b.x} ${b.y}`
}

function Readout(p: { here: { name: string; at: Pt }; elev: number; maxLoad: number; zoom: number; onIn: () => void; onOut: () => void; onFit: () => void }) {
  const share = Math.min(1, p.elev / p.maxLoad)
  const ticks = Array.from({ length: p.maxLoad + 1 }, (_, i) => i)
  return (
    <div className="tx-readout">
      <svg className="tx-alt" width="18" height="40" viewBox="0 0 22 64" preserveAspectRatio="none" aria-hidden="true">
        <line x1="6" y1="4" x2="6" y2="60" className="tx-alt-axis" />
        {ticks.map((t) => (
          <line key={t} x1="2" x2="6" y1={60 - (56 * t) / p.maxLoad} y2={60 - (56 * t) / p.maxLoad} className="tx-alt-axis" />
        ))}
        <path d={`M8 ${60 - 56 * share}l8 -5v10z`} className="tx-alt-needle" />
      </svg>
      <dl className="tx-read">
        <div>
          <dt className="tx-mono">At</dt>
          <dd className="tx-read-place">{p.here.name}</dd>
        </div>
        <div>
          <dt className="tx-mono">Load</dt>
          <dd className="tx-mono tx-num">{p.elev.toFixed(1)} h</dd>
        </div>
        <div>
          <dt className="tx-mono">Grid</dt>
          <dd className="tx-mono tx-num">{grid(p.here.at)}</dd>
        </div>
        <div>
          <dt className="tx-mono">Scale</dt>
          <dd className="tx-mono tx-num">{Math.round(p.zoom * 100)}%</dd>
        </div>
      </dl>
      <div className="tx-zoom" role="group" aria-label="Zoom">
        <button type="button" className="tx-btn tx-btn-sq" onClick={p.onOut} aria-label="Zoom out">
          −
        </button>
        <button type="button" className="tx-btn tx-btn-sq" onClick={p.onIn} aria-label="Zoom in">
          +
        </button>
        <button type="button" className="tx-btn" onClick={p.onFit}>
          Fit
        </button>
      </div>
    </div>
  )
}

function Customize({ c }: { c: ReturnType<typeof useCustomize<Values>> }) {
  const pop = usePopover()
  const i = VARIANTS.findIndex((v) => v.meta.id === ID)
  const next = VARIANTS[(i + 1) % VARIANTS.length].meta
  const theme = THEMES.find((t) => t.id === c.values.theme) ?? THEMES[0]
  const nextTheme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]
  return (
    <div className="tx-pop-wrap">
      <button {...pop.triggerProps} className="tx-btn">
        Customize
      </button>
      {pop.open && (
        <div {...pop.panelProps} className="tx-pop">
          <div className="tx-pop-row">
            <span className="tx-mono tx-label">Style</span>
            <a className="tx-btn" href={href({ v: next.id })}>
              Next: {next.name}
            </a>
          </div>
          <div className="tx-pop-row">
            <span className="tx-mono tx-label">Theme</span>
            <button type="button" className="tx-btn" onClick={() => c.set('theme', nextTheme.id)}>
              {theme.name}
            </button>
          </div>
          <div className="tx-pop-row">
            <span className="tx-mono tx-label">Travel</span>
            <button type="button" className="tx-btn" onClick={() => c.set('travel', c.values.travel === 'eased' ? 'instant' : 'eased')}>
              {c.values.travel === 'eased' ? 'Eased' : 'Instant'}
            </button>
          </div>
          <div className="tx-pop-row">
            <span className="tx-mono tx-label">Line labels</span>
            <button type="button" className="tx-btn" aria-pressed={c.values.labels} onClick={() => c.set('labels', !c.values.labels)}>
              {c.values.labels ? 'Shown' : 'Hidden'}
            </button>
          </div>
          <div className="tx-pop-row">
            <span className="tx-mono tx-label">Trail on map</span>
            <button type="button" className="tx-btn" aria-pressed={c.values.mapTrail} onClick={() => c.set('mapTrail', !c.values.mapTrail)}>
              {c.values.mapTrail ? 'Shown' : 'Hidden'}
            </button>
          </div>
          <div className="tx-pop-row">
            <span />
            <button type="button" className="tx-btn" onClick={c.reset} disabled={c.isDefault}>
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

