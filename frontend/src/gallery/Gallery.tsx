// Design gallery: the grid. Every tile previews its variant at the same size, on the same screen and sample
// day; the name is what to give feedback by. Pick two tiles to compare them side by side.

import { useEffect, useState } from 'react'
import { clearSavedSettings, hasSavedSettings } from './customize'
import { SCREENS, type Screen } from './demo'
import { VARIANTS } from './registry'
import { href } from './route'
import ScaledFrame from './ScaledFrame'

function freshFromUrl(): boolean {
  return new URLSearchParams(window.location.search).get('fresh') === '1'
}

export default function Gallery({ screen: initial }: { screen: Screen }) {
  const [screen, setScreen] = useState<Screen>(initial)
  const [fresh, setFresh] = useState(freshFromUrl)
  const [picked, setPicked] = useState<string[]>([])
  const [saved, setSaved] = useState<Record<string, boolean>>(() => savedMap())
  const [reloads, setReloads] = useState<Record<string, number>>({})

  // Keep the address in step, so a reload or a shared link shows the same grid.
  useEffect(() => {
    window.history.replaceState(null, '', href({ screen: screen === 'map' ? undefined : screen, fresh: fresh ? '1' : undefined }))
  }, [screen, fresh])

  // A full view in another tab may change or reset a variant's settings.
  useEffect(() => {
    const onStorage = () => setSaved(savedMap())
    const onFocus = () => setSaved(savedMap())
    window.addEventListener('storage', onStorage)
    window.addEventListener('focus', onFocus)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('focus', onFocus)
    }
  }, [])

  const togglePick = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 2 ? [p[1], id] : [...p, id]))

  const resetOne = (id: string) => {
    clearSavedSettings(id)
    setSaved(savedMap())
    setReloads((r) => ({ ...r, [id]: (r[id] ?? 0) + 1 }))
  }

  const screenParam = screen === 'map' ? undefined : screen
  const compareHref = picked.length === 2 ? href({ compare: picked.join(','), screen: screenParam, fresh: fresh ? '1' : undefined }) : null

  return (
    <div className="g-page">
      <header className="g-head">
        <div>
          <h1>Waypoint designs</h1>
          <p className="g-lede">
            {VARIANTS.length} directions on the same sample day, Monday 14 December at 5:20 PM. Each one works: open it
            to click through every page. The app itself is unchanged.
          </p>
        </div>
        <a className="g-btn" href="/">
          Open the app
        </a>
      </header>

      <div className="g-tools" role="group" aria-label="Preview settings">
        <fieldset className="g-seg">
          <legend>Start on</legend>
          <div className="g-segs">
            {SCREENS.map((s) => (
              <button key={s.id} type="button" aria-pressed={screen === s.id} onClick={() => setScreen(s.id)}>
                {s.label}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="g-seg">
          <legend>Previews show</legend>
          <div className="g-segs">
            <button type="button" aria-pressed={!fresh} onClick={() => setFresh(false)}>
              Your settings
            </button>
            <button type="button" aria-pressed={fresh} onClick={() => setFresh(true)}>
              Defaults
            </button>
          </div>
        </fieldset>
        <div className="g-compare">
          {compareHref ? (
            <a className="g-btn g-primary" href={compareHref}>
              Compare {nameOf(picked[0])} and {nameOf(picked[1])}
            </a>
          ) : (
            <span className="g-hint">{picked.length === 1 ? `Pick one more to compare with ${nameOf(picked[0])}` : 'Pick two to compare side by side'}</span>
          )}
        </div>
      </div>

      <ul className="g-grid">
        {VARIANTS.map(({ meta }) => {
          const fullHref = href({ v: meta.id, screen: screenParam, fresh: fresh ? '1' : undefined })
          const aloneHref = href({ v: meta.id, bare: '1', screen: screenParam, fresh: fresh ? '1' : undefined })
          const embedSrc = href({ v: meta.id, embed: '1', screen, fresh: fresh ? '1' : undefined, r: String(reloads[meta.id] ?? 0) })
          const isPicked = picked.includes(meta.id)
          return (
            <li key={meta.id} className={isPicked ? 'g-tile g-picked' : 'g-tile'}>
              <a className="g-preview" href={fullHref} aria-label={`Open ${meta.name}`}>
                <ScaledFrame key={embedSrc} src={embedSrc} title={`${meta.name} preview`} interactive={false} />
              </a>
              <div className="g-info">
                <h2>{meta.name}</h2>
                <p className="g-tagline">{meta.tagline}</p>
                <p className="g-desc">{meta.description}</p>
                <p className="g-lineage">From {meta.lineage}</p>
                <div className="g-actions">
                  <a className="g-btn g-primary" href={fullHref}>
                    Open
                  </a>
                  <a className="g-btn" href={aloneHref} target="_blank" rel="noreferrer">
                    Open alone
                  </a>
                  <button type="button" className="g-btn" aria-pressed={isPicked} onClick={() => togglePick(meta.id)}>
                    {isPicked ? 'Picked' : 'Compare'}
                  </button>
                  {saved[meta.id] && !fresh && (
                    <button type="button" className="g-link" onClick={() => resetOne(meta.id)}>
                      Customized: reset
                    </button>
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function savedMap(): Record<string, boolean> {
  return Object.fromEntries(VARIANTS.map((v) => [v.meta.id, hasSavedSettings(v.meta.id)]))
}

function nameOf(id: string | undefined): string {
  return VARIANTS.find((v) => v.meta.id === id)?.meta.name ?? ''
}
