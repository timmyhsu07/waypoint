// Cyber code, commands: workspaces, their windows and saved tabs, and the notes.

import { openUrl } from '../../../shell'
import type { NotesTabId } from '../../demo'
import { weekPage } from '../../kit/agenda'
import type { Win, Ws } from '../../kit/hub'
import { bad, num, say, type Command, type Line } from './line'
import type { Ctx } from './ctx'
import { slug, webUrl } from './helpers'

export function findWs(x: Ctx, w: string | undefined): Ws | undefined {
  const t = w?.toLowerCase()
  if (!t) return undefined
  return x.hub.workspaces.find((k) => x.tag(k.id) === t || k.id === t) ?? x.hub.workspaces.find((k) => k.name.toLowerCase().startsWith(t))
}
const noWs = (x: Ctx) => bad(`workspaces: ${x.hub.workspaces.map((w) => x.tag(w.id)).join(', ')}`)

/** `<tag> <n>`, or `<n>` in the selected workspace. */
function findWin(x: Ctx, l: Line): { w: Win; ws: Ws; after: string[] } | string {
  const bare = num(l.args[0]) !== null
  const ws = bare ? x.hub.ws : findWs(x, l.args[0])
  if (!ws) return `${l.head} needs a workspace and a number, like: ${l.head} res 2`
  const w = ws.windows[(num(l.args[bare ? 0 : 1]) ?? 0) - 1]
  return w ? { w, ws, after: l.args.slice(bare ? 1 : 2) } : `${ws.name} has ${ws.windows.length} windows`
}
const onWin = (f: (w: Win, x: Ctx, after: string[]) => ReturnType<Command['run']>): Command['run'] => (l, x) => {
  const r = findWin(x, l)
  return typeof r === 'string' ? bad(r) : f(r.w, x, r.after)
}

function onWs(f: (w: Ws, l: Line, x: Ctx) => ReturnType<Command['run']>): Command['run'] {
  return (l, x) => {
    const w = l.args[0] ? findWs(x, l.args[0]) : x.hub.ws
    return w ? f(w, l, x) : noWs(x)
  }
}

function sleepAll(w: Ws, x: Ctx) {
  const open = w.windows.filter((k) => k.status === 'open')
  const free = open.filter((k) => !k.locked)
  if (!free.length) return say(open.length ? `${w.name}: every open window is locked` : `${w.name} is hidden`)
  free.forEach((k) => x.hub.flip(k))
  if (!x.d.live) x.d.doAct('Hid', `${w.name}, ${free.length} ${free.length === 1 ? 'window' : 'windows'}`)
}

const SIDES: NotesTabId[] = ['links', 'outline', 'both', 'recent', 'history', 'stats']

