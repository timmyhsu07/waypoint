// Cyber HUD: the pieces the pages share.

import type { ReactNode } from 'react'
import type { Demo } from '../../useDemo'
import { liveMem } from './helpers'
import { Tear } from './tear'

/** A thin rounded outline with a vertical label in a hairline box on its left side. */
export function Frame({ tag, focal, className, children, label }: { tag: string; focal?: boolean; className?: string; children: ReactNode; label?: string }) {
  return (
    <section className={`ch-frame${focal ? ' ch-frame-focal' : ''}${className ? ` ${className}` : ''}`} aria-label={label ?? tag}>
      <span className="ch-tag" aria-hidden>
        {tag}
      </span>
      <div className="ch-frame-body">{children}</div>
    </section>
  )
}

/** The magenta sun with the wave pin's gaps across its lower half. */
export function Sun({ size = 180 }: { size?: number }) {
  const gaps = [0.56, 0.64, 0.71, 0.78, 0.84, 0.9]
  return (
    <svg className="ch-sun" width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <defs>
        <linearGradient id="ch-sun-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sun-top)" />
          <stop offset="1" stopColor="var(--sun-bottom)" />
        </linearGradient>
        <mask id="ch-sun-m">
          <rect width="100" height="100" fill="white" />
          {gaps.map((y, i) => (
            <rect key={y} x="0" y={y * 100} width="100" height={1 + i * 0.55} fill="black" />
          ))}
        </mask>
      </defs>
      <circle cx="50" cy="50" r="48" fill="url(#ch-sun-g)" mask="url(#ch-sun-m)" />
    </svg>
  )
}

/** A stepped bar of cells, like pixel art. */
export function Cells({ share, cells = 12, quiet }: { share: number; cells?: number; quiet?: boolean }) {
  const n = Math.round(Math.max(0, Math.min(1, share)) * cells)
  return (
    <span className={`ch-cells${quiet ? ' ch-quiet' : ''}`} aria-hidden>
      {Array.from({ length: cells }, (_, i) => (
        <i key={i} className={i < n ? 'on' : undefined} />
      ))}
    </span>
  )
}

type Ws = Demo['view']['workspaces'][number]

/** One workspace: state, open memory, its windows (click sleeps or wakes) and its open to dos. The map's
 *  selected panel is `full`: a heading instead of a select button, and to dos that can be checked off. */
export function WorkspaceBody({ d, ws, full }: { d: Demo; ws: Ws; full?: boolean }) {
  const mem = liveMem(ws.windows)
  const open = ws.todos.filter((t) => !t.done)
  const i = d.view.workspaces.findIndex((w) => w.id === ws.id)
  const head = (
    <>
      <span className="ch-h2 ch-glow">{ws.name}</span>
      <span className="ch-word-state">{ws.state}</span>
    </>
  )
  return (
    <>
      {full ? (
        <h2 className="ch-ws-head">{head}</h2>
      ) : (
        <button type="button" className="ch-ws-head" aria-pressed={d.state.wsIndex === i} onClick={() => d.selectWorkspace(i)}>
          {head}
        </button>
      )}
      <div className="ch-sub">{ws.sub}</div>
      <div className="ch-mem">
        <Cells share={mem / d.view.memBudgetGb} />
        <Tear value={mem} className="ch-num">
          {mem.toFixed(2)} GB
        </Tear>
      </div>
      <ul className="ch-wins">
        {ws.windows.map((w) => (
          <li key={w.index}>
            <button
              type="button"
              className="ch-win"
              data-mode={w.mode}
              aria-label={`${w.app}, ${w.title}: ${w.mode === 'live' ? 'open, click to sleep' : 'asleep, click to wake'}`}
              onClick={() => d.flipWindow(ws.id, w.index)}
            >
              <span className="ch-win-dot" aria-hidden />
              <span className="ch-win-name">{w.title}</span>
              <span className="ch-win-app">{w.app}</span>
              <span className="ch-win-mode">{w.mode === 'live' ? 'OPEN' : 'ASLEEP'}</span>
            </button>
          </li>
        ))}
      </ul>
      {open.length > 0 && (
        <ul className="ch-ws-todos" aria-label={`${ws.name} to dos`}>
          <li className="ch-caps ch-lab">To dos</li>
          {open.map((t) => (
            <li key={t.id} className={full ? 'ch-ws-todo ch-ws-todo-full' : 'ch-ws-todo'}>
              {full && <button type="button" className="ch-check" role="checkbox" aria-checked={false} aria-label={`Done: ${t.text}`} onClick={() => d.toggleTodo(t.id)} />}
              <span>{t.text}</span>
              <span className={t.urgent ? 'ch-due' : 'ch-when'}>
                {t.length} · {t.when}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="ch-next">
        {ws.live} of {ws.windows.length} windows open{ws.next ? '' : ', no open to dos'}
      </div>
    </>
  )
}
