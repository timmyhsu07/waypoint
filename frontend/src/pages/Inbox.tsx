import { useRememberSelection } from '../styles/selections'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import {
  getMail,
  getThread,
  openOriginal,
  setPriority,
  type MailThread,
  type MailThreadFull,
} from '../api'
import { handOff } from '../handoff'
import { isComposing } from '../keys'
import { OriginalFrame } from '../mail/OriginalFrame'
import { hasRemoteImages, messageBody, originalDoc } from '../mail/render'
import { emptyText, inTab, TABS, tabCount, type InboxTab } from '../mail/triage'
import { post } from '../shell'
import { mailTime } from '../time'
import { emit, onUi } from '../ui'
import { useNow } from '../useNow'
import { RULE, VRULE } from './rules'
import { SectionHead } from './SectionHead'
import './inbox.css'

type Filter = InboxTab
const LINK = /^(?:https?:|mailto:)/i

type Props = {
  /** The Inbox is the page shown and the palette is closed, so its keys are live. */
  active: boolean
  /** Changes after each sync, so the list and the open thread reload. */
  lastSync: number | null
}

/** The reader's last answer, for one thread. */
type Reader = { id: string; thread: MailThreadFull } | { id: string; error: string }

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function size(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/**
 * C5: the Inbox. The list (newest first; All or Unread; ↑↓ moves) and the HUD reader: the thread oldest to
 * newest, each body from its text part or its sanitized HTML (mail/render.ts), images off until Load images,
 * links opened in the default browser by the shell. C6, DEC6: Open in Gmail (or O) shows the thread in Chrome's "classwork" tab group.
 * DEC5: tabs ALL and NEEDS REPLY / PRIORITY; the Priority button (or P) flags the open thread.
 */
export default function Inbox({ active, lastSync }: Props) {
  const [threads, setThreads] = useState<MailThread[] | null>(null)
  const [listError, setListError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [selected, setSelected] = useState<string | null>(null)
  const [reader, setReader] = useState<Reader | null>(null)
  // The thread whose remote images are on (Load images); another thread starts with them off.
  const [imagesFor, setImagesFor] = useState<string | null>(null)
  // V7-I3: the thread shown as it was sent (ORIGINAL); another thread opens in the HUD view.
  const [originalFor, setOriginalFor] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const now = useNow()

  // Opening Page tools may follow a priority change in another design.
  useEffect(() => {
    if (!active) return
    let live = true
    getMail()
      .then((rows) => {
        if (!live) return
        setThreads(rows)
        setListError(null)
      })
      .catch((e: unknown) => live && setListError(errorText(e)))
    return () => {
      live = false
    }
  }, [active, lastSync])

  // The palette's Read: show that thread, under All so it is in the list.
  useEffect(
    () =>
      onUi((ev) => {
        if (ev.type === 'page' && ev.page === 'inbox' && ev.thread) {
          setFilter('all')
          setSelected(ev.thread)
        }
      }),
    [],
  )

  const rows = useMemo(
    () => (threads ?? []).filter((t) => inTab(t, filter)),
    [threads, filter],
  )
  const counts = useMemo(
    () => ({ all: tabCount(threads ?? [], 'all'), priority: tabCount(threads ?? [], 'priority') }),
    [threads],
  )
  const unread = useMemo(() => (threads ?? []).filter((t) => t.unread).length, [threads])
  // The selected row, or the newest when none is (or it left the list).
  const current = rows.some((t) => t.thread_id === selected) ? selected : (rows[0]?.thread_id ?? null)
  useRememberSelection(active, 'inbox', current)
  const currentRow = rows.find((t) => t.thread_id === current) ?? null

  // The reader follows the selection and reloads after a sync; a late reply for another row is dropped.
  useEffect(() => {
    if (current === null) return
    let live = true
    getThread(current)
      .then((thread) => live && setReader({ id: current, thread }))
      .catch((e: unknown) => live && setReader({ id: current, error: e instanceof Error ? e.message : String(e) }))
    return () => {
      live = false
    }
  }, [current, lastSync])

  const move = useCallback(
    (by: number) => {
      if (rows.length === 0) return
      const at = rows.findIndex((t) => t.thread_id === current)
      const next = rows[Math.max(0, Math.min(rows.length - 1, (at < 0 ? 0 : at) + by))]
      setSelected(next.thread_id)
      listRef.current?.querySelector(`[data-id="${next.thread_id}"]`)?.scrollIntoView({ block: 'nearest' })
    },
    [rows, current],
  )

  const original = useCallback(() => {
    if (current === null) return
    handOff(() => openOriginal(current), 'Opened in Gmail').catch((e: unknown) =>
      emit({ type: 'status', text: e instanceof Error ? e.message : String(e) }),
    )
  }, [current])

  // DEC5: flag or unflag the open thread; the row changes at once and goes back if the call fails.
  const flag = useCallback(() => {
    if (current === null) return
    const id = current
    const on = !(threads ?? []).find((t) => t.thread_id === id)?.priority
    const mark = (v: boolean) =>
      setThreads((rs) => (rs ? rs.map((t) => (t.thread_id === id ? { ...t, priority: v } : t)) : rs))
    mark(on)
    setPriority(id, on).catch((e: unknown) => {
      mark(!on)
      emit({ type: 'status', text: errorText(e) })
    })
  }, [current, threads])

  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (isComposing(e) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        move(e.key === 'ArrowDown' ? 1 : -1)
      } else if (e.key === 'o' || e.key === 'O') {
        e.preventDefault()
        original()
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault()
        flag()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, move, original, flag])

  // Links in a mail open in the default browser (http, https, mailto); the webview never follows them.
  const openLink = useCallback((href: string) => {
    if (LINK.test(href)) post({ type: 'open_url', url: href })
  }, [])
  const onReaderClick = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      const a = (e.target as Element).closest('a')
      if (!a) return
      e.preventDefault()
      openLink(a.getAttribute('href') ?? '')
    },
    [openLink],
  )

  const shown = reader !== null && reader.id === current ? reader : null
  const thread = shown && 'thread' in shown ? shown.thread : null
  const images = current !== null && imagesFor === current
  const asSent = current !== null && originalFor === current
  // Sanitized once per thread, view and images setting, not on every render (the clock ticks each minute).
  const bodies = useMemo(
    () =>
      thread
        ? thread.messages.map((m) => ({
            m,
            body: messageBody(m, images),
            doc: asSent ? originalDoc(m, images) : null,
          }))
        : [],
    [thread, images, asSent],
  )
  const remote = asSent
    ? bodies.some((b) => b.m.html !== null && hasRemoteImages(b.m.html))
    : bodies.some((b) => b.body.remoteImages)
  const last = thread ? thread.messages[thread.messages.length - 1] : undefined

  return (
    <>
      <div className="pane" style={{ flex: '0 0 360px' }}>
        <SectionHead ix="01" title="Inbox" meta={threads ? `${unread} unread` : undefined} />
        <div className="sb" style={{ display: 'flex', gap: 6 }}>
          {TABS.map(([id, label]) => (
            <button key={id} className={filter === id ? 'chip on' : 'chip'} onClick={() => setFilter(id)}>
              {label} {counts[id]}
            </button>
          ))}
        </div>
        <div className="sb mail-list" ref={listRef} role="listbox" aria-label="Inbox">
          {rows.map((t) => (
            <button
              key={t.thread_id}
              data-id={t.thread_id}
              role="option"
              aria-selected={t.thread_id === current}
              className={t.thread_id === current ? 'tr on' : 'tr'}
              onClick={() => setSelected(t.thread_id)}
            >
              <span className="v">{t.unread ? '●' : ' '}</span>
              <span className="mail-row">
                <span className="mail-subj">{t.subject || '(no subject)'}</span>
                <span className="k">
                  {t.from_name || t.from_addr}
                  {t.count > 1 ? ` · ${t.count}` : ''}
                </span>
              </span>
              <span className="k">
                {t.priority ? <span className="flag">■ </span> : null}
                {mailTime(t.date_ms, now)}
              </span>
            </button>
          ))}
          {threads && rows.length === 0 ? (
            <div className="note" style={{ padding: '6px 4px' }}>
              {emptyText(filter)}
            </div>
          ) : null}
          {listError ? (
            <div className="note" style={{ padding: '6px 4px' }}>
              {listError}
            </div>
          ) : null}
        </div>
        <div className="inbox-foot">
          <button className="chip" onClick={() => emit({ type: 'sync' })}>
            Sync now
          </button>
        </div>
      </div>
      <div className="asc vr" aria-hidden="true">
        {VRULE}
        <span className="end">╩</span>
      </div>
      <div className="pane" style={{ flex: 1 }}>
        <SectionHead ix="02" title="Read" meta="in Waypoint" />
        <div className="sb" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button className={asSent ? 'chip' : 'chip on'} aria-pressed={!asSent} onClick={() => setOriginalFor(null)}>
            HUD
          </button>
          <button
            className={asSent ? 'chip on' : 'chip'}
            aria-pressed={asSent}
            onClick={() => setOriginalFor(asSent ? null : current)}
            disabled={current === null}
          >
            ORIGINAL
          </button>
          <button className="chip" onClick={original} disabled={current === null} title="O">
            OPEN IN GMAIL
          </button>
          <button
            className={currentRow?.priority ? 'chip on' : 'chip'}
            aria-pressed={currentRow?.priority === true}
            onClick={flag}
            disabled={current === null}
            title="P"
          >
            PRIORITY
          </button>
          {last ? (
            <span className="k" style={{ marginLeft: 'auto' }}>
              {last.from_name || last.from_addr} · {mailTime(last.date_ms, now)}
            </span>
          ) : null}
        </div>
        <div className="reader" onClick={onReaderClick}>
          {thread ? (
            <>
              <div className="big" style={{ fontSize: 34, marginBottom: 10 }}>
                {thread.subject || '(no subject)'}
              </div>
              {bodies.map(({ m, body, doc }, i) => (
                <Fragment key={m.id}>
                  {i > 0 ? <div className="asc hr msg-rule">{RULE}</div> : null}
                  <div className="k msg-head">
                    {m.from_name ? `${m.from_name} <${m.from_addr}>` : m.from_addr} · {mailTime(m.date_ms, now)}
                  </div>
                  {/* Sanitized by mail/render.ts (DOMPurify allowlist); the page's CSP backs it up. */}
                  {doc !== null ? (
                    <OriginalFrame doc={doc} onLink={openLink} />
                  ) : (
                    <div className="mail-body" dangerouslySetInnerHTML={{ __html: body.html }} />
                  )}
                  {m.attachments.map((a) => (
                    <div key={`${a.filename}-${a.size}`} className="k">
                      Attachment · {a.filename} · {size(a.size)}
                    </div>
                  ))}
                </Fragment>
              ))}
              <div className="k" style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '10px 0 16px' }}>
                <span>
                  {asSent ? 'As sent' : 'HUD'} · images {images ? 'on' : 'off'} · sanitized · thread of{' '}
                  {thread.messages.length}
                </span>
                {remote && !images ? (
                  <button className="chip" onClick={() => setImagesFor(current)}>
                    Load images
                  </button>
                ) : null}
              </div>
            </>
          ) : shown && 'error' in shown ? (
            <div className="v">{shown.error}</div>
          ) : current !== null ? (
            <div className="k">Loading</div>
          ) : null}
        </div>
      </div>
    </>
  )
}
