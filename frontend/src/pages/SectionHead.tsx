import { RULE } from './rules'

/** The drafts' section header: ── 01 NAME ──────── meta ─ */
export function SectionHead({ ix, title, meta }: { ix: string; title: string; meta?: string }) {
  return (
    <div className="sh">
      <span className="rl" style={{ flex: '0 0 auto' }}>
        ──
      </span>
      <span className="ix">{ix}</span>
      <span>{title}</span>
      <span className="rl">{RULE}</span>
      {meta ? <span className="meta">{meta}</span> : null}
      <span className="rl" style={{ flex: '0 0 auto' }}>
        ─
      </span>
    </div>
  )
}
