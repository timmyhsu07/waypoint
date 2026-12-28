// The Map's folders in four more looks (0.19, on trial, Control's "Map folders"), and what the line under each one says. In
// all of them a folder is still a workspace: a click picks it, and a window row dropped on it is filed there. What a look
// adds is something to do without leaving the Map: go to one window, hide or show them all, start the next to do.

import { useMemo } from 'react'
import type { Hub, Win, Ws } from '../../kit/hub'
import { aboutOpen, memWords } from '../../kit/memory'
import { STATUS_WORD } from '../../kit/rules'
import { isLate, whenWords } from '../../kit/todo'
import type { Demo } from '../../useDemo'
import { FolderShape, type FolderItem } from './FolderShape'
import { raise, seedOf } from './designs'
import { path, type Camera } from './iso'
import { liveGb } from './levels'
import { signText } from './neon'
import { Icon } from './parts'
import { useLooks } from './Tower'
import { facesOf } from './towers'

const firstOf = (w: Ws) => {
  const open = w.todos.filter((t) => !t.done)
  return open.find(isLate) ?? open.find((t) => t.urgent) ?? open[0] ?? null
}
/** Hides what is open here, or shows it all again when nothing is. */
export function flipAll(w: Ws, hub: Hub): { verb: 'Hide all' | 'Show all'; run?: () => void } {
  const open = w.windows.filter((x) => x.status === 'open')
  const list = open.length ? open : w.windows.filter((x) => x.status === 'asleep')
  return { verb: open.length ? 'Hide all' : 'Show all', run: list.length ? () => list.forEach((x) => hub.flip(x)) : undefined }
}
/** What the line under a folder says, and what a click on it does. */
export function lineOf(says: string, w: Ws, d: Demo, hub: Hub): Pick<FolderItem, 'tag' | 'onTag' | 'tagAria' | 'tagHot'> {
  const open = w.todos.filter((t) => !t.done)
  const page = () => (hub.select(w.id), d.go('workspaces'))
  if (says === 'next') {
    const t = firstOf(w)
    return t ? { tag: `${whenWords(t.when)}: ${t.text}`, tagHot: t.urgent || isLate(t), tagAria: `Start the focus timer on ${t.text}`, onTag: () => hub.focusOn(t) } : { tag: 'Nothing to do' }
  }
  if (says === 'memory') {
    const all = flipAll(w, hub)
    return { tag: `${aboutOpen(w.windows)}${liveGb(w.windows)} GB, ${all.verb.toLowerCase()}`, tagAria: `${all.verb} in ${w.name}`, onTag: all.run }
  }
  if (says === 'left') return { tag: w.leftOff || 'No note yet', tagAria: `Left off: ${w.leftOff || 'no note yet'}. Open ${w.name}`, onTag: page }
  return { tag: `${w.word}, ${open.length === 0 ? 'no to dos' : open.length === 1 ? '1 to do' : `${open.length} to dos`}`, tagAria: `Open ${w.name}`, onTag: page }
}

const wordsOf = (w: Win) => `${w.status === 'open' ? 'Go to' : w.status === 'asleep' ? 'Show' : 'Reopen'} ${w.title}, ${w.app}, ${memWords(w)}, ${STATUS_WORD[w.status].toLowerCase()}`

type One = { f: FolderItem; w: Ws; hub: Hub }
const Tag = ({ f }: { f: FolderItem }) =>
  f.onTag ? (
    <button type="button" className="pt-fline" data-hot={f.tagHot || undefined} aria-label={f.tagAria} title={f.tagAria} onClick={f.onTag}>
      {f.tag}
    </button>
  ) : (
    <span className="pt-fline">{f.tag}</span>
  )

