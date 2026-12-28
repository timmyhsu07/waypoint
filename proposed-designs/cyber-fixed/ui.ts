// Shared parts of the fixed Cyber design: frames, buttons, to do rows, the day bar, the logo that draws itself.
import { DAY0, daySun, noise, phase, PICS, type G, type Of } from './scenes'
import { CHARS, DRAWN, NAME, RING, W } from '../../frontend/src/gallery/kit/brandShapes'
import { elevation } from '../../frontend/src/gallery/variants/phosphor-terminal/elevation'
import { EVENTS, NOW, TODOS, WEEK, WORKSPACES, type SampleTodo } from '../../frontend/src/gallery/sample'

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
export const hm = (h: number) => { const m = Math.round((h % 1) * 60); const x = Math.floor(h); return `${(x + 11) % 12 + 1}${m ? ':' + String(m).padStart(2, '0') : ''} ${x < 12 ? 'AM' : 'PM'}` }
export const ws = (id: string) => WORKSPACES.find((w) => w.id === id)!
export const live = (id: string) => ws(id).windows.filter((w) => w.mode === 'live')
export const gb = (id: string) => live(id).reduce((n, w) => n + w.memGb, 0)
export const S: { ws: string; mail: string; done: Record<string, boolean>; dock: string; notes: string; pics: Record<string, string>; fold: Record<string, boolean> } = { ws: 'research', mail: 'm1', done: { t9: true }, dock: 'tokens', notes: '', pics: {}, fold: {} }

// ---- parts
export const btn = (t: string, first = false, act = '', on = false) => `<button class="cmd" ${act ? `data-act="${act}"` : ''} ${on ? 'aria-pressed="true"' : ''}>${first ? '<i>▸</i>' : ''}${t}</button>`
export const btns = (...l: string[]) => `<span class="cmds">${l.join('')}</span>`
export const seg = (items: [string, string, boolean][], act: string) => `<span class="seg">${items.map(([k, t, on]) => `<button data-act="${act}:${k}" aria-pressed="${on}">${t}</button>`).join('')}</span>`
/** A panel with its name in the small upright tag. */
export const fr = (tag: string, body: string, o: { focal?: boolean; cls?: string; title?: string; right?: string; style?: string } = {}) =>
  `<section class="fr ${o.cls || ''}" ${o.focal ? 'data-focal' : ''} style="--tag:${tag.length};${o.style || ''}"><span class="tag">${tag}</span>${o.title ? `<div class="hd"><h2>${o.title}</h2><span class="com">${o.right || ''}</span></div>` : ''}${body}</section>`
export const kv = (k: string, v: string) => `<p class="kv"><span class="k">${k}:</span> ${v}</p>`
export const bar = (n: number, len: number, c = 'fg') => `<span class="bar"><b style="color:var(--${c})">${'█'.repeat(Math.round(n * len))}</b>${'░'.repeat(len - Math.round(n * len))}</span>`
export const slot = (page: string, cls = '') => { const p = S.pics[page] ?? PIC_AT[page]; return p && p !== 'none' ? `<div class="pic ${cls}"><canvas data-pic="${p}" aria-hidden="true"></canvas></div>` : `<div class="pic ${cls}"></div>` }
export const PIC_AT: Record<string, string> = { map: 'solar', today: 'moon', workspaces: 'solar', notes: 'drive', inbox: 'sunset', calendar: 'earth', prep: 'galaxy' }

