import { DRAW, noise } from './dots'
import { MARKS, shapes, type Mark } from './marks'
import { dues, esc, inks, mirror, NC, NOTE0, PAGES, S, shell, svg } from './pages'
const $ = <T extends HTMLElement = HTMLElement>(q: string, r: ParentNode = document) => r.querySelector<T>(q)
const $$ = <T extends HTMLElement = HTMLElement>(q: string, r: ParentNode = document) => [...r.querySelectorAll<T>(q)]
const KEY = 'waypoint-serious-3'
type St = { mark: string; look: string; tone: string; ok: Record<string, boolean>; note: Record<string, string>; chosen: Record<string, boolean> }
const P: St = { mark: 'lean', look: 'grid', tone: 'amber', ok: {}, note: {}, chosen: {} }
try { Object.assign(P, JSON.parse(localStorage.getItem(KEY) || '{}')) } catch { /* private window */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(P)) } catch { /* same */ } }
S.notes = NOTE0
const LOOKS: [string, string, string][] = [
  ['hq', 'Headquarters', 'The most corporate one. A solid bar with the name cut into it, heavy headings, and one kind of cut corner on everything.'],
  ['grid', 'Exchange', 'One seamless grid from edge to edge, like a trading desk. The smallest header and the most room for content.'],
  ['tower', 'Tower', 'The pages stand at the left, and every page has its name in large letters over a thick rule.'],
  ['file', 'Dossier', 'A printed report: thick rules, large names, no boxes, and one mark in the accent color for what is picked.'],
  ['lines', 'Lines', 'From last time. No boxes; a thin line starts each part.'],
  ['plates', 'Plates', 'From last time. Each part lies on a slightly lighter plate.']]
const TONES: [string, string, string][] = [
  ['crimson', 'Crimson', 'Black, one red and bone white. Workspaces are quiet tints, so red stays the only strong color.'], ['midnight', 'Midnight', 'Blue black with cool white, and red for the present.'], ['steel', 'Steel', 'Cold gray, a little lighter than black, with brass for the present.'], ['olive', 'Olive', 'Dark green gray, like old field equipment.'], ['paper', 'Paper', 'The only light one: black ink and red on warm gray paper.'],
  ['bone', 'Bone', 'Warm white text, amber for the present, green for what is picked.'], ['amber', 'Amber', 'The Orbital colors without the glow.'], ['white', 'White', 'White on black, and red only for what is late.']]
