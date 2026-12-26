// The three candidate ways to get around (model.ts). One structure, the control panels' four skins (nav.css).

import { useEffect } from 'react'
import type { Skin } from '../control/model'
import type { Screen } from '../demo'
import { usePopover } from '../usePopover'
import { GROUPS, type Nav } from './model'
import './nav.css'

type Props = { nav: Nav; skin: Skin }

function Item({ nav, page, hint, k }: { nav: Nav; page: { id: Screen; label: string; hint: string }; hint?: boolean; k?: number }) {
  const n = nav.counts[page.id]
  return (
    <button type="button" className="nv-item" aria-current={!nav.settings && nav.screen === page.id ? 'page' : undefined} onClick={() => nav.go(page.id)}>
      <span className="nv-name">{page.label}</span>
      {n ? <span className="nv-n" aria-label={`${n} waiting`}>{n}</span> : null}
      {hint && <span className="nv-hint">{page.hint}</span>}
      {k && <kbd>⌘{k}</kbd>}
    </button>
  )
}
/** Models is a part of Settings, so its page keeps Settings lit. */
const onSettings = (nav: Nav) => nav.settings || nav.screen === 'models'
const Settings = ({ nav, k }: { nav: Nav; k?: boolean }) => (
  <button type="button" className="nv-item nv-set" aria-current={onSettings(nav) ? 'page' : undefined} onClick={nav.openSettings}>
    <span className="nv-name">Settings</span>
    {k && <kbd>⌘,</kbd>}
  </button>
)

/** 1: the same bar, with the pages paired by what they are for. Every page is still one click. */
export function Groups({ nav, skin }: Props) {
  return (
    <nav className="nv nv-bar" data-skin={skin} aria-label="Pages">
      {GROUPS.map((g) => (
        <span key={g.id} className="nv-g" role="group" aria-label={g.label}>
          {g.pages.map((p) => <Item key={p.id} nav={nav} page={p} />)}
        </span>
      ))}
      <span className="nv-g">
        <Settings nav={nav} />
      </span>
    </nav>
  )
}

/** 2: a list down the left, with headings, what waits and the keys. Search and Settings live in it too. */
export function Rail({ nav, skin }: Props) {
  return (
    <nav className="nv nv-rail" data-skin={skin} aria-label="Pages">
      <button type="button" className="nv-item nv-search" onClick={nav.search}>
        <span className="nv-name">Search</span>
        <kbd>⌘K</kbd>
      </button>
      {GROUPS.map((g, i) => (
        <div key={g.id} role="group" aria-label={g.label}>
          <h2>
            {g.label} <kbd>⌘{i + 1}</kbd>
          </h2>
          {g.pages.map((p) => <Item key={p.id} nav={nav} page={p} />)}
        </div>
      ))}
      <Settings nav={nav} k />
    </nav>
  )
}

/** 3: one button that names the page you are on, and opens a panel of all of them. */
export function OneMenu({ nav, skin }: Props) {
  const pop = usePopover()
  const { setOpen } = pop
  const { startOpen, settings } = nav
  useEffect(() => {
    if (startOpen) setOpen(true)
  }, [startOpen, setOpen])
  const pages = GROUPS.flatMap((g) => g.pages)
  const here = settings || nav.screen === 'models' ? 'Settings' : pages.find((p) => p.id === nav.screen)?.label
  const waits = pages.filter((p) => p.id !== nav.screen && nav.counts[p.id])
  return (
    <div className="nv nv-one" data-skin={skin}>
      <button className="nv-here" {...pop.triggerProps}>
        {here} <i aria-hidden>▾</i>
      </button>
      {waits.map((p) => (
        <button key={p.id} type="button" className="nv-wait" onClick={() => nav.go(p.id)}>
          <b>{nav.counts[p.id]}</b> {p.label}
        </button>
      ))}
      {pop.open && (
        <nav {...pop.panelProps} className="nv-panel" aria-label="Pages" onClickCapture={() => window.setTimeout(pop.close)}>
          {GROUPS.map((g, i) => (
            <div key={g.id} role="group" aria-label={g.label}>
              <h2>
                {g.label} <kbd>⌘{i + 1}</kbd>
              </h2>
              {g.pages.map((p) => <Item key={p.id} nav={nav} page={p} hint />)}
            </div>
          ))}
          <div className="nv-last">
            <Settings nav={nav} k />
          </div>
        </nav>
      )}
    </div>
  )
}
