// The Ctrl-Option-Space popup: Code terminal's look in every design, in the design's own color (popup.css draws it).
// The palette inside is the app's. Its zoom is its own (Cmd + and −): the window keeps its size, so smaller shows more.

import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '@fontsource/share-tech-mono/400.css'
import type { CSSProperties, ReactNode } from 'react'
import { MarkPixels } from '../gallery/kit/Brand'
import { THEMES as CODE } from '../gallery/variants/code-editor/themes'
import { THEMES as CYBER_CODE } from '../gallery/variants/cyber-code/themes'
import { themeOf } from '../gallery/variants/cyber-mono/themes'
import '../gallery/variants/phosphor-terminal/theme.css'
import type { StyleId } from './styles'
import './popup.css'

/** The two older layouts borrow the nearest colors. */
const BORROWED: Partial<Record<StyleId, Record<string, [StyleId, string]>>> = {
  terminal: { mono: ['code_editor', 'mono'], arasaka: ['code_editor', 'mono-red'], orbital: ['code_editor', 'orbital'], ice: ['wireframe', 'ice'] },
  contour: { abstract: ['code_editor', 'mono'], orbital: ['code_editor', 'orbital'] },
}
export const popupColors = (style: StyleId, theme: string): [StyleId, string] => (BORROWED[style] ? (BORROWED[style][theme] ?? ['code_editor', 'mono']) : [style, theme])

/** The popup's colors for a design and its theme. Wireframe terminal's are CSS (theme.css), so they are named, not copied. */
export function popupVars(style: StyleId, theme: string): Record<string, string> {
  if (style === 'cyber') {
    const { t } = themeOf(theme)
    return { ground: t.bg, side: t.panel, fg: t.text, bright: t.bright, dim: t.soft, line: t.line, frame: t.rule, 'inv-bg': t.ink, 'inv-fg': t['on-ink'], key: t.title, on: t.bright, hot: t.urgent, bar: t.panel, root: t.grey, 'root-fg': t['on-grey'], 'mark-w': t.word, 'mark-ring': t.cell }
  }
  if (style === 'cyber_code') {
    const t = CYBER_CODE[theme as keyof typeof CYBER_CODE] ?? CYBER_CODE.orbital
    return { ground: t.bg, side: t.panel, fg: t.fg, bright: t.hi, dim: t.com, line: t.line, frame: t.line, 'inv-bg': t.sel, 'inv-fg': t.selFg, key: t.key, on: t.osd, hot: t.hot, bar: t.panel, root: t.sel, 'root-fg': t.selFg, 'mark-w': theme === 'sumi' ? t.hot : t.osd, 'mark-ring': t.hi }
  }
  if (style === 'wireframe') {
    return {
      ground: 'var(--bg)', side: 'var(--panel)', fg: 'var(--text)', bright: 'var(--head)', frame: 'var(--line)', 'inv-bg': 'var(--sel)', 'inv-fg': 'var(--selfg)', on: 'var(--hi)', bar: 'var(--panel)', root: 'var(--neon-0)', 'root-fg': 'var(--bg)',
      'mark-w': 'color-mix(in srgb, var(--neon-0) 40%, var(--core))', 'mark-ring': 'color-mix(in srgb, var(--neon-1) 60%, var(--core))',
    }
  }
  const t = CODE[theme as keyof typeof CODE] ?? CODE.orbital
  return { ground: t.bg, side: t.side, fg: t.fg, bright: t.br, dim: t.dim, line: t.bd, frame: t.bd, 'inv-bg': t.sel, 'inv-fg': t.selFg, key: t.key, on: t.br, hot: t.hot, bar: t.bar, root: t.root, 'root-fg': t.rootFg, 'mark-w': t.br, 'mark-ring': t.fg }
}

/** The icon at the left of the search field. */
export const PopupMark = () => <MarkPixels />

export function PopupSkin({ style, theme, zoom = 100, children }: { style: StyleId; theme: string; zoom?: number; children: ReactNode }) {
  const [from, color] = popupColors(style, theme)
  const vars = Object.fromEntries(Object.entries(popupVars(from, color)).map(([k, v]) => [`--${k}`, v]))
  return (
    <div className={from === 'wireframe' ? 'pop pt-root' : 'pop'} data-theme={color} style={{ ...vars, zoom: zoom / 100 } as CSSProperties}>
      {children}
    </div>
  )
}
