// The Ctrl-Option-Space popup in the color that is on: List (popup.css) or a box look (popup/looks.css), and those in the
// type of the design that is on too (`design`, which the color may not come from).
// The palette inside is the app's. Its zoom is its own (Cmd + and −): the window keeps its size, so smaller shows more.

import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '@fontsource/share-tech-mono/400.css'
import type { CSSProperties, ReactNode } from 'react'
import { MarkPixels } from '../gallery/kit/Brand'
import { THEMES as CODE } from '../gallery/variants/code-editor/themes'
import { THEMES as EXCHANGE, themeOf } from '../gallery/variants/exchange/themes'
import '../gallery/variants/phosphor-terminal/theme.css'
import type { StyleId } from './styles'
import '@fontsource/b612/400.css'
import '@fontsource/b612/700.css'
import '@fontsource/b612-mono/400.css'
import '@fontsource/saira-semi-condensed/700.css'
import '@fontsource/inter-tight/400.css'
import '@fontsource/inter-tight/600.css'
import '@fontsource/inter-tight/700.css'
import './popup.css'
import '../popup/looks.css'
import type { PopupLook } from '../popup/looks'

/** The two older layouts borrow the nearest colors. */
const BORROWED: Partial<Record<StyleId, Record<string, [StyleId, string]>>> = {
  terminal: { mono: ['exchange', 'white'], arasaka: ['code_editor', 'mono-red'], orbital: ['code_editor', 'orbital'], ice: ['wireframe', 'ice'] },
  contour: { abstract: ['exchange', 'white'], orbital: ['code_editor', 'orbital'] },
}
export const popupColors = (style: StyleId, theme: string): [StyleId, string] => (BORROWED[style] ? (BORROWED[style][theme] ?? ['exchange', 'white']) : [style, theme])

/** The popup's colors for a design and its theme. Night City's are CSS (theme.css), so they are named, not copied. */
export function popupVars(style: StyleId, theme: string): Record<string, string> {
  if (style === 'exchange') {
    const t = EXCHANGE[themeOf(theme)]
    return { ground: t.bg, side: t.bg, fg: t.fg, bright: t.hi, dim: t.dim, line: t.line, frame: t.line2, 'inv-bg': t.sel, 'inv-fg': t.selFg, key: t.key, on: t.go, hot: t.hot, bar: t.bg, root: t.sel, 'root-fg': t.selFg, 'mark-w': t.hi, 'mark-ring': t.am, 'ws-research': t.research, 'ws-academic': t.academic, 'ws-internships': t.internships, 'ws-realtorch': t.realtorch, 'ws-prep': t.prep }
  }
  if (style === 'wireframe') {
    return {
      ground: 'var(--bg)', side: 'var(--panel)', fg: 'var(--text)', bright: 'var(--head)', frame: 'var(--line)', 'inv-bg': 'var(--sel)', 'inv-fg': 'var(--selfg)', on: 'var(--hi)', bar: 'var(--panel)', root: 'var(--neon-0)', 'root-fg': 'var(--bg)',
      'mark-w': 'color-mix(in srgb, var(--neon-0) 40%, var(--core))', 'mark-ring': 'color-mix(in srgb, var(--neon-1) 60%, var(--core))',
    }
  }
  const t = CODE[theme as keyof typeof CODE] ?? CODE.orbital
  return { ground: t.bg, side: t.side, fg: t.fg, bright: t.br, dim: t.dim, line: t.bd, frame: t.bd, 'inv-bg': t.sel, 'inv-fg': t.selFg, key: t.key, on: t.br, hot: t.hot, bar: t.bar, root: t.root, 'root-fg': t.rootFg, 'mark-w': t.br, 'mark-ring': t.fg, 'ws-research': t.ws.research, 'ws-academic': t.ws.academic, 'ws-internships': t.ws.internships, 'ws-realtorch': t.ws.realtorch, 'ws-prep': t.ws.prep }
}

/** The icon at the left of the search field. */
export const PopupMark = () => <MarkPixels />

export function PopupSkin({ style, theme, zoom = 100, look = 'list', design = style, children }: { style: StyleId; theme: string; zoom?: number; look?: PopupLook; design?: StyleId; children: ReactNode }) {
  const [from, color] = popupColors(style, theme)
  const vars = Object.fromEntries(Object.entries(popupVars(from, color)).map(([k, v]) => [`--${k}`, v]))
  return (
    <div className={['pop', from === 'wireframe' && 'pt-root', look !== 'list' && 'pb'].filter(Boolean).join(' ')} data-look={look} data-design={popupColors(design, '')[0]} data-theme={color} style={{ ...vars, zoom: zoom / 100 } as CSSProperties}>
      {children}
    </div>
  )
}
