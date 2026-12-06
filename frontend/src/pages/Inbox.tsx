import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import {
  deleteMailRule,
  getMail,
  getMailRules,
  getThread,
  getTriageState,
  openOriginal,
  setTriage,
  triageNow,
  type MailRule,
  type MailThread,
  type MailThreadFull,
  type TriageLabel,
  type TriageState,
} from '../api'
import { handOff } from '../handoff'
import { isComposing } from '../keys'
import { messageBody } from '../mail/render'
import { byText, emptyText, FILTERS, inFilter, triageText, type InboxFilter } from '../mail/triage'
import { post } from '../shell'
import { mailTime } from '../time'
import { emit, onUi } from '../ui'
import { useNow } from '../useNow'
import { RULE, VRULE } from './rules'
import { SectionHead } from './SectionHead'
import './inbox.css'

type Filter = InboxFilter | 'rules'
const LINK = /^(?:https?:|mailto:)/i
// Keys 1, 2 and 3 correct the open thread's label (O2); each correction saves a rule for its sender.
const CORRECTIONS: [TriageLabel, string][] = [
  ['reply', '1'],
  ['fyi', '2'],
  ['ignore', '3'],
]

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
 * links opened in the default browser by the shell. C6: Original (or O) shows the thread in Gmail, in Chrome.
 * C1, O2: filters by triage label (Needs reply also holds new mail waiting for triage); 1, 2 and 3 correct the
 * open thread's label and save a rule for its sender; Rules lists them; Triage now runs the model at once.
 */
