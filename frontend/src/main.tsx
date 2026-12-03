import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fonts are bundled (no network fonts): Saira Condensed for labels, JetBrains Mono for readouts,
// Instrument Serif for the mark.
import '@fontsource/saira-condensed/400.css'
import '@fontsource/saira-condensed/500.css'
import '@fontsource/saira-condensed/600.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import '@fontsource/instrument-serif/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import './theme.css'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
