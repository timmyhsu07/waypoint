// The model a job tries first: its name with a small arrow, and the system's own menu to pick another one.

import './pick.css'

export function PickModel({ job, model, choices, onPick, className = '' }: { job: string; model: string; choices: string[]; onPick: (model: string) => void; className?: string }) {
  return (
    <span className={`kit-pick ${className}`} data-first>
      {model}
      <i aria-hidden>▾</i>
      <select aria-label={`${job} starts with ${model}, pick another`} title="Pick another model" value={model} onChange={(e) => onPick(e.target.value)}>
        {[...new Set([model, ...choices])].map((m) => (
          <option key={m}>{m}</option>
        ))}
      </select>
    </span>
  )
}
