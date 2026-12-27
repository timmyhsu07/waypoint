// Code editor direction: the workspaces board, drawn on the same character grid as the map. Each workspace is a
// card with its state word, counts, window rows and to dos; the header moves it, the ◢ corner resizes it, and the
// canvas zooms, pans and fits like the map. Pure.

import type { WorkspaceId } from '../../sample'
import { Grid, blank, lc, len, ln, s, trunc, winRows, winWord, wsCls, wsTodos, type Ctx, type Line, type Place } from './lib'

export const BOARD_W = 76
const CARD_W = 36
const CARD_H = 9
const MIN_W = 24
const MIN_H = 6
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

export type Card = { id: string; x: number; y: number; w: number; h: number }

const boardW = (cols: number) => (cols >= BOARD_W ? BOARD_W : Math.max(CARD_W, cols))

/** Every card's rectangle: two columns, or one in a pane narrower than that, plus what the user moved or resized. */
export function boardLayout(ids: string[], place: Record<string, Place> = {}, cols: number = BOARD_W): Card[] {
  const W = boardW(cols)
  const across = W < BOARD_W ? 1 : 2
  return ids.map((id, i) => {
    const p = place[`b:${id}`]
    const w = clamp(CARD_W + (p?.w ?? 0), MIN_W, W)
    const h = clamp(CARD_H + (p?.h ?? 0), MIN_H, 30)
    return {
      id,
      w,
      h,
      x: clamp((i % across) * (CARD_W + 2) + (p?.x ?? 0), 0, W - w),
      y: Math.max(0, Math.floor(i / across) * (CARD_H + 1) + (p?.y ?? 0)),
    }
  })
}

export function board(ctx: Ctx): Line[] {
  const v = ctx.view
  const sel = ctx.ui.x.extraSel ?? v.workspace.id
  const ids = v.workspaceList.map((w) => w.id)
  const cards = boardLayout(ids, ctx.ui.x.place, ctx.cols?.side)
  const g = new Grid(boardW(ctx.cols?.side ?? BOARD_W), Math.max(4, ...cards.map((c) => c.y + c.h)) + 1)
  for (const c of cards) {
    const w = v.workspaceList.find((y) => y.id === c.id)
    if (!w) continue
    const fixed = ctx.state.data.workspaces.some((y) => y.id === c.id)
    const cls = fixed ? wsCls(c.id as WorkspaceId) : 'dim'
    const on = c.id === sel
    g.box(c.x, c.y, c.w, c.h, on ? 'br' : cls, on)
    g.put(c.x + 2, c.y, ` ${on ? '▶ ' : ''}${trunc(lc(w.name), c.w - 16)} `, `${cls} b`, `bw:${c.id}`)
    g.put(c.x + c.w - 2 - len(w.word), c.y, w.word, w.word === 'LIVE' ? 'str' : 'dim', `bw:${c.id}`)
    const rows = fixed ? winRows(ctx, c.id as WorkspaceId) : []
    const todos = fixed ? wsTodos(ctx, c.id as WorkspaceId).filter((t) => !t.done) : []
    g.put(c.x + 2, c.y + 1, trunc(`${rows.length} win · ${todos.length} to do · ${w.tabs.length} tabs`, c.w - 4), 'dim', `bw:${c.id}`)
    let y = c.y + 2
    const room = c.h - 3
    for (const r of rows.slice(0, Math.min(3, room))) {
      const a = ctx.live && !ctx.hub && r.status === 'OPEN' ? '' : `win:${r.ws}:${r.i}`
      const word = winWord(ctx, r)
      g.put(c.x + 2, y, ' '.repeat(c.w - 4), '', a)
      g.put(c.x + 2, y, r.status === 'CLOSED' ? '✕' : r.status === 'OPEN' ? '●' : '○', r.status === 'OPEN' ? cls : 'dim', a)
      g.put(c.x + 4, y, trunc(`${lc(r.app)} ${lc(r.title)}`, c.w - 8 - len(word)), r.status === 'OPEN' ? 'txt' : 'dim', a)
      g.put(c.x + c.w - 2 - len(word), y, word, r.status === 'CLOSED' ? 'hot' : 'dim', a)
      y++
    }
    for (const t of todos.slice(0, Math.max(0, c.y + c.h - 1 - y))) {
      const a = `todo:${t.id}`
      g.put(c.x + 2, y, ' '.repeat(c.w - 4), '', a)
      g.put(c.x + 2, y, '[ ]', 'fn', a)
      g.put(c.x + 6, y, trunc(lc(t.text), c.w - 9), 'txt', a)
      y++
    }
    g.put(c.x + c.w - 2, c.y + c.h - 1, '◢', 'br', `bsz:${c.id}`)
  }
  return g.lines()
}

/** The board's heading: the command and + New workspace (the canvas bar has zoom and fit). */
export function boardHead(ctx: Ctx): Line[] {
  const tight = (ctx.cols?.side ?? 99) < 78
  return [
    ln(s('$ waypoint ls', 'fn'), s(tight ? '' : '   // drag a name to move a card, ◢ to resize, empty space to pan', 'com tip')),
    { s: [s(tight ? '+ ' : '+ new workspace: ', 'dim')], slot: 'newWs' },
    blank(),
  ]
}