const CHIP: Record<string, [string, string, string]> = { crimson: ['#060404', '#cc241a', '#f6efe4'], midnight: ['#05070c', '#e4483a', '#9fc2ff'], steel: ['#0a0c0e', '#e2b04a', '#8fd0d8'], olive: ['#070805', '#c9b53f', '#b6cc62'], paper: ['#e6e1d6', '#b3231a', '#0d0c0b'], bone: ['#050506', '#e0a63a', '#4fd796'], amber: ['#050506', '#f0b32a', '#47ffa9'], white: ['#050506', '#fff', '#868a8e'] }
const TABS: [string, string][] = [['mark', 'Wordmark'], ...PAGES.map((p) => [p.id, p.name] as [string, string])]
let tab = TABS.some((t) => t[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'map'
let still = matchMedia('(prefers-reduced-motion: reduce)').matches
const mark = () => MARKS.find((m) => m.id === P.mark)!

// Colors are read once from each design on the stage: the comparison shows six at a time.
const VARS = new Map<Element, Map<string, string>>()
const colors = (el: Element) => { const root = el.closest('.cy')!; let m = VARS.get(root); if (!m) VARS.set(root, (m = new Map())); return (v: string) => { let c = m.get(v); if (c === undefined) { const probe = document.createElement('i'); probe.style.color = `var(${v})`; root.append(probe); c = getComputedStyle(probe).color; probe.remove(); m.set(v, c) } return c } }

// ---- the wordmark: characters typed inside its exact outline, then a line of light leaves it solid
const CHARS = '@#%8&WM$'
function logo(c: HTMLCanvasElement, m: Mark, t: number) {
  const h = c.clientHeight || 42
  const s = shapes(m, h - 2)
  const wide = Math.ceil(s.wide) + 3
  const box = c.getBoundingClientRect()
  c.style.width = `${wide}px`
  const k = Math.min(4, Math.max(1, (box.height / h) * devicePixelRatio))
  if (c.width !== Math.round(wide * k) || c.height !== Math.round(h * k)) { c.width = Math.round(wide * k); c.height = Math.round(h * k) }
  const g = c.getContext('2d')!
  g.setTransform(k, 0, 0, k, k, k); g.clearRect(-1, -1, wide, h)
  const of = colors(c)
  const [ink, ring] = [of('--lw'), of('--lr')]
  const typed = Math.min(1, t / 1.1) * wide
  const wipe = Math.max(0, Math.min(1, (t - 1.35) / 0.7)) * wide
  const solid = (x0: number, x1: number, f: () => void) => { if (x1 <= x0) return; g.save(); g.beginPath(); g.rect(x0 - 1, -1, x1 - x0 + 1, h); g.clip(); f(); g.restore() }
  solid(0, wipe, () => { g.fillStyle = ring; g.fill(s.ring); g.fillStyle = ink; g.fill(s.w); g.fill(s.name, 'evenodd') })
  if (wipe < wide) {
    const [cw, ch] = h > 90 ? [h / 26, h / 17] : [3.1, 5.1]
    g.font = `700 ${ch * 1.12}px 'IBM Plex Mono', monospace`; g.textBaseline = 'top'; g.textAlign = 'left'
    for (const [p, color] of [[s.ring, ring], [s.w, ink], [s.name, ink]] as const) solid(wipe, typed, () => {
      g.clip(p, 'evenodd')
      g.fillStyle = color; g.globalAlpha = 0.3; g.fillRect(wipe, 0, typed - wipe, h); g.globalAlpha = 1
      for (let y = 0, j = 0; y < h; y += ch, j++) { let l = ''; const i0 = Math.floor(wipe / cw); for (let i = i0; i * cw < typed; i++) { const near = typed - i * cw < cw * 9 && t < 1.1; l = CHARS[Math.floor(noise(i, j + (near ? Math.floor(t * 24) : 0)) * CHARS.length)]; g.fillText(l, i * cw, y - ch * 0.08, cw * 1.02) } }
    })
    g.fillStyle = ink
    if (t < 1.1) g.fillRect(typed, 0, Math.max(2, cw), h - 2)
    else if (wipe > 0) g.fillRect(wipe - 1, -1, Math.max(1.5, h / 60), h)
  }
}

type Live = { c: HTMLCanvasElement; ms: number; last: number }
let shown: Live[] = []
let logos: { c: HTMLCanvasElement; from: number; done: boolean }[] = []
const T0 = performance.now()
function paint(now: number, all = false) {
  for (const l of logos) { if (l.done && !all) continue; const t = still ? 9 : (now - l.from) / 1000; logo(l.c, mark(), l.done ? 9 : t); if (t > 2.2) l.done = true }
  for (const s of shown) {
    if (!all && s.last >= 0 && (still || now - s.last < s.ms)) continue
    const w = s.c.clientWidth, h = s.c.clientHeight
    if (!w || !h) continue
    const k = Math.min(3, Math.max(1, (s.c.getBoundingClientRect().width / w) * devicePixelRatio))
    const [W, H] = [Math.round(w * k), Math.round(h * k)]
    if (s.c.width !== W || s.c.height !== H) { s.c.width = W; s.c.height = H }
    const g = s.c.getContext('2d')!
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); g.globalAlpha = 1
    DRAW[s.c.dataset.pic!][0](g, w, h, still ? 0 : (now - T0) / 1000, colors(s.c)); s.last = now
  }
}
const loop = (now: number) => { if (!document.hidden) paint(now); requestAnimationFrame(loop) }

const wire = () => $$('.cy .map').forEach(wires)
function wires(m: HTMLElement) {
  const sv = $('.wires', m)!
  const z = m.getBoundingClientRect(), k = z.width / m.offsetWidth
  const r = (e: Element) => { const b = e.getBoundingClientRect(); return { l: (b.left - z.left) / k, r: (b.right - z.left) / k, t: (b.top - z.top) / k, b: (b.bottom - z.top) / k } }
  const from = r($('.lft', m)!).r + 6
  sv.innerHTML = $$('[data-wire]', m).map((p, i) => { const id = p.dataset.wire!, a = r(p), c = r($(`[data-ws="${id}"]`, m)!), y = Math.round((a.t + a.b) / 2) + 0.5; const up = c.b < y; const x = Math.round(Math.max(a.r + 20, c.l + (c.r - c.l) * 0.66 + i * 10)) + 0.5; const to = up ? c.b + 2 : c.t; return `<path d="M${from} ${y}H${a.l}M${a.r} ${y}H${x}V${to}" style="stroke:var(--${id})"/><rect x="${x - 2.5}" y="${to - 2.5}" width="5" height="5" style="fill:var(--${id})"/><rect x="${from - 2.5}" y="${y - 2.5}" width="5" height="5" style="fill:var(--${id})"/>` }).join('')
}

const cyTag = (inner: string, cls = '', look = P.look) => `<div class="cy ${cls}" data-look="${look}" data-tone="${P.tone}">${inner}</div>`
let played = false
let all = false
function stage(replay = false) {
  VARS.clear()
  const pg = PAGES.find((p) => p.id === tab)
  const many = all && !!pg
  $('#stage')!.innerHTML = many ? `<div id="all">${LOOKS.map(([k, n]) => `<div class="one6" data-look="${k}"><button data-look="${k}" aria-pressed="${k === P.look}"><b>${n}</b></button><div class="mini6" inert>${cyTag(shell(tab, pg!.html()), '', k)}</div></div>`).join('')}</div>` : pg ? cyTag(shell(tab, pg.html())) : cyTag(`<canvas class="logo xl" data-logo width="10" height="10"></canvas><div class="mini"><p>On the page</p><canvas class="logo" data-logo width="10" height="10"></canvas></div><div class="mini"><p>As small as it gets</p>${svg(mark(), true, 'xs')}</div>`, 'lg', 'lines')
  const now = performance.now()
  logos = $$<HTMLCanvasElement>('[data-logo]').map((c) => ({ c, from: now, done: many || !(replay || !played) }))
  played = true
  shown = $$<HTMLCanvasElement>('.cy [data-pic]').map((c) => ({ c, ms: many ? 1e9 : DRAW[c.dataset.pic!][1], last: -1 }))
  fit(); wire(); paint(now, true)
}
function fit() {
  const w = $('#stage')!.clientWidth, full = document.body.hasAttribute('data-full')
  if ($('#all')) { const k = ($('.mini6')!.clientWidth) / 1440; return $$('.mini6 .cy').forEach((c) => (c.style.zoom = String(k))) }
  $('.cy')!.style.zoom = String(tab === 'mark' ? Math.min(1, Math.max(0.25, w / 1440)) : full ? Math.min(w / 1440, innerHeight / 900) : Math.max(0.5, Math.min(w / 1440, 1.25)))
}
const pickRow = (name: string, l: [string, string, string][], v: string) => `<fieldset><legend>${name}</legend><div class="opts">${l.map(([k, n]) => `<label><input type="radio" name="${name}" value="${k}" ${v === k ? 'checked' : ''}><span>${CHIP[k] ? `<i style="background:linear-gradient(90deg,${CHIP[k][0]} 34%,${CHIP[k][1]} 34% 67%,${CHIP[k][2]} 67%)"></i>` : ''}${n}</span></label>`).join('')}</div><p>${l.find((x) => x[0] === v)![2]}</p></fieldset>`
function panel() {
  $('#tabs')!.innerHTML = TABS.map(([k, n]) => `<button data-tab="${k}" aria-pressed="${k === tab}">${n}${P.ok[k] ? ' <i>✓</i>' : ''}</button>`).join('')
  const pg = PAGES.find((p) => p.id === tab)
  $('#side')!.innerHTML = `${pickRow('Look', LOOKS, P.look)}<button id="cmp" aria-pressed="${all}">${all ? 'Back to one' : 'See all six looks'}</button>${pickRow('Color', TONES, P.tone)}<p class="keys">Keys: ← → page, ↑ ↓ look, C color, F full size</p><hr><h2>${TABS.find((t) => t[0] === tab)![1]}</h2>${pg ? `<ul>${pg.did.concat(pg.html0 ?? []).filter(Boolean).map((d) => `<li>${d}</li>`).join('')}</ul>` : `<p>Eight letters, all one height, set as one block. Seven tries, drawn for Waypoint. The characters are typed inside the exact outline, then a line of light leaves it solid.</p>${MARKS.map((m) => `<label class="mk"><input type="radio" name="mark" value="${m.id}" ${P.mark === m.id ? 'checked' : ''}>${svg(m)}<b>${m.name}</b><span>${m.what}</span></label>`).join('')}<button id="again">Play it again</button>`}
  <label class="ok"><input type="checkbox" id="okb" ${P.ok[tab] ? 'checked' : ''}> ${pg ? 'This page is good' : 'This is the one'}</label><label class="f">What to change<textarea id="nt" placeholder="Anything to change">${esc(P.note[tab] || '')}</textarea></label>`
  $('#cnt')!.textContent = `${TABS.filter(([k]) => P.ok[k]).length} of ${TABS.length} good`
}
// A preview may forbid touching the address: the page must change all the same.
const remember = (t: string) => { try { history.replaceState(null, '', `#${t}`) } catch { /* a preview */ } }
const go = (t: string) => { tab = t; remember(t); panel(); stage(t === 'mark'); $('#side')!.scrollTop = 0 }
const text = () => `Cyber, serious: my answers\n\n- Look: ${LOOKS.find((l) => l[0] === P.look)![1]}\n- Color: ${TONES.find((l) => l[0] === P.tone)![1]}\n- Wordmark: ${mark().name}${P.ok.mark ? '' : ' (not decided)'}${P.note.mark?.trim() ? `. Note: ${P.note.mark.trim()}` : ''}\n${PAGES.map((p) => `- ${p.name}: ${P.ok[p.id] ? 'good' : 'not marked as good'}${P.note[p.id]?.trim() ? `. Note: ${P.note[p.id].trim()}` : ''}`).join('\n')}`
const say = (s: string) => { $('#said')!.textContent = s }
document.addEventListener('click', async (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('.one6, button'); if (!b) return
  const d = b.dataset
  if (d.tab) return go(d.tab), $(`[data-tab=${d.tab}]`)!.focus()
  if (d.page) return go(d.page)
  if (d.look) { P.look = d.look; all = false; keep(); panel(); return stage() }
  if (b.id === 'cmp') { all = !all; if (tab === 'mark') tab = 'map'; panel(); stage(); return $('#cmp')!.focus() }
  if (b.id === 'again') { logos.forEach((l) => ((l.from = performance.now()), (l.done = false))); return }
  if (b.id === 'full') { document.body.toggleAttribute('data-full'); fit(); wire(); paint(performance.now(), true); return }
  if (b.id === 'mot') { still = !still; b.textContent = still ? 'Motion off' : 'Motion on'; return }
  if (b.id === 'copy') { let ok = true; try { await navigator.clipboard.writeText(text()) } catch { const a = document.createElement('textarea'); a.value = text(); document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove() } if (!ok) { $('#out')!.textContent = text(); $<HTMLDialogElement>('#dlg')!.showModal() } return say(ok ? 'Copied. Paste it in the chat.' : '') }
  if (!d.act) return
  const [k, v] = d.act.split(':')
  if (k === 'done') S.done[v] = !S.done[v]; else if (k === 'ws') S.ws = v; else if (k === 'mail') S.mail = v; else if (k === 'sys') S.open = !S.open; else if (k === 'kind') S.kind = v
  else if (k === 'colors') NC.open = !NC.open
  else if (k === 'ink') { const c = d.act.split(':')[2]; if (v === 'h') NC.heading = c; else if (v[0] === 'p') NC.parts[+v.slice(1)] = c; else NC.words[+v.slice(1)][1] = c }
  else if (k === 'unword') NC.words.splice(+v, 1)
  else if (k === 'open') { S.ws = v; return go('workspaces') }
  else if (k === 'tpl') { const t = $<HTMLTextAreaElement>('#note')!; const s = NC.template; const one = /^[^\]]*\]/.exec(s)?.[0].length ?? s.length; t.value = t.value.replace(/\n*$/, '\n') + s; type(); t.focus(); t.setSelectionRange(t.value.length - s.length, t.value.length - s.length + one); t.scrollTop = t.scrollHeight; return }
  else return
  stage(); $(`.cy [data-act="${d.act}"]`)?.focus({ preventScroll: true })
})
function type() { const t = $<HTMLTextAreaElement>('#note')!; S.notes = t.value; const m = $('.cy .mir')!; m.innerHTML = mirror(S.notes); m.scrollTop = t.scrollTop; const u = $('#dues'); if (u) u.innerHTML = dues() }
document.addEventListener('scroll', (e) => { const t = e.target as HTMLElement; if (t.id === 'note') $('.cy .mir')!.scrollTop = t.scrollTop }, true)
document.addEventListener('input', (e) => { const t = e.target as HTMLTextAreaElement; if (t.id === 'note') type(); else if (t.id === 'nt') { P.note[tab] = t.value; keep() } })
document.addEventListener('change', (e) => {
  const q = e.target as HTMLInputElement
  if (q.id === 'tplt') { if (q.isConnected && q.value !== NC.template) { NC.template = q.value; stage() } return }
  const t = e.target as HTMLInputElement
  if (t.name === 'Look') P.look = t.value; else if (t.name === 'Color') P.tone = t.value; else if (t.name === 'mark') P.mark = t.value; else if (t.id === 'okb') P.ok[tab] = t.checked; else return
  keep(); const sc = $('#side')!.scrollTop; panel(); $('#side')!.scrollTop = sc
  if (t.id !== 'okb') { stage(t.name === 'mark'); $<HTMLInputElement>(`input[name="${t.name}"][value="${t.value}"]`)!.focus({ preventScroll: true }) } else $('#okb')!.focus({ preventScroll: true })
})
const turn = <T,>(l: T[], at: number, by: number) => l[(at + by + l.length) % l.length]
document.addEventListener('keydown', (e) => {
  const f = e.target as HTMLInputElement
  if (e.key === 'Enter' && f.id === 'addw' && f.value.trim()) { NC.words.push([f.value.trim(), 'go']); stage(); return $('#addw')!.focus() }
  if (e.key === 'Enter' && f.id === 'tplt') { NC.template = f.value; stage(); return $('#tplt')!.focus() }
  const el = e.target as HTMLElement
  if (/TEXTAREA|SELECT/.test(el.tagName) || (el.tagName === 'INPUT' && !/radio|checkbox/.test((el as HTMLInputElement).type)) || e.metaKey || e.ctrlKey || e.altKey || $('dialog[open]')) return
  if (e.key === 'f' || (e.key === 'Escape' && document.body.hasAttribute('data-full'))) return $('#full')!.click()
  const radio = (el as HTMLInputElement).type === 'radio'
  const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key]
  if (by && !radio) {
    e.preventDefault()
    if (/Left|Right/.test(e.key)) return go(turn(TABS, TABS.findIndex((t) => t[0] === tab), by)[0])
    if (tab === 'mark') { P.mark = turn(MARKS, MARKS.indexOf(mark()), by).id; keep(); panel(); return stage(true) }
    P.look = turn(LOOKS, LOOKS.findIndex((l) => l[0] === P.look), by)[0]; keep(); panel(); return stage()
  }
  if (e.key === 'c') { P.tone = turn(TONES, TONES.findIndex((l) => l[0] === P.tone), e.shiftKey ? -1 : 1)[0]; keep(); panel(); stage() }
})
addEventListener('resize', () => { fit(); wire(); paint(performance.now(), true) })
$('#mot')!.textContent = still ? 'Motion off' : 'Motion on'
panel(); stage(true); requestAnimationFrame(loop)
document.fonts.ready.then(() => { wire(); shown.forEach((s) => (s.last = -1)); paint(performance.now(), true) })
Object.assign(window, { __go: go, __set: (o: Partial<St>) => { Object.assign(P, o); panel(); stage() } })
