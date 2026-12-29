// The pages in the top bar, joined by what they are for (model.ts). Every page is one click. Three skins (nav.css):
// Code terminal has its pages in the explorer instead (variants/code-editor/index.tsx).

import type { Skin } from '../control/model'
import type { Screen } from '../demo'
import { GROUPS, type Nav } from './model'
import './nav.css'

function Item({ nav, page }: { nav: Nav; page: { id: Screen; label: string } }) {
  const n = nav.counts[page.id]
  return (
    <button type="button" className="nv-item" aria-current={!nav.over && nav.screen === page.id && !(page.id === 'notes' && nav.oldOpen) ? 'page' : undefined} onClick={() => nav.go(page.id)}>
      {page.label}
      {n ? <span className="nv-n" aria-label={`${n} waiting`}>{n}</span> : null}
    </button>
  )
}

export function Groups({ nav, skin }: { nav: Nav; skin: Skin }) {
  return (
    <nav className="nv nv-bar" data-skin={skin} aria-label="Pages">
      {GROUPS.map((g, i) => (
        <span key={g.id} className="nv-g" role="group" aria-label={g.label} title={`${g.label}: Cmd ${i + 1}`}>
          {g.pages.map((p) => <Item key={p.id} nav={nav} page={p} />)}
          {g.id === 'work' && nav.hasOld && (
            <button type="button" className="nv-item" aria-current={!nav.over && nav.screen === 'notes' && nav.oldOpen ? 'page' : undefined} onClick={nav.openOldNotes}>
              Old notes
            </button>
          )}
        </span>
      ))}
      <span className="nv-g">
        <button type="button" className="nv-item" title="Sync: Cmd 5" aria-current={nav.sync ? 'page' : undefined} onClick={nav.openSync}>
          Sync
        </button>
        <button type="button" className="nv-item nv-set" title="Settings: Cmd ," aria-current={nav.settings || (!nav.sync && nav.screen === 'models') ? 'page' : undefined} onClick={nav.openSettings}>
          Settings
        </button>
      </span>
    </nav>
  )
}
