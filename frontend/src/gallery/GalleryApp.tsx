// Design gallery: which view the address asks for (route.ts): the grid, one variant at full size under the
// gallery bar, a variant alone (a new tab, or inside a preview tile), or two side by side.

import { Suspense, useState } from 'react'
import Compare from './Compare'
import type { Screen } from './demo'
import FullView from './FullView'
import Gallery from './Gallery'
import { themeIds, type StyleId } from '../styles/styles'
import { saveTheme, savedTheme, variantById, VARIANTS } from './registry'
import { href, type Route } from './route'

function Alone({ id, screen, embed, theme: asked }: { id: string; screen: Screen; embed: boolean; theme?: string }) {
  const entry = variantById(id)
  const [chosen, setChosen] = useState<string | null>(null)
  if (!entry) return null
  const { Component } = entry
  const ids = themeIds(entry.style)
  const theme = chosen ?? (asked && ids.includes(asked) ? asked : savedTheme(entry))
  const params = new URLSearchParams(window.location.search)
  const pick = (style: StyleId, selected?: string) => {
    const nextEntry = VARIANTS.find(v => v.style === style)
    if (!nextEntry) return
    if (nextEntry === entry) {
      if (selected) onTheme(selected)
      return
    }
    if (selected) saveTheme(nextEntry, selected)
    const keep: Record<string, string | undefined> = { screen: screen === 'map' ? undefined : screen }
    for (const k of ['bare', 'embed', 'fresh']) keep[k] = params.get(k) ?? undefined
    window.location.assign(href({ v: nextEntry.meta.id, theme: selected, ...keep }))
  }
  const onTheme = (t: string) => {
    saveTheme(entry, t)
    setChosen(t)
  }
  return (
    <Suspense fallback={null}>
      <Component
        initialScreen={screen}
        embed={embed}
        theme={theme}
        onTheme={onTheme}
        style={{ gallery: true, label: entry.meta.name, id: entry.style, pick }}
      />
    </Suspense>
  )
}

export default function GalleryApp({ route }: { route: Route }) {
  switch (route.kind) {
    case 'alone':
      return <Alone id={route.id} screen={route.screen} embed={route.embed} theme={route.theme} />
    case 'full':
      return <FullView id={route.id} screen={route.screen} theme={route.theme} />
    case 'compare':
      return <Compare ids={route.ids} screen={route.screen} />
    case 'grid':
      return <Gallery screen={route.screen} />
  }
}