/** Sheets: every window is a sheet that stands out of its folder, as high as its memory. A sheet goes to its window. */
function Sheets({ f, w, hub }: One) {
  const most = Math.max(0.3, ...w.windows.map((x) => x.memGb))
  const urgent = w.todos.filter((t) => !t.done && (t.urgent || isLate(t))).length
  return (
    <div className="pt-folder pt-sheets" data-ws={w.id} data-on={f.on || undefined}>
      <div className="pt-sheets-in">
        <FolderShape id={`s-${w.id}`} />
        <div className="pt-sheets-row">
        {w.windows.slice(0, 7).map((x) => (
          <button key={x.key} type="button" className="pt-sheet" data-status={x.status} style={{ height: x.status === 'closed' ? 18 : Math.round(20 + (x.memGb / most) * 24) }} aria-label={wordsOf(x)} title={wordsOf(x)} onClick={() => hub.openWindow(x)}>
            {signText(x.app).slice(0, 4)}
          </button>
        ))}
        </div>
        {urgent > 0 && <i className="pt-clip" title={`${urgent} urgent`}>{urgent}</i>}
      </div>
      <button type="button" className="pt-flap" aria-pressed={f.on} aria-label={f.aria} onClick={f.pick}>
        <b>{f.name}</b>
        <span>{aboutOpen(w.windows)}{liveGb(w.windows)} GB</span>
        <i style={{ width: `${f.fill * 100}%` }} />
      </button>
      <Tag f={f} />
    </div>
  )
}

const SIDE: Camera = { theta: 0.5, scale: 9.4, tilt: 0.3, cx: 0, cy: 0 }
/** Towers: the workspace's own buildings from the Map, looked at through its folder. */
function Towers({ f, w, hub, looks }: One & { looks: ReturnType<typeof useLooks> }) {
  const art = useMemo(() => {
    const shown = w.windows.slice(0, 6)
    const step = 126 / Math.max(3, shown.length)
    const most = Math.max(0.5, ...shown.map((x) => x.memGb))
    return shown.map((x, i) => {
      const wide = Math.min(2.5, (step * 0.8) / SIDE.scale)
      const site = { look: looks.get(x.key) ?? { design: i, copy: 0 }, seed: seedOf(x.key), at: [0, 0] as [number, number], w: wide, d: wide, turn: 0 }
      const cam = { ...SIDE, cx: 4 + step * (i + 0.5), cy: 68 }
      const mods = facesOf(cam, site, raise(site.look, wide, wide, x.status === 'closed' ? 3 : 10 + (x.memGb / most) * 42, 27, site.seed).mods)
      return { x, parts: mods.map((m) => ({ d: [...m.front, ...m.side, m.roof].map((q) => path(q)).join(''), lit: m.light })) }
    })
  }, [w.windows, looks])
  return (
    <div className="pt-folder pt-skyfolder" data-ws={w.id} data-on={f.on || undefined}>
      <FolderShape id={`t-${w.id}`} onClick={f.pick} />
      <svg className="pt-minis" viewBox="0 0 132 74" preserveAspectRatio="xMidYMax meet" role="group" aria-label={`${w.name}, windows`}>
        {art.map(({ x, parts }) => (
          <g key={x.key} className="pt-mini" data-live={x.status === 'open' || undefined} role="button" tabIndex={0} aria-label={wordsOf(x)} onClick={() => hub.openWindow(x)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), hub.openWindow(x))}>
            <title>{wordsOf(x)}</title>
            {parts.map((m, i) => (
              <path key={i} d={m.d} data-lit={m.lit || undefined} />
            ))}
          </g>
        ))}
      </svg>
      <button type="button" className="pt-folder-main pt-folder-row" aria-pressed={f.on} aria-label={f.aria} onClick={f.pick}>
        <b>{f.name}</b>
        <span className="pt-dim">{aboutOpen(w.windows)}{liveGb(w.windows)} GB</span>
      </button>
      <Tag f={f} />
    </div>
  )
}

