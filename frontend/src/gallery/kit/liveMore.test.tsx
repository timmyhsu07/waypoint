// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MailMessage } from '../../api'
import type { ThreadView } from '../../live/hubMore'
import { MailThread } from './MailThread'
import { threadCounts } from './liveMore'
import { share, weakestFirst } from './rules'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root | null = null
afterEach(() => {
  act(() => root?.unmount())
  root = null
})
const msg = (x: Partial<MailMessage>): MailMessage => ({
  id: 'm1', from_name: 'Dana', from_addr: 'dana@example.org', to: [], date_ms: 0, unread: false, text: 'Hello there', html: null, attachments: [], ...x,
})
function show(messages: MailMessage[], original = false, state: ThreadView['state'] = 'ready') {
  const onLink = vi.fn()
  const onRetry = vi.fn()
  const host = document.createElement('div')
  root = createRoot(host)
  const draw = (o: boolean) => act(() => root!.render(<MailThread id="t" thread={{ state, messages }} original={o} onLink={onLink} onRetry={onRetry} />))
  draw(original)
  const button = (name: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === name)
  const click = (el: Element | null | undefined) => act(() => void el!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })))
  return { host, draw, button, click, onLink, onRetry }
}
const HTML = '<p>Hi <a href="https://example.org/a">link</a><img src="https://example.org/p.png"><script>window.x = 1</script></p>'

describe('MailThread', () => {
  it('shows every message with its attachments', () => {
    const { host } = show([msg({}), msg({ id: 'm2', text: 'Second', attachments: [{ filename: 'plan.pdf', mime: 'application/pdf', size: 2048 }] })])
    for (const t of ['Hello there', 'Second', 'Attachment: plan.pdf, 2 KB']) expect(host.textContent).toContain(t)
  })
  it('loads images only after Load images, and never runs a script', () => {
    const { host, button, click } = show([msg({ text: null, html: HTML })])
    expect(host.querySelector('img, script')).toBeNull()
    click(button('Load images'))
    expect(host.querySelector('img')).not.toBeNull()
    expect(button('Load images')).toBeUndefined()
  })
  it('sends a link to the browser instead of following it', () => {
    const { host, click, onLink } = show([msg({ text: null, html: HTML })])
    click(host.querySelector('a'))
    expect(onLink).toHaveBeenCalledWith('https://example.org/a')
  })
  it('shows the original in a sandbox without scripts, and asks for images again there', () => {
    const { host, draw, button, click } = show([msg({ text: null, html: HTML })])
    click(button('Load images'))
    draw(true)
    const frame = host.querySelector('iframe')!
    expect(frame.getAttribute('sandbox')).toBe('allow-same-origin')
    expect(frame.getAttribute('srcdoc')).not.toContain('p.png')
    expect(button('Load images')).toBeDefined()
  })
  it('offers Retry when the thread did not load', () => {
    const { button, click, onRetry } = show([], false, 'failed')
    click(button('Retry'))
    expect(onRetry).toHaveBeenCalled()
  })
  it('counts messages and attachments only once read', () => {
    expect(threadCounts(null)).toBeNull()
    expect(threadCounts({ state: 'loading', messages: [] })).toBeNull()
    expect(threadCounts({ state: 'ready', messages: [msg({})] })).toBe('1 message, no attachments')
  })
})

describe('patterns', () => {
  it('keeps the order of live rows and sorts sample ones by share', () => {
    const a = { name: 'a', solved: 3, total: 4 }
    const b = { name: 'b', solved: 0, total: 0 }
    expect(weakestFirst([a, b]).map((x) => x.name)).toEqual(['b', 'a'])
    expect(weakestFirst([{ ...a, weak: true }, { ...b, weak: false }]).map((x) => x.name)).toEqual(['a', 'b'])
    expect(share(b)).toBe(0)
  })
})
