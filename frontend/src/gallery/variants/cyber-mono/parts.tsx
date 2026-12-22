// Cyber mono: the pieces every page shares. A frame is the HUD's thin rounded outline; its vertical tag is now a
// full-height spine that fills from the top with whatever the panel counts.

import type { CSSProperties, ReactNode } from 'react'

/** The vertical tag. `share` (0 to 1) is how much of it is solid; the words flip to black where it is. */
export function Spine({ text, share }: { text: string; share: number }) {
  return (
    <div className="cm-spine" style={{ '--fill': `${Math.round(share * 100)}%` } as CSSProperties}>
      <span className="cm-spine-t">{text}</span>
      <span className="cm-spine-on" aria-hidden>
        <span className="cm-spine-t">{text}</span>
      </span>
    </div>
  )
}

export function Frame({ label, spine, share, focal, className, children }: { label: string; spine: string; share: number; focal?: boolean; className?: string; children: ReactNode }) {
  return (
    <section className={`cm-frame${className ? ` ${className}` : ''}`} data-focal={focal || undefined} aria-label={label}>
      <Spine text={spine} share={share} />
      <div className="cm-body">{children}</div>
    </section>
  )
}

/** A numbered section head on a hairline. */
export function Head({ n, title, children }: { n: string; title: string; children?: ReactNode }) {
  return (
    <div className="cm-head">
      <span className="cm-head-n">{n}</span>
      <h2>{title}</h2>
      <i aria-hidden />
      {children && <span className="cm-head-r">{children}</span>}
    </div>
  )
}

/** A block meter: solid cells, then dither. */
export function Meter({ share, hot }: { share: number; hot?: boolean }) {
  return (
    <span className="cm-meter" data-hot={hot || undefined} aria-hidden>
      <i style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%` }} />
    </span>
  )
}

/** When a to do is due. Urgent ones are the only solid red on a page. */
export function Due({ when, urgent }: { when: string; urgent: boolean }) {
  return (
    <span className="cm-due" data-urgent={urgent || undefined}>
      {urgent && <span className="cm-sr">Urgent, </span>}
      {when}
    </span>
  )
}