/** Shards: a data cartridge in its slot. Out hides its open windows, In shows them again. */
function Shard({ f, w, hub }: One) {
  const all = flipAll(w, hub)
  const live = w.windows.some((x) => x.status === 'open')
  return (
    <div className="pt-folder pt-shard" data-ws={w.id} data-on={f.on || undefined} data-in={live || undefined}>
      <button type="button" className="pt-shard-main" aria-pressed={f.on} aria-label={f.aria} onClick={f.pick}>
        <b>{f.name}</b>
        <span className="pt-shard-gb">
          {liveGb(w.windows).toFixed(2)}
          <small>GB</small>
        </span>
        <span className="pt-shard-leds" aria-hidden>
          {w.windows.slice(0, 8).map((x) => (
            <i key={x.key} data-status={x.status} />
          ))}
        </span>
      </button>
      <button type="button" className="pt-shard-do" disabled={!all.run} aria-label={`${all.verb} in ${w.name}`} title={`${all.verb} in ${w.name}`} onClick={all.run}>
        {live ? 'Out' : 'In'}
      </button>
      <i className="pt-shard-pins" aria-hidden />
      <Tag f={f} />
    </div>
  )
}

/** Drawer: one drawer of folders. The picked one is pulled out, with its windows and its next to do in it. */
function Drawer({ list, d, hub }: { list: FolderItem[]; d: Demo; hub: Hub }) {
  const at = Math.max(0, list.findIndex((f) => f.on))
  const f = list[at]
  const w = hub.workspaces.find((x) => x.id === f?.id)
  if (!f || !w) return null
  const all = flipAll(w, hub)
  const t = firstOf(w)
  return (
    <div className="pt-drawer">
      <div className="pt-drawer-tabs">
        {list.map((x) => (
          <span key={x.id} className="pt-folder" data-ws={x.id} data-on={x.on || undefined}>
            <button type="button" aria-pressed={x.on} aria-label={x.aria} onClick={x.pick}>
              <b>{x.name}</b>
              <span className="pt-dots" aria-hidden>
                {x.dots.map((on, i) => (
                  <i key={i} data-on={on || undefined} />
                ))}
              </span>
            </button>
          </span>
        ))}
      </div>
      <div className="pt-drawer-in" data-ws={w.id}>
        <ul>
          {w.windows.slice(0, 6).map((x) => (
            <li key={x.key} data-status={x.status}>
              <button type="button" className="pt-drawer-go" title={wordsOf(x)} aria-label={wordsOf(x)} onClick={() => hub.openWindow(x)}>
                {x.title}
              </button>
              <button type="button" aria-label={`${x.status === 'open' ? 'Hide' : 'Show'} ${x.title}`} title={x.status === 'open' ? 'Hide' : 'Show'} onClick={() => hub.flip(x)}>
                <Icon name={x.status === 'open' ? 'open' : 'asleep'} size={15} />
              </button>
            </li>
          ))}
          {!w.windows.length && <li className="pt-quiet">No windows filed here.</li>}
        </ul>
        <div className="pt-drawer-side">
          {t ? (
            <p>
              <span title={t.text}>{t.text}</span>
              <b className="pt-num" data-hot={t.urgent || isLate(t) || undefined}>{whenWords(t.when)}</b>
            </p>
          ) : (
            <p className="pt-dim">Nothing to do here.</p>
          )}
          <div className="pt-btns">
            {t && <button type="button" className="pt-btn" onClick={() => hub.focusOn(t)}>Start</button>}
            <button type="button" className="pt-btn" disabled={!all.run} onClick={all.run}>{all.verb}</button>
            <button type="button" className="pt-btn" onClick={() => (hub.select(w.id), d.go('workspaces'))}>Open</button>
          </div>
          <Tag f={{ ...f, ...lineOf('left', w, d, hub), tag: `Left off: ${w.leftOff || 'no note yet'}` }} />
        </div>
      </div>
    </div>
  )
}

export function MapFolders({ look, list, d, hub }: { look: string; list: FolderItem[]; d: Demo; hub: Hub }) {
  const looks = useLooks(hub.workspaces)
  if (look === 'drawer') return <Drawer list={list} d={d} hub={hub} />
  return (
    <>
      {list.map((f) => {
        const w = hub.workspaces.find((x) => x.id === f.id)
        if (!w) return null
        return look === 'sheets' ? <Sheets key={f.id} f={f} w={w} hub={hub} /> : look === 'shards' ? <Shard key={f.id} f={f} w={w} hub={hub} /> : <Towers key={f.id} f={f} w={w} hub={hub} looks={looks} />
      })}
    </>
  )
}
