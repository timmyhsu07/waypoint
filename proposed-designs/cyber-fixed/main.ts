import { drawDay, drawStreet, daySun, esc, logo, PIC_AT, PICS, playLogo, S, shell } from './ui'
import { dueLine, dueList, mirror, NOTE0, PAGES } from './pages'
declare const THUMBS: Record<string, string>
type Of = (v: string) => string
const $ = <T extends HTMLElement = HTMLElement>(q: string, r: ParentNode = document) => r.querySelector<T>(q)
const $$ = <T extends HTMLElement = HTMLElement>(q: string, r: ParentNode = document) => [...r.querySelectorAll<T>(q)]

// ---- what is picked
const KEY = 'waypoint-cyber-fixed'
const P: { pick: Record<string, string>; note: Record<string, string>; pics: Record<string, string>; all: string } = { pick: {}, note: {}, pics: {}, all: '' }
try { Object.assign(P, JSON.parse(localStorage.getItem(KEY) || '{}')) } catch { /* a private window */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(P)) } catch { /* same */ } }
S.pics = P.pics; S.notes = NOTE0
const LOGOS: [string, string, string, boolean?][] = [
  ['type', 'Typed, then wiped', 'The characters are typed from left to right. Then a line of light runs over them and leaves the drawn logo behind it.', true],
  ['noise', 'Out of noise', 'Characters flicker at random until each finds its place. Then they fall away one by one while the drawn logo comes up under them.'],
  ['scan', 'Row by row', 'The characters come in row by row, from the top, like an old screen. The drawn logo follows the same way.'],
]
const TABS: [string, string][] = [['logo', 'Logo'], ...PAGES.map((p) => [p.id, p.name] as [string, string]), ['pictures', 'Pictures']]
const NEED = ['logo', ...PAGES.map((p) => p.id)]
const at: Record<string, string> = { logo: 'type' }
PAGES.forEach((p) => (at[p.id] = P.pick[p.id] || p.vers[0].id))
let tab = 'map'
const h = location.hash.slice(1).split('/')
if (TABS.some((t) => t[0] === h[0])) tab = h[0]
if (h[1] && PAGES.find((p) => p.id === h[0])?.vers.some((v) => v.id === h[1])) at[h[0]] = h[1]
let still = matchMedia('(prefers-reduced-motion: reduce)').matches

// ---- pictures: one clock for all of them
const root = document.documentElement
const VARS = new Map<string, string>()
const of: Of = (v) => { let c = VARS.get(v); if (c === undefined) { c = getComputedStyle($('.cy')!).getPropertyValue(v).trim() || '#f0b32a'; VARS.set(v, c) } return c }
type Live = { c: HTMLCanvasElement; ms: number; last: number; draw: (g: CanvasRenderingContext2D, w: number, h: number, t: number) => void }
let shown: Live[] = []
function collect() {
  shown = $$<HTMLCanvasElement>('canvas').map((c) => {
    const { pic, day, street } = c.dataset
    if (day) return { c, ms: 900, last: -1, draw: (g, w, hh, t) => drawDay(day, g, w, hh, t, of) }
    if (street) return { c, ms: 900, last: -1, draw: (g, w, hh, t) => drawStreet(street, g, w, hh, t, of) }
    if (pic === 'day') return { c, ms: 190, last: -1, draw: (g, w, hh, t) => daySun(g, w, hh, t, of) }
    return { c, ms: PICS[pic!].ms, last: -1, draw: (g, w, hh, t) => PICS[pic!].draw(g, w, hh, t, of) }
  })
}
const T0 = performance.now()
function paint(now: number, all = false) {
  for (const s of shown) {
    if (!all && (s.last >= 0 && (still || now - s.last < s.ms))) continue
    const w = s.c.clientWidth, hh = s.c.clientHeight
    if (!w || !hh) continue
    const box = s.c.getBoundingClientRect()
    if (!all && s.last >= 0 && (box.bottom < 0 || box.top > innerHeight)) continue
    const k = Math.min(3, Math.max(1, (box.width / w) * devicePixelRatio))
    const [W, H] = [Math.round(w * k), Math.round(hh * k)]
    if (s.c.width !== W || s.c.height !== H) { s.c.width = W; s.c.height = H }
    const g = s.c.getContext('2d')!
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, hh)
    s.draw(g, w, hh, still ? 0 : (now - T0) / 1000)
    s.last = now
  }
}
const loop = (now: number) => { if (!document.hidden) paint(now); requestAnimationFrame(loop) }

