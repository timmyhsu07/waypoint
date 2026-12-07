import { RULE } from './rules'

/** The drafts' section header: ── 01 NAME ──────── meta ─ (with ✕ in place of the last rule when it can hide). */
export function SectionHead({
  ix,
  title,
  meta,
  onClose,
}: {
  ix: string
  title: string
  meta?: string
  /** O12: a right panel's ✕, which turns the panel off. */
  onClose?: () => void
}) {
  return (
    <div className="sh">
      <span className="rl" style={{ flex: '0 0 auto' }}>
        ──
      </span>
      <span className="ix">{ix}</span>
      <span>{title}</span>
      <span className="rl">{RULE}</span>
      {meta ? <span className="meta">{meta}</span> : null}
      {onClose ? (
        <button className="xbtn" onClick={onClose} aria-label={`Hide ${title}`}>
          ✕
        </button>
      ) : (
        <span className="rl" style={{ flex: '0 0 auto' }}>
          ─
        </span>
      )}
    </div>
  )
}
