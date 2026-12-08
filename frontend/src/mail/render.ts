// C5: turn a mail body into HTML that is safe to put in the page (docs/plan-email-calendar.md). HTML parts go
// through DOMPurify with an allowlist: no scripts, handlers, forms, frames, SVG, styles, classes or ids, so the
// HUD theme applies and nothing in a mail can run or post anywhere. Links keep only http, https and mailto;
// remote images (often tracking pixels) stay out until Load images, and then only over https. The page's CSP
// (app.py) backs this up. Quoted text folds into a <details>.

import DOMPurify from 'dompurify'

const TAGS = [
  'a', 'abbr', 'b', 'blockquote', 'br', 'caption', 'cite', 'code', 'dd', 'del', 'details', 'div', 'dl', 'dt',
  'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'img', 'ins', 'kbd', 'li', 'mark', 'ol', 'p', 'pre', 'q',
  's', 'small', 'span', 'strong', 'sub', 'summary', 'sup', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr',
  'u', 'ul',
]
const ATTRS = ['href', 'src', 'alt', 'title', 'colspan', 'rowspan']
/** Links: absolute http, https and mailto only (no relative, javascript:, file: or data: links). */
const LINK = /^(?:https?:|mailto:)/i
const INLINE_IMAGE = /^data:image\//i
const REMOTE_IMAGE = /^https:/i

const purify = DOMPurify(window)
let loadImages = false
purify.addHook('afterSanitizeAttributes', (node) => {
  if (node.nodeName !== 'IMG') return
  const src = node.getAttribute('src') ?? ''
  const keep = INLINE_IMAGE.test(src) || (loadImages && REMOTE_IMAGE.test(src))
  if (!keep) node.remove()
})

function clean(html: string, images: boolean): DocumentFragment {
  loadImages = images
  try {
    const frag = purify.sanitize(html, {
      ALLOWED_TAGS: TAGS,
      ALLOWED_ATTR: ATTRS,
      ALLOWED_URI_REGEXP: LINK,
      RETURN_DOM_FRAGMENT: true,
    })
    return frag ?? document.createDocumentFragment()
  } finally {
    loadImages = false
  }
}

function quoteBox(doc: Document): HTMLDetailsElement {
  const box = doc.createElement('details')
  box.className = 'quote'
  const summary = doc.createElement('summary')
  summary.textContent = 'Quoted text'
  box.append(summary)
  return box
}

/** The mail's HTML part, sanitized; outermost blockquotes fold into "Quoted text". */
export function sanitize(html: string, { images }: { images: boolean }): string {
  const frag = clean(html, images)
  for (const q of Array.from(frag.querySelectorAll('blockquote'))) {
    if (q.parentElement?.closest('blockquote')) continue
    const box = quoteBox(q.ownerDocument)
    q.replaceWith(box)
    box.append(q)
  }
  const out = document.createElement('div')
  out.append(frag)
  return out.innerHTML
}

/** Whether the HTML has images that Load images would show. */
export function hasRemoteImages(html: string): boolean {
  return clean(html, true).querySelectorAll('img').length > clean(html, false).querySelectorAll('img').length
}

function escape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

const URL_IN_TEXT = /https?:\/\/[^\s<>"']+/g
const TRAILING = /[.,;:!?)\]}'"]+$/

/** One line of plain text, escaped, with its http(s) URLs as links (trailing punctuation stays text). */
function lineToHtml(line: string): string {
  let out = ''
  let at = 0
  for (const m of line.matchAll(URL_IN_TEXT)) {
    const url = m[0].replace(TRAILING, '')
    out += escape(line.slice(at, m.index)) + `<a href="${escape(url)}">${escape(url)}</a>`
    at = m.index + url.length
  }
  return out + escape(line.slice(at))
}

