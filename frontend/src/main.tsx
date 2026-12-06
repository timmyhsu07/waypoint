import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fonts are bundled (no network fonts): IBM Plex Mono for everything, VT323 for the big readouts (the footer
// clock).
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import '@fontsource/ibm-plex-mono/700.css'
import '@fontsource/vt323/400.css'
import './theme.css'
import './index.css'
import App from './App.tsx'
import { shellMode } from './shell'
import SwitcherApp from './SwitcherApp.tsx'

createRoot(document.getElementById('root')!).render(
  // M11: the hotkey's popup is the switcher alone; Waypoint.app and a browser tab get every page.
  <StrictMode>{shellMode() === 'switcher' ? <SwitcherApp /> : <App />}</StrictMode>,
)