const IC = { play: 'M3 2l9 5.500L3 13z', edit: 'M2 13l1-3.500L10 2.500l2.500 2.500L5.500 12zM8.500 4l2.500 2.500', del: 'M2.500 4h10M5.500 4V2.500h4V4M4 4l.7 9h5.600L11 4M6.300 6.500v4M8.700 6.500v4' }
const ic = (k: keyof typeof IC, l: string) => `<button class="ic" aria-label="${l}" title="${l}"><svg viewBox="0 0 15 15"><path d="${IC[k]}" ${k === 'play' ? 'fill="currentColor"' : ''}/></svg></button>`
/** The day a to do is due: a red box when it is late or marked high, plain otherwise. */
export const due = (t: SampleTodo) => { const late = /^Late (\d+)d/.exec(t.when); return `<span class="due" ${late || t.urgent ? 'data-hot' : ''}>${late ? `${late[1]} days late` : t.when}</span>` }
const len = (s: string) => s.replace('m', ' min').replace(/(\d)h$/, '$1 h')
export const todo = (t: SampleTodo, o: { small?: boolean; topic?: boolean } = {}) =>
  `<div class="td" ${S.done[t.id] ? 'data-done' : ''}><button class="ck" data-act="done:${t.id}" aria-pressed="${!!S.done[t.id]}" aria-label="Done">${S.done[t.id] ? '[x]' : '[ ]'}</button><div class="tt"><b>${esc(t.text)}</b>${o.topic === false ? '' : `<span><i style="color:var(--${t.ws})">#${t.ws}</i> <span class="com">${len(t.length)}</span></span>`}</div>${due(t)}${o.small ? '' : `<span class="ics">${ic('play', 'Start the timer')}${ic('edit', 'Edit')}${ic('del', 'Delete')}</span>`}</div>`
export const RANK = ['t7', 't2', 't3', 't4', 't6', 't8', 't5', 't1', 't9']
export const tasks = () => RANK.map((id) => TODOS.find((t) => t.id === id)!)
export const add = (ph = '') => `<label class="add"><span class="osd">+</span><input placeholder="${ph || 'new to do #research fri 90m'}" aria-label="New to do"></label>`

// ---- the day
export const [FROM, TO] = [8, 22]
export const pct = (h: number) => ((h - FROM) / (TO - FROM)) * 100
/** The day bar: a thin line that fills, and at each event a building (or a few) from Wireframe terminal. */
export const dayBar = (kind: 'one' | 'block' | 'arc', high: number) =>
  `<div class="day" data-kind="${kind}" style="--high:${high}px"><canvas data-day="${kind}" aria-hidden="true"></canvas>${EVENTS.map((e) => `<div class="dl" ${e.end <= NOW.hour ? 'data-past' : ''} style="left:${pct(e.start)}%"><span>${hm(e.start)}</span><b>${esc(e.title)}</b></div>`).join('')}
  <div class="ln"><i style="width:${pct(NOW.hour)}%"></i>${EVENTS.map((e) => `<u ${e.end <= NOW.hour ? 'data-past' : ''} style="left:${pct(e.start)}%;width:${pct(e.end) - pct(e.start)}%"></u>`).join('')}</div><span class="now" style="left:${pct(NOW.hour)}%"><b>now</b></span>
  <div class="hr">${Array.from({ length: 15 }, (_, i) => `<span style="left:${(i / 14) * 100}%">${hm(FROM + i)}</span>`).join('')}</div></div>`