export const PLACE_CMDS: Command[] = [
  { names: ['ws'], use: 'ws <tag>', help: 'select a workspace: res, aca, int, rtx, pre', run: (l, x) => {
    const w = findWs(x, l.args[0])
    if (!w) return noWs(x)
    x.hub.select(w.id)
    if (x.d.state.screen !== 'map') x.d.go('workspaces')
    return say(`Selected ${w.name}`)
  } },
  { names: ['box'], use: 'box <tag>', help: 'search inside a workspace', run: onWs((w, _, x) => (x.setUi({ box: w.id }), x.d.openSwitcher())) },
  { names: ['wake'], use: 'wake <tag>, sleep <tag>', help: 'show all of its windows, or hide them', run: (l, x) => (l.args.some((a) => num(a)) ? onWin((w) => (w.status === 'open' ? say(`${w.title} is open`) : x.hub.flip(w)))(l, x) : onWs((w) => (w.windows.length || x.d.live ? x.hub.openAll(w) : bad(`${w.name} has no windows`)))(l, x)) },
  { names: ['sleep'], use: '', help: '', run: (l, x) => (l.args.some((a) => num(a)) ? onWin((w) => (w.status === 'open' ? x.hub.flip(w) : say(`${w.title} is not open`)))(l, x) : onWs((w) => sleepAll(w, x))(l, x)) },
  { names: ['close'], use: 'close <tag> <where you left off>', help: 'close a workspace with a note, or window n: close res 2', run: (l, x) => (l.args.length < 3 && num(l.args[l.args.length - 1]) ? onWin((w) => (w.locked ? bad(`${w.title} is locked`) : x.hub.closeWindow(w)))(l, x) : onWs((w) => x.hub.closeAll(w, l.args.slice(1).join(' ')))(l, x)) },
  { names: ['win'], use: 'win <tag> <n>', help: 'go to window n; shows or reopens it', run: onWin((w, x) => x.hub.openWindow(w)) },
  { names: ['lock'], use: 'lock <tag> <n>', help: 'lock or unlock window n', run: onWin((w, x) => x.hub.lockWindow(w)) },
  { names: ['forget'], use: 'forget <tag> <n>', help: 'drop a closed window from the list', run: onWin((w, x) => (w.status === 'closed' ? x.hub.forgetWindow(w) : bad(`${w.title} is not closed`))) },
  { names: ['move'], use: 'move <tag> <n> <tag>', help: 'file window n in another workspace', run: onWin((w, x, after) => { const to = findWs(x, after[after.length - 1]); return to ? x.hub.fileWindow(w.key, to.id) : noWs(x) }) },
  { names: ['new'], use: 'new <name>', help: 'make a workspace', run: (l, x) => {
    if (!l.rest) return bad('name it, like: new Side project')
    x.hub.addWorkspace(l.rest)
    if (x.d.state.screen === 'map') window.requestAnimationFrame(() => x.board.get()?.fit())
  } },
  { names: ['rename'], use: 'rename <tag> <name>', help: 'rename a workspace you made', run: onWs((w, l, x) => (w.fixed ? bad(`${w.name} is fixed`) : l.args.length < 2 ? bad('rename needs the new name') : x.d.renameWorkspace(w.id, l.args.slice(1).join(' ')))) },
  { names: ['delete'], use: 'delete <tag> --yes', help: 'delete a workspace you made', run: onWs((w, l, x) => (w.fixed ? bad(`${w.name} is fixed`) : !l.flags.includes('yes') ? bad(`this deletes ${w.name}. To do it: delete ${x.tag(w.id)} --yes`) : x.d.deleteWorkspace(w.id))) },
  { names: ['save'], use: 'save <tag>, last <tag>', help: 'save its Chrome tabs; add the last window used', run: onWs((w, _, x) => { if (x.d.live && w.id !== x.hub.ws.id) return x.hub.select(w.id), say(`Selected ${w.name}. Run save again`); x.hub.select(w.id); if (w.index >= 0) x.d.saveTabs(); else x.d.doAct('Saved', `0 tabs to ${w.name}`) }) },
  { names: ['last'], use: '', help: '', run: onWs((w, _, x) => { if (x.d.live && w.id !== x.hub.ws.id) return x.hub.select(w.id), say(`Selected ${w.name}. Run last again`); x.hub.select(w.id); if (w.index >= 0) x.d.addLastWindow(); else x.d.doAct('Added', `last window to ${w.name}`) }) },
  {
    names: ['tab'], use: 'tab <tag> <n> [close|sleep|live|copy|forget]', help: 'open saved tab n, or set what Close does with it',
    live: { use: 'tab <tag> <n> [close|sleep|live|forget]', help: 'open saved tab n, or set what Close does with it' },
    run: onWs((w, l, x) => {
      const i = (num(l.args[1]) ?? 0) - 1
      const t = w.tabs[i]
      const how = l.args[2]?.toLowerCase()
      if (!t) return bad(`${w.name} has ${w.tabs.length} saved tabs`)
      if (x.d.live && how === 'copy') return bad('a saved tab takes close, sleep, live or forget')
      if (!how && x.d.live) return t.url ? x.d.hub?.more?.openLink(t.url) : bad('that tab has no saved address')
      if (!how) return x.d.doAct('Opened', `tab ${t.title}`)
      if (how === 'close' || how === 'sleep' || how === 'live') return x.d.setTabMode(w.id, i, how)
      if (how === 'forget') return x.d.forgetTab(w.id, i)
      if (how !== 'copy') return bad('a tab takes close, sleep, live, copy or forget')
      void navigator.clipboard?.writeText(`https://${t.site}`).catch(() => {})
      x.d.doAct('Copied', `link to ${t.title}`)
    }),
  },
  { names: ['check'], use: 'check', help: 'look at the zero2sudo story for internships', run: (_, { d }) => d.checkStory() },
  { names: ['suggest'], use: 'suggest <n> add, suggest <n> skip', help: 'a suggested internship: to the Sheet, or not', run: (l, { d }) => {
    const s = d.view.suggestions[(num(l.args[0]) ?? 0) - 1]
    if (!s) return bad(`there are ${d.view.suggestions.length} suggestions`)
    if (s.state) return bad(`${s.company} is already ${s.state}`)
    return l.args[1] === 'add' ? d.addSuggestion(s.index) : l.args[1] === 'skip' ? d.skipSuggestion(s.index) : bad('add or skip?')
  } },
  { names: ['sheet'], use: 'sheet <link>', help: 'the internships Sheet; empty unlinks it', live: { use: 'sheet <link>', help: 'link the internships Sheet' }, run: (l, { hub }) => hub.setSheet(l.rest) },
  { names: ['canvas'], use: 'canvas +, canvas -, canvas fit', help: 'zoom the Map or Workspaces, or fit it', run: (l, x) => {
    const b = x.board.get()
    if (!b) return bad('the canvas is on Map and Workspaces')
    if (l.args[0] === 'fit') b.fit()
    else if (l.args[0] === '+' || l.args[0] === '-') b.zoom(l.args[0] === '+' ? 0.1 : -0.1)
    else return bad('canvas takes +, - or fit')
    return say(l.args[0] === 'fit' ? 'Canvas fitted' : 'Canvas zoomed')
  } },

  // ---- notes
  { names: ['note'], use: 'note <title>', help: 'open a page by its number or a word of its title', run: (l, x) => {
    const q = l.rest.toLowerCase()
    const n = num(q)
    const p = n ? x.hub.pages[n - 1] : (x.hub.pages.find((k) => k.title.toLowerCase() === q) ?? x.hub.pages.find((k) => q && k.title.toLowerCase().includes(q)))
    if (!p) return bad(q ? `no page "${l.rest}"` : 'which page?')
    x.hub.openPage(p.id)
    x.d.go('notes')
    return say(x.d.live ? 'Opened 1 page' : `Opened ${p.title}`)
  } },
  { names: ['side'], use: 'side <tab>', help: `beside the note: ${SIDES.join(', ')}`, run: (l, x) => { const t = SIDES.find((s) => s === l.args[0]); return t ? (x.d.setNotesTab(t), x.d.go('notes'), say(`Showing ${t === 'both' ? 'linked notes' : t === 'links' ? 'websites' : t}`)) : bad(`tabs: ${SIDES.join(', ')}`) } },
  {
    names: ['page'], use: 'page new|week|save|check|reload|keep|rm', help: 'page new res --date Title; page week Title; rm needs --yes',
    live: { use: 'page new|week|save|reload|keep|rm', help: 'page new res --date Title; page week Title; rm needs --yes' },
    run: (l, x) => {
      const { hub, d } = x
      const p = hub.page
      const how = l.args[0]
      const title = l.args.slice(1).join(' ')
      if (how === 'new') {
        const w = findTag(x, l.args[1])
        const t = w ? l.args.slice(2).join(' ') : title
        if (!t) return bad('name it, like: page new res Seeds')
        const name = l.flags.includes('date') ? `${hub.v.now.iso} ${t}` : t
        hub.addPage(name, w ? w.name : 'Pages', w ? `workspaces/${slug(w.name)}/${l.flags.includes('date') ? `${hub.v.now.iso} ` : ''}${slug(t)}.md` : `${slug(t)}.md`)
        d.go('notes')
      } else if (how === 'week') {
        if (!title) return bad('name it, like: page week Limits')
        const w = weekPage(hub.pages, hub.v.now.iso, title)
        hub.addPage(w.title, 'Academic', w.path)
        d.go('notes')
      } else if (how === 'save') {
        x.saver.get()?.()
        // Live, the page says whether it was saved; nothing here claims it.
        if (d.live) void hub.flushNotes()
        else d.doAct('Saved', p.title)
      } else if (how === 'check') {
        if (d.live) return bad('the page says when its file changed outside Waypoint')
        const same = !hub.fileDiffers(p.id)
        x.setUi({ file: { id: p.id, is: same ? 'same' : 'differs' } })
        return say(same ? 'The file matches this page' : 'The file is different from this page')
      } else if (how === 'reload') {
        hub.reloadPage(p.id)
        x.setUi({ file: null })
        if (!d.live) d.doAct('Reloaded', p.title)
      } else if (how === 'keep') {
        hub.keepMine(p.id)
        x.setUi({ file: null })
        if (!d.live) d.doAct('Kept', `your ${p.title}`)
      } else if (how === 'rm') {
        if (hub.pages.length < 2) return bad('the last page stays')
        if (!l.flags.includes('yes')) return bad(`this deletes ${p.title}. To do it: page rm --yes`)
        hub.deletePage(p)
      } else return bad('page takes new, week, save, check, reload, keep or rm')
    },
  },
  {
    names: ['link'], use: 'link <n>, link add <address> <title>', help: 'the note\'s website links; also link rm <n>, link set <n> ...',
    run: (l, x) => {
      const { hub, d } = x
      const w = noteWs(x)
      if (!w) return bad('no workspaces yet')
      const rows = hub.linksOf(w.id)
      const how = l.args[0]
      const clean = (u: string) => (d.live ? webUrl(u) : u.replace(/^https?:\/\//, ''))
      if (how === 'add') {
        if (l.args.length < 3) return bad('like: link add docs.example.org Seaborn docs')
        const row = { url: clean(l.args[1]), label: l.args.slice(2).join(' ') }
        return hub.setLinks(w.id, [...rows, row], 'Added', `link ${row.label}`)
      }
      const i = (num(how === 'rm' || how === 'set' ? l.args[1] : how) ?? 0) - 1
      if (!rows[i]) return bad(`${w.name} has ${rows.length} links`)
      if (how === 'rm') return hub.setLinks(w.id, rows.filter((_, k) => k !== i), 'Deleted', `link ${rows[i].label}`)
      if (how === 'set') {
        if (l.args.length < 4) return bad('like: link set 1 docs.example.org Seaborn docs')
        const row = { url: clean(l.args[2]), label: l.args.slice(3).join(' ') }
        return hub.setLinks(w.id, rows.map((r, k) => (k === i ? row : r)), 'Changed', `link ${row.label}`)
      }
      if (!d.live) return d.doAct('Opened', rows[i].label)
      openUrl(webUrl(rows[i].url))
      return say(`Opening ${rows[i].label}`)
    },
  },
]

/** A tag or a whole name only: a page's title may start like a workspace. */
const findTag = (x: Ctx, w: string | undefined) => x.hub.workspaces.find((k) => x.tag(k.id) === w?.toLowerCase())
/** The workspace a page belongs to by its folder; the week's page goes with the first. */
export const noteWs = (x: Ctx): Ws => x.hub.workspaces.find((w) => w.name === x.hub.page.folder) ?? x.hub.workspaces[0]
