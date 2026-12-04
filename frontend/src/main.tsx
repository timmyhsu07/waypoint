import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fonts are bundled (no network fonts): Saira Condensed for labels, JetBrains Mono for readouts,
// Instrument Serif for the mark.
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import '@fontsource/ibm-plex-mono/700.css'
import './theme.css'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