const LOOKS = [3, 11, 22, 7]
export function drawDay(kind: string, g: G, w: number, h: number, t: number, of: Of) {
  const foot = h - 1
  const x = (hr: number) => (pct(hr) / 100) * w
  if (kind === 'arc') {
    // Sunrise and sunset in New Brunswick on 14 December: 7:13 AM and 4:32 PM.
    const [r, s] = [7.22, 16.53]
    const at = (hr: number): [number, number] => [x(hr), foot - 8 - Math.sin(((hr - r) / (s - r)) * Math.PI) * (h - 30)]
    g.font = "400 10px 'JetBrains Mono',monospace"; g.textAlign = 'center'; g.textBaseline = 'middle'
    for (let q = Math.max(FROM, r); q <= s; q += 0.11) { const [a, b] = at(q); g.fillStyle = of('--sunTop'); g.fillText('·', a, b) }
    const { age } = phase(DAY0)
    const [mx, my, mr] = [x(NOW.hour) + 54, 24, 11]
    g.fillStyle = `color-mix(in srgb, ${of('--moon')} 16%, ${of('--bg')})`; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill()
    g.fillStyle = of('--moon'); g.beginPath(); g.arc(mx, my, mr, -Math.PI / 2, Math.PI / 2); const k = Math.cos((age * Math.PI) / 180); g.ellipse(mx, my, Math.abs(k) * mr, mr, 0, Math.PI / 2, -Math.PI / 2, k > 0); g.fill()
    const [a, b] = at(s); g.fillStyle = of('--com'); g.fillText('sunset 4:32', a - 6, b - 12)
  }
  const mix = (c: string, n: number, d = '--bg') => `color-mix(in srgb, ${of(c)} ${n}%, ${of(d)})`
  EVENTS.forEach((e, i) => {
    const past = e.end <= NOW.hour
    const wide = kind !== 'block' ? 34 : Math.max(30, x(e.end) - x(e.start))
    const hue = past ? '--com' : '--osd'
    const coat = { bg: of('--panel'), wall: mix(hue, past ? 9 : 14, '--panel'), edge: mix(hue, past ? 62 : 100), line: mix(hue, 30), warm: mix(past ? '--com' : '--sunOn', past ? 60 : 100), cool: mix(past ? '--com' : '--key', past ? 45 : 100), band: mix(hue, past ? 40 : 85), core: '#fff', rooms: past ? 0.16 : 0.62, bands: !past }
    const top = kind === 'arc' ? h * 0.52 : h - 12
    let left = x(e.start)
    for (let q = 0; left < x(e.start) + wide - 14; q++) {
      const bw = kind !== 'block' ? 34 : Math.min(x(e.start) + wide - left, 24 + noise(i, q) * 14)
      elevation(g, kind !== 'block' ? LOOKS[i] : Math.floor(noise(i * 7 + q, 4) * 30), left, foot, bw, top * (kind !== 'block' ? 0.94 : 0.55 + noise(q + 3, i) * 0.4), i * 13 + q, coat, past ? 0 : t)
      left += bw + 2
    }
  })
}
/** Buildings for a workspace's windows: as high as the memory they take, dark when closed. */
export function drawStreet(id: string, g: G, w: number, h: number, t: number, of: Of) {
  const list = ws(id).windows
  const mix = (c: string, n: number, d = '--panel') => `color-mix(in srgb, ${of(c)} ${n}%, ${of(d)})`
  const step = w / list.length
  list.forEach((win, i) => {
    const on = win.mode === 'live'
    const hue = on ? `--${id}` : '--com'
    const z = on ? 26 + (win.memGb / 0.7) * (h - 44) : 24
    elevation(g, (i * 11 + id.length * 5) % 30, step * i + step / 2 - 31, h - 1, 62, z, i * 17 + 3, { bg: of('--panel'), wall: mix(hue, on ? 13 : 7), edge: mix(hue, on ? 100 : 55), line: mix(hue, 30), warm: mix('--sunOn', on ? 100 : 20), cool: mix('--key', on ? 100 : 20), band: mix(hue, on ? 80 : 30), core: '#fff', rooms: on ? 0.55 : 0.04, bands: on }, on ? t : 0)
  })
}

