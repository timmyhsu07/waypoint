// Build 0.12: the whole email in the four designs, live only. Cleaned text by default (mail/render.ts, the same
// sanitizer as Mono's Inbox); Original shows it as sent in the sandboxed frame. Remote images load only after Load
// images, for that thread and view only. It takes its font and colors from the design around it.

import { useMemo, useState, type MouseEvent } from 'react'
import { OriginalFrame } from '../../mail/OriginalFrame'
import { hasRemoteImages, messageBody, originalDoc } from '../../mail/render'
import type { ThreadView } from '../../live/hubMore'
import './mailThread.css'

const LINK = /^(?:https?:|mailto:)/i
const size = (bytes: number) => (bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`)
const sentText = (ms: number) => new Date(ms).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

export function MailThread({ id, thread, original, onLink, onRetry, buttonClass }: {
  id: string
  thread: ThreadView
  original: boolean
  /** Opens a link in the browser; the page never follows it. */
  onLink: (href: string) => void
  onRetry: () => void
  buttonClass?: string
}) {
  const [imagesFor, setImagesFor] = useState<string | null>(null)
  const view = `${id}:${original}`
  const images = imagesFor === view
  // Sanitized once per thread, view and images setting, not each time the clock ticks.
  const shown = useMemo(
    () => thread.messages.map((m) => ({ m, body: original ? null : messageBody(m, images), doc: original ? originalDoc(m, images) : null })),
    [thread.messages, original, images],
  )
  const remote = shown.some((x) => (original ? x.m.html !== null && hasRemoteImages(x.m.html) : x.body?.remoteImages))
  const open = (href: string) => {
    if (LINK.test(href)) onLink(href)
  }
  const onClick = (e: MouseEvent) => {
    const a = (e.target as Element).closest('a')
    if (!a) return
    e.preventDefault()
    open(a.getAttribute('href') ?? '')
  }

  if (thread.state === 'loading') return <p className="kit-mail-note" role="status">Loading the email</p>
  if (thread.state === 'failed') {
    return (
      <p className="kit-mail-note" role="status">
        Couldn’t load the whole email{' '}
        <button type="button" className={buttonClass} onClick={onRetry}>Retry</button>
      </p>
    )
  }
  return (
    <div className="kit-mail">
      {shown.map(({ m, body, doc }, i) => (
        <section key={m.id} className="kit-mail-msg" aria-label={`Message ${i + 1} of ${shown.length}`}>
          {shown.length > 1 && <p className="kit-mail-note">{m.from_name || m.from_addr}, {sentText(m.date_ms)}</p>}
          {doc !== null ? (
            <OriginalFrame doc={doc} onLink={open} />
          ) : (
            // Sanitized by mail/render.ts (DOMPurify allowlist); the page's CSP backs it up.
            <div className="kit-mail-body" onClick={onClick} dangerouslySetInnerHTML={{ __html: body?.html || '<p>This email has no text.</p>' }} />
          )}
          {m.attachments.map((a, n) => (
            <p key={`${n}${a.filename}`} className="kit-mail-note">Attachment: {a.filename}, {size(a.size)}</p>
          ))}
        </section>
      ))}
      {remote && !images && <button type="button" className={buttonClass} onClick={() => setImagesFor(view)}>Load images</button>}
    </div>
  )
}
