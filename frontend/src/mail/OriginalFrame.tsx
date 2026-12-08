import { useCallback, useRef, useState } from 'react'

/**
 * V7-I3: one message as it was sent, in a sandboxed iframe: no allow-scripts, so nothing in it runs; same origin
 * only so the page can size it and catch link clicks, which go to `onLink` instead of navigating the frame.
 */
export function OriginalFrame({ doc, onLink }: { doc: string; onLink: (href: string) => void }) {
  const ref = useRef<HTMLIFrameElement>(null)
  const [height, setHeight] = useState(160)
  const onLoad = useCallback(() => {
    const d = ref.current?.contentDocument
    if (!d) return
    setHeight(Math.max(60, d.documentElement.scrollHeight))
    d.addEventListener('click', (e) => {
      const a = (e.target as Element | null)?.closest?.('a')
      if (!a) return
      e.preventDefault()
      onLink(a.getAttribute('href') ?? '')
    })
  }, [onLink])
  return (
    <iframe
      ref={ref}
      className="mail-original"
      title="Original email"
      sandbox="allow-same-origin"
      srcDoc={doc}
      onLoad={onLoad}
      style={{ height }}
    />
  )
}
