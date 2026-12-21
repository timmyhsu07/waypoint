// Design gallery: one variant at full size, under a slim bar (back to the gallery, the neighbors, desktop or
// phone width, open it alone in a new tab). The variant runs in an iframe so its own layout rules apply to the
// width it is given.

import { useEffect, useRef, useState } from 'react'
import type { Screen } from './demo'
import { VARIANTS } from './registry'
import { href } from './route'

// A phone-sized frame (390 wide, up to 844 tall), so the variant's own small-screen rules apply.
const PHONE = { w: 390 }

export default function FullView({ id, screen, theme }: { id: string; screen: Screen; theme?: string }) {
  const i = VARIANTS.findIndex((v) => v.meta.id === id)
  const entry = VARIANTS[i]
  const prev = VARIANTS[(i - 1 + VARIANTS.length) % VARIANTS.length]
  const next = VARIANTS[(i + 1) % VARIANTS.length]
  const params = new URLSearchParams(window.location.search)
  const fresh = params.get('fresh') === '1' ? '1' : undefined
  const [phone, setPhone] = useState(params.get('device') === 'phone')
  const screenParam = screen === 'map' ? undefined : screen
  const src = href({ v: id, bare: '1', screen: screenParam, fresh, theme })
  const frame = useRef<HTMLIFrameElement | null>(null)

  useEffect(() => {
    window.history.replaceState(null, '', href({ v: id, screen: screenParam, fresh, theme, device: phone ? 'phone' : undefined }))
  }, [id, screenParam, fresh, theme, phone])

  useEffect(() => {
    document.title = `${entry.meta.name}, Waypoint designs`
  }, [entry])

  // Keys go to the variant straight away (Cmd K opens its switcher).
  const focusFrame = () => frame.current?.contentWindow?.focus()

  return (
    <div className="g-full">
      <header className="g-bar">
        <a className="g-back" href={href({ screen: screenParam, fresh })}>
          Gallery
        </a>
        <div className="g-bar-name">
          <strong>{entry.meta.name}</strong>
          <span>{entry.meta.tagline}</span>
        </div>
        <nav className="g-bar-nav" aria-label="Other designs">
          <a href={href({ v: prev.meta.id, screen: screenParam, fresh, device: phone ? 'phone' : undefined })}>Previous: {prev.meta.name}</a>
          <a href={href({ v: next.meta.id, screen: screenParam, fresh, device: phone ? 'phone' : undefined })}>Next: {next.meta.name}</a>
        </nav>
        <div className="g-segs g-segs-sm" role="group" aria-label="Width">
          <button type="button" aria-pressed={!phone} onClick={() => setPhone(false)}>
            Desktop
          </button>
          <button type="button" aria-pressed={phone} onClick={() => setPhone(true)}>
            Phone
          </button>
        </div>
        <a className="g-btn g-btn-sm" href={src} target="_blank" rel="noreferrer">
          Open alone
        </a>
      </header>
      <main className={phone ? 'g-stage g-stage-phone' : 'g-stage'}>
        <iframe
          key={phone ? 'phone' : 'desktop'}
          ref={frame}
          title={entry.meta.name}
          src={src}
          onLoad={focusFrame}
          style={phone ? { width: PHONE.w } : undefined}
        />
      </main>
    </div>
  )
}