// ---- the Map's lines
function wire() {
  const m = $('.cy .map'); const svg = $('.cy .wires') as unknown as SVGSVGElement
  if (!m || !svg) return
  const z = m.getBoundingClientRect(); const k = z.width / m.offsetWidth
  const r = (e: Element) => { const b = e.getBoundingClientRect(); return { l: (b.left - z.left) / k, r: (b.right - z.left) / k, t: (b.top - z.top) / k, b: (b.bottom - z.top) / k } }
  const now = r($('.nowp, .nowbar', m)!)
  const kind = m.classList[1]
  let out = ''
  $$('[data-wire]', m).forEach((p, i) => {
    const id = p.dataset.wire!; const a = r(p); const c = r($(`[data-ws="${id}"]`, m)!); const y = (a.t + a.b) / 2
    let d = ''; let end: [number, number] = [0, 0]
    if (kind === 'a') { const x = Math.max(a.r + 24, c.l + (c.r - c.l) * 0.62 + i * 9); const to = c.b < y ? c.b : c.t; d = `M${now.r} ${y}H${a.l}M${a.r} ${y}H${x}V${to}`; end = [x, to] }
    else if (kind === 'b') { if (c.l - now.r < 60) d = `M${now.r} ${y}H${c.l}`; else { const g = c.t - 8 - (i % 2) * 0; d = `M${now.r} ${g}H${c.l - 13}V${y}H${c.l}` } end = [c.l, y] }
    else if (kind === 'c') { const x = a.l + 18; d = `M${x} ${now.b}V${c.t}`; end = [x, c.t] }
    else if (id === 'prep') { const x = (c.l + c.r) / 2; d = `M${x} ${now.b}V${c.t}`; end = [x, c.t] }
    else { const L = c.r < now.l; const [x0, x1] = L ? [now.l, c.r] : [now.r, c.l]; const y0 = now.t + 40 + (y > now.b ? 60 : 0); const x = (x0 + x1) / 2; d = `M${x0} ${y0}H${x}V${y}H${x1}`; end = [x1, y] }
    const s = `stroke:var(--${id})`
    out += `<path d="${d}" style="${s}"/><path class="fl" d="${d.replace(/^M[^M]*M/, 'M')}" style="animation-delay:${-i * 1.1}s"/><rect x="${end[0] - 3}" y="${end[1] - 3}" width="6" height="6" style="fill:var(--${id})"/>`
  })
  svg.innerHTML = out
}

// ---- the design on its stage
const page = () => PAGES.find((p) => p.id === tab)
let first = true
function stage(again = false) {
  const el = $('#stage')!
  const pg = page()
  if (pg) {
    const v = pg.vers.find((x) => x.id === at[tab])!
    const keepLogo = !again && !first && $('.cy .logo', el)
    el.innerHTML = `<div class="cy" data-cy>${shell(tab, v.html())}</div>`
    playLogo($('.cy .logo')!, at.logo, still || !!keepLogo)
    first = false
  } else if (tab === 'logo') {
    el.innerHTML = `<div class="cy lg" data-cy>${logo(true)}<p class="com">It plays once when Waypoint opens. On every other page change the drawn logo just stays.</p></div>`
    playLogo($('.cy .logo')!, at.logo, still)
  } else {
    el.innerHTML = `<div class="cy pg" data-cy>${Object.entries(PICS).map(([k, p]) => `<figure><div class="pic"><canvas data-pic="${k}" aria-hidden="true"></canvas></div><figcaption><b>${p.name}</b><span>${p.what}</span><span class="osd">${PAGES.filter((q) => (P.pics[q.id] ?? PIC_AT[q.id]) === k).map((q) => q.name).join(', ') || 'Not used yet'}</span></figcaption></figure>`).join('')}</div>`
  }
  fit(); collect(); wire(); paint(performance.now(), true)
}
function fit() {
  const el = $('#stage')!; const cy = $('.cy')!
  const w = el.clientWidth
  const full = document.body.hasAttribute('data-full')
  const k = tab === 'pictures' || tab === 'logo' ? Math.min(1, Math.max(0.6, w / 1440)) : full ? Math.min(w / 1440, innerHeight / 900) : Math.max(0.5, Math.min(w / 1440, 1.25))
  cy.style.zoom = String(k)
}

