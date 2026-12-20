// Design gallery entry (/gallery/): compares alternative directions for Waypoint on sample data. The app at /
// is untouched, and nothing here calls the API.

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import './base.css'
import './gallery.css'
import GalleryApp from './GalleryApp'
import { VARIANTS } from './registry'
import { parseRoute } from './route'

const route = parseRoute(
  window.location.search,
  VARIANTS.map((v) => v.meta.id),
)

// The gallery's own styles apply only around a variant, never inside one shown alone.
document.documentElement.dataset.galleryView = route.kind

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GalleryApp route={route} />
  </StrictMode>,
)
