import { useMemo } from 'react'
import { blocks, spans } from '../notes/markdown'
import { openUrl } from '../shell'

type WikiProps = { onWiki?: (name: string) => void }

/** A line's inline markdown as elements: never HTML, and a link opens only http or https in the browser. */
function Inline({ text, onWiki }: { text: string } & WikiProps) {
  return (
    <>
      {spans(text).map((s, i) => {
        if (s.type === 'text') return <span key={i}>{s.text}</span>
        if (s.type === 'bold') return <b key={i}>{s.text}</b>
        if (s.type === 'italic') return <i key={i}>{s.text}</i>
        if (s.type === 'code') return <code key={i}>{s.text}</code>
        if (s.type === 'link') {
          return (
            <a
              key={i}
              href={s.href}
              onClick={(e) => {
                e.preventDefault()
                openUrl(s.href)
              }}
            >
              {s.text}
            </a>
          )
        }
        return onWiki ? (
          <button key={i} className="nt-wiki" onClick={() => onWiki(s.name)}>
            {s.name}
          </button>
        ) : (
          <span key={i} className="nt-wiki">
            {s.name}
          </span>
        )
      })}
    </>
  )
}

/** I1: a page's markdown, drawn by code from its blocks. */
export default function NotePreview({ text, onWiki }: { text: string } & WikiProps) {
  const bs = useMemo(() => blocks(text), [text])
  if (bs.length === 0) return <div className="k">Nothing on this page yet</div>
  return (
    <div className="nt-prev">
      {bs.map((b, i) => {
        if (b.type === 'h') {
          return (
            <div key={i} className={`nt-h${b.level}`} data-t={b.text}>
              <Inline text={b.text} onWiki={onWiki} />
            </div>
          )
        }
        if (b.type === 'todo') {
          return (
            <div key={i} className={b.done ? 'nt-li nt-done' : 'nt-li'}>
              <span className="v">{b.done ? '[X]' : '[ ]'}</span>
              <span>
                <Inline text={b.text} onWiki={onWiki} />
              </span>
            </div>
          )
        }
        if (b.type === 'bullet' || b.type === 'numbered') {
          return (
            <div key={i} className="nt-li">
              <span className="nt-mark">{b.type === 'bullet' ? '·' : `${b.n}.`}</span>
              <span>
                <Inline text={b.text} onWiki={onWiki} />
              </span>
            </div>
          )
        }
        if (b.type === 'code') {
          return (
            <pre key={i} className="nt-code">
              {b.text}
            </pre>
          )
        }
        if (b.type === 'quote') {
          return (
            <div key={i} className="nt-quote">
              <Inline text={b.text} onWiki={onWiki} />
            </div>
          )
        }
        if (b.type === 'rule') {
          return (
            <div key={i} className="nt-rule" aria-hidden="true">
              {'─'.repeat(240)}
            </div>
          )
        }
        return (
          <p key={i} className="nt-p">
            <Inline text={b.text} onWiki={onWiki} />
          </p>
        )
      })}
    </div>
  )
}
