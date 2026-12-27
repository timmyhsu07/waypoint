// Cyber code, commands: pages, to dos, the timers, the music and how the app looks.

import { SCREENS } from '../../demo'
import { readLine } from '../../kit/todo'
import { canZoom, nearStep, setTips, setZoom, zoomNow, zoomStep } from '../../../prefs'
import type { Ctx } from './ctx'
import { bad, num, say, type Command } from './line'
import { PANELS } from './settings'
import { THEMES, THEME_IDS } from './themes'

const todo = (x: Ctx, w: string | undefined) => x.todos.find((t) => t.n === num(w))
const noTodo = (w: string | undefined) => bad(w ? `no to do ${w}. todos lists them` : 'which one? todos lists them with their numbers')

export const DAY_CMDS: Command[] = [
  { names: SCREENS.map((s) => s.id), use: 'map, today, workspaces, notes ...', help: 'open a page: also inbox, calendar, prep, models', run: (l, { d }) => d.go(SCREENS.find((s) => s.id === l.head)?.id ?? 'map') },
  { names: ['search'], use: 'search', help: 'find and run anything', run: (_, x) => (x.setUi({ box: null }), x.d.openSwitcher()) },
  { names: ['log'], use: 'log', help: 'the last actions', run: (_, { d }) => say('Recent actions', d.state.log.map((l) => `${l.time.padStart(8)}  ${l.verb} ${l.what}`)) },
  { names: ['clear'], use: 'clear', help: 'empty this list', run: () => undefined },

  { names: ['todos'], use: 'todos', help: 'the to dos with their numbers', run: (_, x) => say(`${x.todos.filter((t) => !t.done).length} open to dos`, x.todos.map((t) => `${String(t.n).padStart(2)}  ${t.done ? '[x]' : '[ ]'} ${t.text.padEnd(32)}${t.wsName.padEnd(13)}${t.length.padEnd(6)}${t.when}`)) },
  {
    names: ['add'], use: 'add read paper #research fri 30m !', help: 'add a to do',
    run: (l, { hub }) => {
      if (!l.rest) return bad('add needs a title, like: add read paper #research fri 30m')
      const r = readLine(l.rest, hub.boxes, hub.v.now.iso)
      return r.ok ? hub.addTodo(l.rest) : bad(r.error)
    },
  },
  { names: ['done'], use: 'done <n>', help: 'mark to do n done, or open again', run: (l, x) => { const t = todo(x, l.args[0]); return t ? x.d.toggleTodo(t.id) : noTodo(l.args[0]) } },
  { names: ['rm'], use: 'rm <n>', help: 'delete to do n', run: (l, x) => { const t = todo(x, l.args[0]); return t ? x.hub.deleteTodo(t) : noTodo(l.args[0]) } },
  { names: ['due'], use: 'due <n> today', help: 'move to do n to today', run: (l, x) => { const t = todo(x, l.args[0]); return t ? x.hub.todoToday(t) : noTodo(l.args[0]) } },
  {
    names: ['edit', 'preview'], use: 'edit <n> <new line>', help: 'change to do n; edit or preview alone turns the note',
    run: (l, x) => {
      if (l.head === 'edit' && l.args.length) {
        const t = todo(x, l.args[0])
        if (!t) return noTodo(l.args[0])
        const line = l.args.slice(1).join(' ')
        const e = line ? x.hub.editTodo(t, line) : 'type the whole line after the number'
        return e ? bad(e) : undefined
      }
      x.d.setNoteMode(l.head === 'edit' ? 'edit' : 'preview')
      x.d.go('notes')
      return say(l.head === 'edit' ? 'Showing the source' : 'Showing the preview')
    },
  },
  {
    names: ['timer'], use: 'timer <n>', help: 'start the focus timer on to do n',
    run: (l, x) => {
      const t = todo(x, l.args[0])
      if (!t) return noTodo(l.args[0])
      return t.done ? bad(`${t.text} is done`) : x.hub.focusOn(t)
    },
  },
  {
    names: ['focus'], use: 'focus, focus reset, focus hide', help: 'start, pause or resume the 25 minutes; reset or hide it',
    run: (l, { hub, d, c }) => {
      const t = hub.timer.get()
      if (l.args[0] === 'reset') return hub.timer.reset(), d.live ? undefined : say('Timer back to 25:00')
      if (l.args[0] === 'hide' || l.args[0] === 'show') return c.set('timer', l.args[0] === 'show'), say(`Timer ${l.args[0] === 'show' ? 'shown' : 'hidden'}`)
      if (l.args[0]) return bad('try: focus, focus reset, focus hide or focus show')
      if (t.running) hub.timer.pause()
      else hub.timer.start()
      // Live, the timer's own call says what happened.
      if (!d.live) d.doAct(t.running ? 'Paused' : t.leftS < 25 * 60 ? 'Resumed' : 'Started', t.what ? `focus on ${t.what}` : 'focus')
    },
  },
  { names: ['practice'], use: 'practice', help: 'start or stop the practice timer', run: (_, { d }) => d.togglePrepTimer() },

  { names: ['play', 'pause'], use: 'play, pause, next, prev', help: 'the music', run: (l, { d }) => {
    const p = d.view.nowPlaying
    if (p.playing === (l.head === 'play')) return say(p.playing ? 'Already playing' : 'Already paused')
    d.togglePlay()
    return d.live ? undefined : say(`${p.playing ? 'Paused' : 'Playing'} ${p.title}`)
  } },
  { names: ['next'], use: '', help: '', run: (_, { d }) => (d.nextTrack(), d.live ? undefined : say('Next track')) },
  { names: ['prev'], use: '', help: '', run: (_, { d }) => (d.prevTrack(), d.live ? undefined : say('Previous track')) },
  { names: ['spotify'], use: 'spotify', help: 'open Spotify', run: (_, { d }) => d.openSpotify() },

  {
    names: ['theme'], use: 'theme <name>', help: THEME_IDS.join(', '),
    run: (l, { c }) => {
      const id = THEME_IDS.find((t) => t === l.args[0]?.toLowerCase())
      if (!id) return bad(`themes: ${THEME_IDS.join(', ')}`)
      c.set('theme', id)
      return say(`${THEMES[id].label} theme`)
    },
  },
  {
    names: ['panel'], use: 'panel <name>, panel all, panel none', help: 'the Map panels: stats, tokens, playing, status, log',
    run: (l, { c }) => {
      const w = l.args[0]?.toLowerCase()
      if (w === 'all' || w === 'none') {
        PANELS.forEach((p) => c.set(p.id, w === 'all'))
        return say(w === 'all' ? 'Every Map panel on' : 'Every Map panel off')
      }
      const p = PANELS.find((q) => q.id === w)
      if (!p) return bad(`panels: ${PANELS.map((q) => q.id).join(', ')}, all, none`)
      c.set(p.id, !c.values[p.id])
      return say(`${p.label} ${c.values[p.id] ? 'off' : 'on'}`)
    },
  },
  { names: ['wordmark'], use: 'wordmark, glow', help: 'switch the name or the glow', run: (_, { c }) => (c.set('wordmark', c.values.wordmark === 'full' ? 'w' : 'full'), say(c.values.wordmark === 'full' ? 'Wordmark W' : 'Wordmark in full')) },
  { names: ['glow'], use: '', help: '', run: (_, { c }) => (c.set('bloom', c.values.bloom === 'full' ? 'soft' : 'full'), say(`Glow ${c.values.bloom === 'full' ? 'off' : 'on'}`)) },
  {
    names: ['zoom'], use: 'zoom +, zoom -, zoom 50 to 200', help: 'the whole page bigger or smaller',
    run: (l) => {
      if (!canZoom()) return bad('your browser zooms this page')
      const now = zoomNow()
      const w = l.args[0]
      const z = w === '+' ? zoomStep(now, 1) : w === '-' ? zoomStep(now, -1) : num(w?.replace('%', ''))
      if (z === null || z < 50 || z > 200) return bad('zoom takes +, - or 50 to 200')
      if (z === now) return bad(`${now}% is as far as it goes`)
      setZoom(nearStep(z))
      return say(`Zoom ${nearStep(z)}%`)
    },
  },
  { names: ['tips'], use: 'tips on, tips off', help: 'the short lines that explain a page', run: (l) => (l.args[0] !== 'on' && l.args[0] !== 'off' ? bad('tips takes on or off') : (setTips(l.args[0] === 'on'), say(`Tips ${l.args[0]}`))) },
  { names: ['reset'], use: 'reset look', help: 'every Control setting back to the start', run: (l, { c }) => (l.args[0] === 'look' ? (c.reset(), say('Look reset')) : bad('try: reset look, or focus reset')) },
]