const blank = (l: string) => l.trim() === ''
const quoted = (l: string) => l.startsWith('>')
const ATTRIBUTION = /wrote:\s*$/
const ORIGINAL = /^-{2,}\s*Original Message\s*-{2,}\s*$/i

/** Where the trailing quote starts: the last run of '>' lines, with its "On ... wrote:" line; -1 when none. */
function quoteStart(lines: string[]): number {
  const original = lines.findIndex((l) => ORIGINAL.test(l.trim()))
  if (original >= 0) return original
  let i = lines.length
  while (i > 0 && (blank(lines[i - 1]) || quoted(lines[i - 1]))) i--
  if (!lines.slice(i).some(quoted)) return -1
  let j = i
  while (j > 0 && blank(lines[j - 1])) j--
  if (j > 0 && ATTRIBUTION.test(lines[j - 1])) {
    j--
    // "On Tue, 1 Dec 2026 at 10:00, Ada <ada@example.com>" wrapped onto two lines before "wrote:"
    if (j > 0 && !lines[j].startsWith('On ') && lines[j - 1].startsWith('On ')) j--
    return j
  }
  return i
}

/** A text/plain body as HTML: escaped, links clickable, line breaks kept, the trailing quote folded. */
export function plainToHtml(text: string): string {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const q = quoteStart(lines)
  const body = q < 0 ? lines : lines.slice(0, q)
  while (body.length > 0 && blank(body[body.length - 1])) body.pop()
  let out = body.map(lineToHtml).join('<br>')
  if (q >= 0) {
    out += `<details class="quote"><summary>Quoted text</summary>${lines.slice(q).map(lineToHtml).join('<br>')}</details>`
  }
  return out
}

/**
 * One message's body for the reader: the text/plain part when it has one, else the HTML part sanitized
 * (docs/plan-email-calendar.md). remoteImages says whether Load images would show more.
 */
export function messageBody(
  m: { text: string | null; html: string | null },
  images: boolean,
): { html: string; remoteImages: boolean } {
  if (m.text && m.text.trim() !== '') return { html: plainToHtml(m.text), remoteImages: false }
  if (m.html) return { html: sanitize(m.html, { images }), remoteImages: hasRemoteImages(m.html) }
  return { html: '', remoteImages: false }
}

/**
 * V7-I3: the email as it was sent, as a whole document for a sandboxed iframe (no allow-scripts). The HTML part
 * keeps its own styles and layout but still goes through DOMPurify: no scripts, handlers, forms, frames, SVG or
 * javascript: links. Its own CSP blocks every remote load but images, and those only after Load images.
 */
export function originalDoc(m: { text: string | null; html: string | null }, images: boolean): string {
  const source = m.html ?? `<pre style="white-space:pre-wrap;font:13px/1.5 monospace">${escape(m.text ?? '')}</pre>`
  loadImages = images
  let body: string
  try {
    body = purify.sanitize(source, {
      FORBID_TAGS: ['form', 'input', 'button', 'textarea', 'select', 'iframe', 'frame', 'object', 'embed', 'base',
        'meta', 'link', 'svg', 'math', 'audio', 'video', 'source'],
      FORBID_ATTR: ['action', 'formaction', 'srcset', 'background', 'ping'],
      ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|cid:|#)/i,
      FORCE_BODY: true,
    }) as string
  } finally {
    loadImages = false
  }
  const img = images ? "img-src data: https:" : 'img-src data:'
  const csp = `default-src 'none'; style-src 'unsafe-inline'; font-src data:; ${img}`
  return (
    '<!doctype html><html><head><meta charset="utf-8">' +
    `<meta http-equiv="Content-Security-Policy" content="${csp}">` +
    '<style>html,body{margin:0;background:#fff;color:#111}body{padding:12px;font:14px/1.45 -apple-system,' +
    'Helvetica,Arial,sans-serif;overflow-wrap:anywhere}img{max-width:100%;height:auto}</style>' +
    `</head><body>${body}</body></html>`
  )
}
