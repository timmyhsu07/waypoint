// Design gallery: which view the address asks for (route.ts): the grid, one variant at full size under the
// gallery bar, a variant alone (a new tab, or inside a preview tile), or two side by side.

import { Suspense } from 'react'
import Compare from './Compare'
import type { Screen } from './demo'
import FullView from './FullView'
import Gallery from './Gallery'
import { variantById } from './registry'
import type { Route } from './route'

function Alone({ id, screen, embed }: { id: string; screen: Screen; embed: boolean }) {
  const entry = variantById(id)
  if (!entry) return null
  const { Component } = entry
  return (
    <Suspense fallback={null}>
      <Component initialScreen={screen} embed={embed} />
    </Suspense>
  )
}

export default function GalleryApp({ route }: { route: Route }) {
  switch (route.kind) {
    case 'alone':
      return <Alone id={route.id} screen={route.screen} embed={route.embed} />
    case 'full':
      return <FullView id={route.id} screen={route.screen} />
    case 'compare':
      return <Compare ids={route.ids} screen={route.screen} />
    case 'grid':
      return <Gallery screen={route.screen} />
  }
}