export default function Inbox({ active, lastSync }: Props) {
  const [threads, setThreads] = useState<MailThread[] | null>(null)
  const [listError, setListError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('reply')
  const [triage, setTriageInfo] = useState<TriageState | null>(null)
  const [rules, setRules] = useState<MailRule[] | null>(null)
  const [triaging, setTriaging] = useState(false)
  // Moves after a correction, a rule's ✕ or Triage now, so the list, the state and the rules reload.
  const [version, setVersion] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [reader, setReader] = useState<Reader | null>(null)
  // The thread whose remote images are on (Load images); another thread starts with them off.
  const [imagesFor, setImagesFor] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const now = useNow()

  // The list and triage's state: on load, after each sync and after a correction.
  useEffect(() => {
    let live = true
    Promise.all([getMail(), getTriageState().catch(() => null)])
      .then(([rows, st]) => {
        if (!live) return
        setThreads(rows)
        setTriageInfo(st)
        setListError(null)
      })
      .catch((e: unknown) => live && setListError(errorText(e)))
    return () => {
      live = false
    }
  }, [lastSync, version])

  // The rules, while they are shown.
  useEffect(() => {
    if (filter !== 'rules') return
    let live = true
    getMailRules()
      .then((r) => live && setRules(r))
      .catch((e: unknown) => live && setListError(errorText(e)))
    return () => {
      live = false
    }
  }, [filter, version])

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
    () => (filter === 'rules' ? [] : (threads ?? []).filter((t) => inFilter(t, filter))),
    [threads, filter],
  )
  const unread = useMemo(() => (threads ?? []).filter((t) => t.unread).length, [threads])
  // The selected row, or the newest when none is (or it left the list).
  const current = rows.some((t) => t.thread_id === selected) ? selected : (rows[0]?.thread_id ?? null)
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
    handOff(() => openOriginal(current), 'Gmail is open on this thread').catch((e: unknown) =>
      emit({ type: 'status', text: e instanceof Error ? e.message : String(e) }),
    )
  }, [current])

  // O2: my label for the open thread, and a rule for its sender.
  const correct = useCallback(
    (label: TriageLabel) => {
      if (current === null) return
      setTriage(current, label)
        .then((out) => {
          const what = triageText(label)
          emit({ type: 'status', text: out.rule ? `${what} from now on for ${out.rule.sender}` : `Marked ${what}` })
          setVersion((v) => v + 1)
        })
        .catch((e: unknown) => emit({ type: 'status', text: errorText(e) }))
    },
    [current],
  )

  const removeRule = useCallback((id: number) => {
    deleteMailRule(id)
      .then(() => setVersion((v) => v + 1))
      .catch((e: unknown) => emit({ type: 'status', text: errorText(e) }))
  }, [])

  const runTriage = useCallback(() => {
    setTriaging(true)
    triageNow()
      .then((st) => {
        setTriageInfo(st)
        setVersion((v) => v + 1)
      })
      .catch((e: unknown) => emit({ type: 'status', text: errorText(e) }))
      .finally(() => setTriaging(false))
  }, [])

  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (isComposing(e) || e.metaKey || e.ctrlKey || e.altKey) return
      const fix = CORRECTIONS.find(([, key]) => key === e.key)
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        move(e.key === 'ArrowDown' ? 1 : -1)
      } else if (e.key === 'o' || e.key === 'O') {
        e.preventDefault()
        original()
      } else if (fix) {
        e.preventDefault()
        correct(fix[0])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, move, original, correct])

  // Links in a mail open in the default browser (http, https, mailto); the webview never follows them.
  const onReaderClick = useCallback((e: MouseEvent<HTMLDivElement>) => {
    const a = (e.target as Element).closest('a')
    if (!a) return
    e.preventDefault()
    const href = a.getAttribute('href') ?? ''
    if (LINK.test(href)) post({ type: 'open_url', url: href })
  }, [])

  const shown = reader !== null && reader.id === current ? reader : null
  const thread = shown && 'thread' in shown ? shown.thread : null
  const images = current !== null && imagesFor === current
  // Sanitized once per thread and images setting, not on every render (the clock ticks each minute).
  const bodies = useMemo(
    () => (thread ? thread.messages.map((m) => ({ m, body: messageBody(m, images) })) : []),
    [thread, images],
  )
  const remote = bodies.some((b) => b.body.remoteImages)
  const last = thread ? thread.messages[thread.messages.length - 1] : undefined

  return (
    <>
      <div className="pane" style={{ flex: '0 0 360px' }}>
        <SectionHead ix="01" title="Inbox" meta={threads ? `${unread} unread` : undefined} />
        <div className="sb" style={{ display: 'flex', gap: 6 }}>
          {FILTERS.map(([id, label]) => (
            <button key={id} className={filter === id ? 'chip on' : 'chip'} onClick={() => setFilter(id)}>
              {label}
            </button>
          ))}
          <button className={filter === 'rules' ? 'chip on' : 'chip'} onClick={() => setFilter('rules')}>
            Rules{triage ? ` ${triage.rules}` : ''}
          </button>
        </div>
        <div className="sb mail-list" ref={listRef} role="listbox" aria-label="Inbox">
          {filter === 'rules'
            ? (rules ?? []).map((r) => (
                <div key={r.id} className="tr rule-row">
                  <span className="v">▪</span>
                  <span className="mail-row">
                    <span className="mail-subj">{r.sender}</span>
                    <span className="k">→ {triageText(r.label)}</span>
                  </span>
                  <button className="chip" onClick={() => removeRule(r.id)} title="Delete this rule">
                    ✕
                  </button>
                </div>
              ))
            : null}
          {filter === 'rules' && rules && rules.length === 0 ? (
            <div className="note" style={{ padding: '6px 4px' }}>
              No rules yet: correcting a thread's label (1, 2, 3) makes one for its sender
            </div>
          ) : null}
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
                  {t.triage ? (
                    <span className={t.triage === 'reply' ? 'tri tri-reply' : 'tri'}> · {triageText(t.triage)}</span>
                  ) : null}
                </span>
              </span>
              <span className="k">{mailTime(t.date_ms, now)}</span>
            </button>
          ))}
          {threads && filter !== 'rules' && rows.length === 0 ? (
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
        <div className="note triage-note">
          <span>
            Triage: rules first, then one batched model call
            {triaging || triage?.running
              ? ' · triaging'
              : triage?.error
                ? ` · ${triage.error}`
                : triage?.last_ms
                  ? ` · last ${mailTime(triage.last_ms, now)}, ${triage.labeled} labeled`
                  : ''}
            {triage && triage.waiting > 0 ? ` · ${triage.waiting} waiting` : ''}
          </span>
          <button
            className="chip"
            onClick={runTriage}
            disabled={triaging || !triage || triage.waiting === 0}
            title={triage && triage.waiting === 0 ? 'Nothing waits for triage' : undefined}
          >
            Triage now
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
          <button className="chip on" aria-pressed="true">
            HUD
          </button>
          <button className="chip" onClick={original} disabled={current === null} title="O">
            Original
          </button>
          {last ? (
            <span className="k" style={{ marginLeft: 'auto' }}>
              {last.from_name || last.from_addr} · {mailTime(last.date_ms, now)}
            </span>
          ) : null}
        </div>
        {currentRow ? (
          <div className="sb" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            {CORRECTIONS.map(([label, key]) => (
              <button
                key={label}
                className={currentRow.triage === label ? 'chip on' : 'chip'}
                aria-pressed={currentRow.triage === label}
                onClick={() => correct(label)}
                title={key}
              >
                {triageText(label)} {key}
              </button>
            ))}
            <span className="k" style={{ marginLeft: 'auto' }}>
              {currentRow.triage === 'new' ? 'waiting for triage' : byText(currentRow.triage_by)}
            </span>
          </div>
        ) : null}
        <div className="reader" onClick={onReaderClick}>
          {thread ? (
            <>
              <div className="big" style={{ fontSize: 34, marginBottom: 10 }}>
                {thread.subject || '(no subject)'}
              </div>
              {bodies.map(({ m, body }, i) => (
                <Fragment key={m.id}>
                  {i > 0 ? <div className="asc hr msg-rule">{RULE}</div> : null}
                  <div className="k msg-head">
                    {m.from_name ? `${m.from_name} <${m.from_addr}>` : m.from_addr} · {mailTime(m.date_ms, now)}
                  </div>
                  {/* Sanitized by mail/render.ts (DOMPurify allowlist); the page's CSP backs it up. */}
                  <div className="mail-body" dangerouslySetInnerHTML={{ __html: body.html }} />
                  {m.attachments.map((a) => (
                    <div key={`${a.filename}-${a.size}`} className="k">
                      Attachment · {a.filename} · {size(a.size)}
                    </div>
                  ))}
                </Fragment>
              ))}
              <div className="k" style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '10px 0 16px' }}>
                <span>
                  Images {images ? 'on' : 'off'} · sanitized · thread of {thread.messages.length}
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