// ---- the panel beside it
function panel() {
  const pg = page()
  $('#tabs')!.innerHTML = TABS.map(([k, n]) => `<button data-tab="${k}" aria-pressed="${k === tab}">${n}${P.pick[k] ? ' <i>✓</i>' : ''}</button>`).join('')
  const vers: { id: string; name: string; what: string; best?: boolean }[] = pg ? pg.vers : tab === 'logo' ? LOGOS.map(([id, name, what, best]) => ({ id, name, what, best })) : []
  $('#side')!.innerHTML = `<h2>${TABS.find((t) => t[0] === tab)![1]}</h2><p>${pg ? pg.ask : tab === 'logo' ? 'Characters first, then they turn into the logo of Cyber + Mono. Three ways to do it.' : 'Six pictures for seven pages. Each page’s own panel has a list to change its picture. The planets, the Moon and the Sun stand where they really are on the sample day, 14 December 2026; only distances and sizes are squeezed so that all fit.'}</p>
  ${vers.map((v, i) => `<div class="v" data-v="${v.id}" ${at[tab] === v.id ? 'data-on' : ''}><button class="see" data-see="${v.id}" aria-pressed="${at[tab] === v.id}">${THUMBS[`${tab}-${v.id}`] ? `<img src="${THUMBS[`${tab}-${v.id}`]}" alt="">` : ''}<b>${i + 1}. ${v.name}</b>${v.best ? '<em>my suggestion</em>' : ''}<span>${v.what}</span></button><label><input type="radio" name="pick" value="${v.id}" ${P.pick[tab] === v.id ? 'checked' : ''}> Pick this one</label></div>`).join('')}
  ${pg ? `<label class="f">Picture on this page<select id="pic">${Object.entries(PICS).map(([k, p]) => `<option value="${k}" ${(P.pics[tab] ?? PIC_AT[tab]) === k ? 'selected' : ''}>${p.name}</option>`).join('')}<option value="none" ${P.pics[tab] === 'none' ? 'selected' : ''}>No picture</option></select></label>` : ''}
  ${tab === 'logo' ? '<button id="again">Play it again</button>' : ''}
  <label class="f">What to change<textarea id="nt" placeholder="${pg ? 'For example: 1, with the bottom of 3' : 'Anything to change'}">${esc(P.note[tab] || '')}</textarea></label>`
  $('#cnt')!.textContent = `${NEED.filter((k) => P.pick[k]).length} of ${NEED.length} picked`
}
const go = (t: string) => { tab = t; history.replaceState(null, '', `#${t}`); panel(); stage(); $('#side')!.scrollTop = 0 }