// ---- the logo: characters first, then the drawn one
const NM = NAME.split('\n')
export const logo = (big = false) => `<div class="logo" ${big ? 'data-big' : ''} data-logo aria-label="Waypoint"><div class="la" aria-hidden="true"><span class="mk"><pre class="r"></pre><pre class="w"></pre></span><pre class="nm"></pre></div><div class="lb" aria-hidden="true"><svg viewBox="7 7 85 85"><path class="r" d="${RING}"/><path class="w" d="${W}"/></svg><svg class="nm" viewBox="${DRAWN.zen.box}"><path d="${DRAWN.zen.d}"/></svg></div><i class="scan"></i></div>`
let stop = 0
export function playLogo(el: HTMLElement, way: string, still: boolean) {
  const my = ++stop
  const [r, w, n] = [el.querySelector<HTMLElement>('.la .r')!, el.querySelector<HTMLElement>('.la .w')!, el.querySelector<HTMLElement>('.la .nm')!]
  const [R0, W0] = [CHARS.small.ring.split('\n'), CHARS.small.w.split('\n')]
  const wide = Math.max(...NM.map((l) => l.length))
  const set = (f: (c: string, x: number, y: number, k: number) => string) => {
    const go = (rows: string[], span: number, off: number) => rows.map((l, y) => [...l].map((c, x) => (c === ' ' ? ' ' : f(c, off + (x / span) * (1 - off), y / rows.length, x * 31 + y * 7))).join('')).join('\n')
    r.textContent = go(R0, 180, 0); w.textContent = go(W0, 180, 0); n.textContent = go(NM, wide, 0.2)
  }
  el.style.setProperty('--b', '0'); el.style.setProperty('--a', '1'); el.style.setProperty('--cut', '0%'); el.dataset.way = way
  if (still) { el.style.setProperty('--b', '1'); el.style.setProperty('--a', '0'); el.style.setProperty('--cut', '100%'); el.dataset.way = ''; return }
  const t0 = performance.now()
  const JUNK = '@#%&W$MJL7'
  const step = (now: number) => {
    if (my !== stop || !el.isConnected) return
    const t = (now - t0) / 1000
    const draw = Math.min(1, t / 0.95)
    if (way === 'type') set((c, x) => (x < draw ? c : x < draw + 0.03 ? '█' : ' '))
    else if (way === 'noise') set((c, x, y, k) => (t < 0.12 + noise(k, 1) * 0.8 ? (noise(k, Math.floor(t * 22)) < 0.35 + t ? JUNK[Math.floor(noise(k, Math.floor(t * 22) + 3) * JUNK.length)] : ' ') : c))
    else set((c, _x, y) => (y < draw ? c : y < draw + 0.16 ? '░' : ' '))
    // Then it turns into the drawn one.
    const k = Math.max(0, Math.min(1, (t - 1.15) / 0.6))
    if (way === 'type') el.style.setProperty('--cut', `${k * 100}%`), el.style.setProperty('--b', k > 0 ? '1' : '0')
    else if (way === 'noise') el.style.setProperty('--b', String(k * k)), el.style.setProperty('--a', String(1 - k)), k > 0 && set((c, _x, _y, q) => (noise(q, 9) > k ? c : ' '))
    else el.style.setProperty('--cut', `${k * 100}%`), el.style.setProperty('--b', k > 0 ? '1' : '0')
    if (t < 1.85) requestAnimationFrame(step)
    else el.style.setProperty('--a', '0'), el.style.setProperty('--b', '1'), (el.dataset.way = '')
  }
  requestAnimationFrame(step)
}

// ---- the frame around every page
const NAV: [string, string, number?][] = [['today', 'Today', 8], ['map', 'Map'], ['workspaces', 'Workspaces'], ['notes', 'Notes'], ['inbox', 'Inbox', 5], ['calendar', 'Calendar'], ['prep', 'Prep', 4], ['sync', 'Sync'], ['settings', 'Settings']]
export const shell = (page: string, main: string) => `<header class="top"><div class="fo"><button class="plate go">START ▶ <b>25:00</b></button><small>Focus timer</small></div>${logo()}<div class="end"><button class="plate">SEARCH <kbd>⌘K</kbd></button><button class="plate">CONTROL</button></div>
<div class="rail"><nav aria-label="Pages in the design">${NAV.map(([id, n, c]) => `<button data-page="${id}" ${id === page ? 'aria-current="page"' : ''} ${id === 'sync' || id === 'settings' ? 'disabled title="Not part of this file"' : ''}>${n}${c ? ` ${c}` : ''}</button>`).join('')}</nav></div></header>
<main class="mn" data-of="${page}">${main}</main>
<footer class="ft"><div class="cli"><b class="osd">waypoint ❯</b><input placeholder="type a command, or help" aria-label="Command line"><kbd>/</kbd></div><div class="rd"><span class="clk">${NOW.dateShort} <b>5<i>:</i>20 PM</b></span><span>Memory <b>3.5</b> GB open</span><span>Tokens <b>3.1K</b> of 50K today</span><span class="com">5:14 PM</span><span>Filed Chrome to Research</span><span class="r com">Google synced 2 min ago</span><span class="com">Build 0.19</span></div></footer>`
export { daySun, PICS, WEEK, EVENTS, NOW, TODOS, WORKSPACES }
