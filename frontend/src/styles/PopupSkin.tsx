// The Ctrl-Option-Space popup in the look of the design that is on, in its color. The palette inside is the same; a
// design only sets the colors here and draws them in popup.css. The old Mono layout and Contour keep the plain popup.

import '@fontsource/inter-tight/400.css'
import '@fontsource/inter-tight/600.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '@fontsource/share-tech-mono/400.css'
import '@fontsource/tektur/500.css'
import '@fontsource/tektur/700.css'
import type { CSSProperties, ReactNode } from 'react'
import { Mark, MarkPixels } from '../gallery/kit/Brand'
import { THEMES as CODE } from '../gallery/variants/code-editor/themes'
import { THEMES as CYBER_CODE } from '../gallery/variants/cyber-code/themes'
import { themeOf } from '../gallery/variants/cyber-mono/themes'
import '../gallery/variants/phosphor-terminal/theme.css'
import type { StyleId } from './styles'
import './popup.css'

/** Whether the popup has a look of its own for this design. */
export const hasPopupLook = (style: StyleId) => ['code_editor', 'wireframe', 'cyber', 'cyber_code'].includes(style)

/** The palette's colors for a design and its theme. Wireframe terminal's are CSS already (theme.css), so popup.css reads them. */
export function popupVars(style: StyleId, theme: string): Record<string, string> {
  if (style === 'code_editor') {
    const t = CODE[theme as keyof typeof CODE] ?? CODE.orbital
    return { ground: t.bg, side: t.side, fg: t.fg, bright: t.br, dim: t.dim, line: t.bd, frame: t.bd, 'inv-bg': t.sel, 'inv-fg': t.selFg, key: t.key, on: t.br, hot: t.hot, bar: t.bar, root: t.root, 'root-fg': t.rootFg, 'mark-w': t.br, 'mark-ring': t.fg, dark: t.dark ? '1' : '0' }
  }
  if (style === 'cyber') {
    const { t, dark } = themeOf(theme)
    return { ground: t.bg, side: t.panel, fg: t.text, bright: t.bright, dim: t.soft, line: t.line, frame: t.rule, 'inv-bg': t.ink, 'inv-fg': t['on-ink'], key: t.title, on: t.bright, hot: t.urgent, bar: t.grey, 'bar-fg': t['on-grey'], glow: t['glow-c'], dot: t['dot-lo'], 'mark-w': t.word, 'mark-ring': t.cell, dark: dark ? '1' : '0' }
  }
  if (style === 'cyber_code') {
    const t = CYBER_CODE[theme as keyof typeof CYBER_CODE] ?? CYBER_CODE.orbital
    return { ground: t.bg, side: t.panel, fg: t.fg, bright: t.hi, dim: t.com, line: t.line, frame: t.focal, 'inv-bg': t.sel, 'inv-fg': t.selFg, key: t.key, on: t.osd, hot: t.hot, haze: t.haze, 'mark-w': theme === 'sumi' ? t.hot : t.osd, 'mark-ring': t.hi, dark: theme === 'sumi' ? '0' : '1' }
  }
  return {}
}

/** The icon at the left of the search field, drawn as the design draws it in its header. */
export function PopupMark({ style }: { style: StyleId }) {
  return style === 'code_editor' || style === 'cyber_code' ? <MarkPixels /> : <Mark />
}

export function PopupSkin({ style, theme, children }: { style: StyleId; theme: string; children: ReactNode }) {
  if (!hasPopupLook(style)) return <>{children}</>
  const vars = Object.fromEntries(Object.entries(popupVars(style, theme)).map(([k, v]) => [`--${k}`, v]))
  return (
    <div className={style === 'wireframe' ? 'pop pt-root' : 'pop'} data-look={style} data-theme={theme} style={vars as CSSProperties}>
      {children}
    </div>
  )
}