function text() {
  const line = (k: string, n: string) => { const v = k === 'logo' ? LOGOS.find((l) => l[0] === P.pick[k])?.[1] : PAGES.find((p) => p.id === k)?.vers.find((x) => x.id === P.pick[k])?.name; const pic = PAGES.some((p) => p.id === k) ? ` Picture: ${P.pics[k] === 'none' ? 'none' : PICS[P.pics[k] ?? PIC_AT[k]].name}.` : ''; const nt = (P.note[k] || '').trim(); return `- ${n}: ${k === 'pictures' ? '' : v ? `${v}.` : 'not picked.'}${pic}${nt ? ` Note: ${nt}` : ''}` }
  return `Cyber, fixed: my picks\n\n${TABS.filter(([k]) => k !== 'pictures' || P.note.pictures?.trim()).map(([k, n]) => line(k, n)).join('\n')}`
}
document.addEventListener('click', async (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return
  const d = b.dataset
  if (d.tab) return go(d.tab), $(`#tabs [data-tab=${d.tab}]`)!.focus()
  if (d.see) { at[tab] = d.see; panel(); stage(tab === 'logo'); $(`[data-see=${d.see}]`)?.focus({ preventScroll: true }); return }
  if (d.page && PAGES.some((p) => p.id === d.page)) return go(d.page)
  if (b.id === 'again') return playLogo($('.cy .logo')!, at.logo, still)
  if (b.id === 'full') { document.body.toggleAttribute('data-full'); fit(); wire(); paint(performance.now(), true); return }
  if (b.id === 'mot') { still = !still; root.classList.toggle('still', still); b.textContent = still ? 'Motion off' : 'Motion on'; return }
  if (b.id === 'fill') { NEED.forEach((k) => (P.pick[k] ??= k === 'logo' ? 'type' : PAGES.find((p) => p.id === k)!.vers.find((v) => v.best)!.id)); keep(); panel(); return say('The rest is filled in with my suggestions.') }
  if (b.id === 'copy') { let ok = true; try { await navigator.clipboard.writeText(text()) } catch { const a = document.createElement('textarea'); a.value = text(); document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove() } const n = NEED.filter((k) => !P.pick[k]).length; if (!ok) { ($('#dlg') as HTMLDialogElement).showModal(); $('#out')!.textContent = text() } return say(ok ? `Copied. Paste it in the chat.${n ? ` ${n} not picked yet.` : ''}` : '') }
  const act = d.act; if (!act) return
  const [k, v] = act.split(':')
  if (k === 'done') { S.done[v] = !S.done[v]; stage() }
  else if (k === 'ws') { S.ws = v; stage() }
  else if (k === 'open') { S.ws = v; go('workspaces') }
  else if (k === 'mail') { S.mail = v; stage() }
  else if (k === 'dock') { S.dock = v; stage() }
  else if (k === 'tpl') { const t = $<HTMLTextAreaElement>('#note')!; const s = '[Class/Topic] -> [specific name of assignment] -> [Month Date]'; S.notes = t.value.replace(/\n*$/, '\n') + s; t.value = S.notes; type(); t.focus(); t.setSelectionRange(t.value.length - s.length, t.value.length - s.length + 13); t.scrollTop = t.scrollHeight }
  if (d.act) $(`.cy [data-act="${act}"]`)?.focus({ preventScroll: true })
})
const say = (s: string) => { $('#said')!.textContent = s }
function type() {
  const t = $<HTMLTextAreaElement>('#note')!; S.notes = t.value
  const m = $('.cy .mir')!; m.innerHTML = mirror(S.notes, m.dataset.marks === 'true'); m.scrollTop = t.scrollTop
  const l = $('[data-due]'); if (l) l.innerHTML = l.dataset.due === 'list' ? dueList() : dueLine()
}
document.addEventListener('scroll', (e) => { const t = e.target as HTMLElement; if (t.id === 'note') $('.cy .mir')!.scrollTop = t.scrollTop }, true)
document.addEventListener('input', (e) => { const t = e.target as HTMLTextAreaElement; if (t.id === 'note') type(); else if (t.id === 'nt') { P.note[tab] = t.value; keep() } })
document.addEventListener('change', (e) => {
  const t = e.target as HTMLInputElement
  if (t.name === 'pick') { P.pick[tab] = t.value; keep(); if (at[tab] !== t.value) { at[tab] = t.value; stage(tab === 'logo') } panel(); $<HTMLInputElement>(`input[value=${t.value}]`)?.focus({ preventScroll: true }) }
  else if (t.id === 'pic') { P.pics[tab] = t.value; keep(); stage() }
})
document.addEventListener('keydown', (e) => {
  if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName) || e.metaKey || e.ctrlKey || e.altKey) return
  if (e.key === 'Escape' && document.body.hasAttribute('data-full')) return $('#full')!.click()
  if (e.key === 'f') return $('#full')!.click()
  $$('[data-see]')[+e.key - 1]?.click()
})
addEventListener('resize', () => { fit(); wire(); paint(performance.now(), true) })
root.classList.toggle('still', still); $('#mot')!.textContent = still ? 'Motion off' : 'Motion on'
panel(); stage(true); requestAnimationFrame(loop)
document.fonts.ready.then(() => { wire(); paint(performance.now(), true) })
;(window as any).__go = (t: string, v?: string) => { if (v) at[t] = v; go(t) }
