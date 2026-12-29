// notes.md: the one blank Notes page as an editor, with line numbers, the line you are on lit and a small map of the page.
// The old notes are files of their own (pages.ts, noteDoc).

import { useMemo, useState } from 'react'
import { painter, PLAIN_INKS } from '../../kit/inks'
import { Pad } from '../../kit/Pad'
import { useBlank, type BlankFrom } from '../../kit/useBlank'

export function BlankNotes({ from, theme, wait, onHome }: { from: BlankFrom; theme: string; /** What to say while the page is not there yet. */ wait: string; onHome: () => void }) {
  const b = useBlank(from)
  const [at, setAt] = useState('')
  const paint = useMemo(() => {
    const all = painter(theme, { go: 'var(--br)', dim: 'var(--com)', hot: 'var(--hot)' })
    return (ink: string) => all(ink) ?? `var(--w-${ink})`
  }, [theme])
  return (
    <section className="grp blank" style={{ flex: '1 1 0' }} aria-label="notes.md">
      <nav className="crumbs chrome" aria-label="notes.md path">
        <button type="button" onClick={onHome}>waypoint</button>
        <span className="sep" aria-hidden="true">›</span>
        <span className="cur">notes.md</span>
        <span className="say" role="status">{b.ready ? b.says.toLowerCase() : ''}</span>
        {b.retry && <button type="button" className="tpl" onClick={b.retry}>▸ retry</button>}
        <span className="say">{b.items}</span>
        <span className="sp" />
        <span className="say pos">{at}</span>
        <button type="button" className="tpl" disabled={!b.ready} onClick={b.insert}>▸ add template</button>
      </nav>
      {b.conflict && (
        <p className="outside" role="alert">
          <span className="c-hot">changed outside waypoint</span>
          <button type="button" className="c-lens" onClick={from.reload}>▸ reload</button>
          <button type="button" className="c-lens" onClick={from.keep}>▸ keep mine</button>
        </p>
      )}
      {b.ready
        ? <Pad key={b.open} {...b.pad} inks={PLAIN_INKS} paint={paint} sign={{ typed: true }} editor onCaret={(line, col) => setAt(`ln ${line}, col ${col}`)} />
        : <p className="outside c-com" role="status">{wait}</p>}
    </section>
  )
}
