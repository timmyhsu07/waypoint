// Design gallery: two variants side by side, each at the design size scaled to its half, both interactive and
// both starting on the same screen.

import type { Screen } from './demo'
import { variantById } from './registry'
import { href } from './route'
import ScaledFrame from './ScaledFrame'

export default function Compare({ ids, screen }: { ids: [string, string]; screen: Screen }) {
  const fresh = new URLSearchParams(window.location.search).get('fresh') === '1' ? '1' : undefined
  const screenParam = screen === 'map' ? undefined : screen
  return (
    <div className="g-page g-comparing">
      <header className="g-bar g-bar-flat">
        <a className="g-back" href={href({ screen: screenParam, fresh })}>
          Gallery
        </a>
        <div className="g-bar-name">
          <strong>Compare</strong>
          <span>Both start on the same screen; each works on its own.</span>
        </div>
        <a className="g-btn g-btn-sm" href={href({ compare: `${ids[1]},${ids[0]}`, screen: screenParam, fresh })}>
          Swap sides
        </a>
      </header>
      <div className="g-pair">
        {ids.map((id) => {
          const meta = variantById(id)?.meta
          if (!meta) return null
          return (
            <section key={id} className="g-side" aria-label={meta.name}>
              <div className="g-side-head">
                <h2>{meta.name}</h2>
                <a href={href({ v: id, screen: screenParam, fresh })}>Open at full size</a>
              </div>
              <ScaledFrame
                src={href({ v: id, embed: '1', screen, fresh })}
                title={meta.name}
                interactive
                lazy={false}
              />
              <p className="g-desc">{meta.description}</p>
            </section>
          )
        })}
      </div>
    </div>
  )
}
