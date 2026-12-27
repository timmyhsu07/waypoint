// The lower deck. On Map, Today and Notes: folders, the command line and two keys. On the other pages, which need
// the height, the command line alone in one row.

import type { Hub } from '../../kit/hub'
import { inWeekOf } from '../../kit/dates'
import { FOCUS_S, useTimer } from '../../kit/timer'
import type { Demo } from '../../useDemo'
import CommandLine from './CommandLine'
import { liveGb, mmss } from './levels'
import { Square } from './parts'

type FolderItem = { id: string; name: string; dots: boolean[]; fill: number; tag: string; on: boolean; aria: string; pick: () => void; onTag?: () => void; tagOn?: boolean; tagAria?: string }

function FolderShape({ id, fill = 0 }: { id: string; fill?: number }) {
  return (
    <svg viewBox="0 0 132 74" preserveAspectRatio="none" aria-hidden>
      <defs>
        <clipPath id={`pt-f-${id}`}>
          <rect x="0" y={73 - fill * 60} width="132" height="80" />
        </clipPath>
      </defs>
      <path className="pt-folder-line" d="M1 73V7L6 1H46L55 13H131V73Z" />
      <path className="pt-folder-fill" clipPath={`url(#pt-f-${id})`} d={Array.from({ length: 20 }, (_, i) => `M${6 + i * 6.4} 68V18`).join('')} />
    </svg>
  )
}

function Folder({ f }: { f: FolderItem }) {
  return (
    <div className="pt-folder" data-ws={f.id} data-on={f.on || undefined}>
      <button type="button" className="pt-folder-main" aria-pressed={f.on} aria-label={f.aria} onClick={f.pick}>
        <FolderShape id={f.id} fill={f.fill} />
        <span className="pt-folder-row">
          <b>{f.name}</b>
          <span className="pt-dots" aria-hidden>
            {f.dots.map((on, i) => (
              <i key={i} data-on={on || undefined} />
            ))}
          </span>
        </span>
      </button>
      <span className="pt-folder-tag">
        {f.onTag ? (
          <button type="button" aria-pressed={f.tagOn} aria-label={f.tagAria} onClick={f.onTag}>
            {f.tag}
          </button>
        ) : (
          <span>{f.tag}</span>
        )}
      </span>
    </div>
  )
}

type Props = { d: Demo; hub: Hub; only: string | null; setOnly: (id: string | null) => void }

function items({ d, hub, only, setOnly }: Props): FolderItem[] {
  const screen = d.state.screen
  if (screen === 'notes') {
    const names = ['This week', ...hub.workspaces.map((w) => w.name)]
    return names.map((name) => {
      const pages = name === 'This week' ? hub.pages.filter((n) => inWeekOf(n.path, hub.v.now.iso)) : hub.pages.filter((n) => n.folder === name)
      const n = `${pages.length || 'No'} ${pages.length === 1 ? 'page' : 'pages'}`
      return {
        id: hub.workspaces.find((w) => w.name === name)?.id ?? 'week',
        name,
        dots: pages.slice(0, 12).map((p) => p.id === hub.page.id),
        fill: Math.min(1, pages.length / 6),
        tag: n,
        on: pages.some((p) => p.id === hub.page.id),
        aria: `Open folder ${name}, ${n}`,
        pick: () => !pages.some((p) => p.id === hub.page.id) && pages[0] && hub.openPage(pages[0].id),
      }
    })
  }
  const today = screen === 'today'
  return hub.workspaces.map((w) => {
    const open = w.todos.filter((t) => !t.done).length
    const todos = open === 0 ? 'No to dos' : open === 1 ? '1 to do' : `${open} to dos`
    return {
      id: w.id,
      name: w.name,
      dots: w.windows.slice(0, 12).map((x) => x.status === 'open'),
      fill: Math.min(1, liveGb(w.windows) / hub.v.memBudgetGb),
      // On Today the tag narrows the list above, so it says so.
      tag: !today ? `${w.word}, ${todos}` : only === w.id ? 'Show all to dos' : open ? `Show ${todos}` : todos,
      on: today ? only === w.id : hub.ws?.id === w.id,
      aria: `${today ? 'Open' : 'Select'} ${w.name}: ${w.word}, ${w.windows.length} windows, ${todos}`,
      pick: () => {
        hub.select(w.id)
        if (today) d.go('workspaces')
      },
      ...(today && { onTag: () => setOnly(only === w.id ? null : w.id), tagOn: only === w.id, tagAria: `Show only ${w.name} to dos: ${todos}` }),
    }
  })
}

function Squares({ d, hub }: { d: Demo; hub: Hub }) {
  const { view: v, state: s } = d
  const t = useTimer(hub.timer)
  if (s.screen === 'notes')
    return (
      <>
        <Square icon="code" label="Edit" pressed={s.noteMode === 'edit'} onClick={() => d.setNoteMode('edit')} />
        <Square icon="eye" label="Preview" pressed={s.noteMode === 'preview'} onClick={() => d.setNoteMode('preview')} />
      </>
    )
  if (s.screen === 'today')
    return (
      <>
        <Square
          icon={t.running ? 'pause' : 'play'}
          label={t.running ? `Pause ${mmss(t.leftS)}` : t.leftS === FOCUS_S ? 'Start focus' : `Resume ${mmss(t.leftS)}`}
          onClick={() => (t.running ? hub.timer.pause() : hub.timer.start())}
        />
        <Square icon={v.practice.running ? 'stop' : 'play'} label={v.practice.running ? `Stop ${v.practice.elapsed}` : 'Start practice'} onClick={v.practice.running ? d.practiceStop : d.practiceStart} />
      </>
    )
  const there = (hub.ws?.windows ?? []).filter((w) => w.status !== 'closed')
  const live = there.filter((w) => w.status === 'open').length
  return (
    <>
      <Square icon="asleep" label="Hide all" name={`Hide all in ${hub.ws?.name ?? 'this workspace'}`} disabled={live === 0} onClick={() => there.forEach((w) => w.status === 'open' && hub.flip(w))} />
      <Square icon="open" label="Show all" name={`Show all in ${hub.ws?.name ?? 'this workspace'}`} disabled={live === there.length} onClick={() => there.forEach((w) => w.status === 'asleep' && hub.flip(w))} />
    </>
  )
}

export function Deck(p: Props & { setTheme: (id: string) => void }) {
  const { d, hub, setTheme } = p
  const slim = !['map', 'today', 'notes'].includes(d.state.screen)
  const folders = slim ? [] : items(p)
  return (
    <div className="pt-deck" data-slim={slim || undefined}>
      {!slim && (
        <div className="pt-folders" role="group" aria-label={d.state.screen === 'notes' ? 'Note folders' : 'Workspaces'} data-many={folders.length > 7 || undefined}>
          {folders.map((f) => (
            <Folder key={f.id} f={f} />
          ))}
        </div>
      )}
      <CommandLine d={d} hub={hub} setTheme={setTheme} slim={slim} />
      {!slim && (
        <div className="pt-squares">
          <Squares d={d} hub={hub} />
        </div>
      )}
    </div>
  )
}
