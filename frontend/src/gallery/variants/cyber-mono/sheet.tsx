// Cyber mono, Workspaces: the selected card opened out, with everything it holds and can do.

import { useRef, useState } from 'react'
import type { Ws } from '../../kit/hub'
import { useKeys } from '../../kit/keys'
import { STATUS_WORD } from '../../kit/rules'
import { liveMem, orWait, visit } from './helpers'
import { PageTools } from '../../../styles/pageTools'
import { loadOf } from '../../kit/hubLive'
import { useSheet } from '../../kit/liveMore'
import { aboutOpen, guessTitle } from '../../kit/memory'
import { AddTodo, AskBtn, Check, Confirm, Due, Field, Head, Lead, Meter, Seg, Waiting, type PageProps } from './parts'

const MODES = [
  { id: 'close', label: 'Close tab' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'live', label: 'Keep open' },
] as const

function Story({ d, hub }: PageProps) {
  const { v } = hub
  const [sheet, setSheet] = useState(hub.sheet)
  // Live: only whether a Sheet is linked; the link itself is never shown.
  const state = useSheet(d)
  const linked = d.live ? !!state?.linked : !!hub.sheet
  return (
    <section className="cm-sec">
      <Head n="06" title="Suggested">
        {loadOf(d, 'internships') === 'ready' ? `${v.suggestions.filter((s) => s.state === null).length} waiting` : undefined}
      </Head>
      <Waiting d={d} group="internships" what="suggestions" />
      <div className="cm-pair">
        <button type="button" className="cm-btn" onClick={d.checkStory}>
          Check zero2sudo
        </button>
        <span className="cm-soft">
          {loadOf(d, 'internships') === 'ready' && (v.storyCheck.last ? `${v.storyCheck.last}, ${v.storyCheck.found} in ${v.storyCheck.frames} frames` : 'Not checked yet')}
        </span>
      </div>
      <ul className="cm-list cm-ruled cm-story">
        {v.suggestions.map((s) => (
          <li key={s.company}>
            <span className="cm-strong cm-grow">{s.company}</span>
            {s.state ? (
              <span className="cm-soft">{s.state === 'added' ? 'In the Sheet' : 'Skipped'}</span>
            ) : (
              <span className="cm-row">
                <button type="button" className="cm-btn cm-btn-low" onClick={() => d.addSuggestion(s.index)}>
                  Add
                </button>
                <button type="button" className="cm-btn cm-btn-low" onClick={() => d.skipSuggestion(s.index)}>
                  Skip
                </button>
              </span>
            )}
            <span className="cm-soft cm-full">
              {[s.role, s.place, s.deadline && (s.deadline === 'Rolling' ? 'rolling' : `by ${s.deadline}`)].filter(Boolean).join(', ')}
            </span>
          </li>
        ))}
      </ul>
      {hub.canSheet ? (
        <Field label={`Google Sheet link${linked ? ', linked' : ''}`} value={sheet} onChange={setSheet} go="Save" disabled={sheet.trim() === hub.sheet} onSubmit={() => (hub.setSheet(sheet.trim()), d.live && setSheet(''))} />
      ) : (
        <PageTools className="cm-btn" />
      )}
    </section>
  )
}

export function Sheet({ d, hub, ws }: PageProps & { ws: Ws }) {
  const { v } = hub
  const [closing, setClosing] = useState<string | null>(null)
  const [naming, setNaming] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const add = useRef<HTMLInputElement>(null)
  useKeys(d, { a: () => add.current?.focus() })
  const mem = liveMem(ws.windows)
  const own = ws.index >= 0
  const pages = hub.pages.filter((n) => n.folder === ws.name)
  const chrome = d.state.data.wsTimes?.[ws.id]?.chrome ?? ws.windows.some((w) => w.app.includes('Chrome') && w.status !== 'closed')
  const allOpen = ws.windows.every((w) => w.status === 'open')
  return (
    <>
      <header className="cm-sheet-head">
        {naming === null ? (
          <div className="cm-sheet-name">
            <h1 className="cm-h1">{ws.name}</h1>
            {ws.sub && <p className="cm-soft">{ws.sub}</p>}
          </div>
        ) : (
          <Field
            label="New name"
            autoFocus
            value={naming}
            onChange={setNaming}
            go="Save"
            disabled={!naming.trim()}
            onCancel={() => setNaming(null)}
            onSubmit={() => {
              d.renameWorkspace(ws.id, naming)
              setNaming(null)
            }}
          />
        )}
        <div className="cm-row cm-sheet-acts">
          <button type="button" className="cm-btn cm-btn-solid" disabled={d.live ? !ws.windows.length && !ws.tabs.length : !ws.windows.length || allOpen} onClick={() => hub.openAll(ws)}>
            Open all
          </button>
          <button type="button" className="cm-btn" aria-expanded={closing !== null} onClick={() => setClosing(closing === null ? '' : null)}>
            Close…
          </button>
          <button type="button" className="cm-btn" onClick={() => (own ? d.saveTabs() : d.doAct('Saved', `0 tabs to ${ws.name}`))}>
            Save tabs
          </button>
          <button type="button" className="cm-btn" onClick={() => (own ? d.addLastWindow() : d.doAct('Added', `last window to ${ws.name}`))}>
            Add last window
          </button>
          {!ws.fixed && (
            <>
              <button type="button" className="cm-btn" onClick={() => setNaming(ws.name)}>
                Rename
              </button>
              <Confirm label="Delete…" sure="Delete it?" onYes={() => d.deleteWorkspace(ws.id)} />
            </>
          )}
        </div>
      </header>
      {closing !== null && (
        <Field
          label="Where you left off"
          autoFocus
          value={closing}
          onChange={setClosing}
          go="Close it"
          onCancel={() => setClosing(null)}
          onSubmit={() => {
            hub.closeAll(ws, closing)
            setClosing(null)
          }}
        />
      )}
      <div className="cm-sheet-cols">
        <div>
          <section className="cm-sec">
            <Head n="01" title="Windows" />
            <div className="cm-pair cm-sheet-mem">
              <Meter share={mem / v.memBudgetGb} label="Memory open" />
              <span title={guessTitle(aboutOpen(ws.windows))}>
                <span className="cm-px">{aboutOpen(ws.windows)}{mem.toFixed(1)}</span> of {v.memBudgetGb} GB
              </span>
            </div>
            {ws.windows.map((w) => (
              <button key={w.key} type="button" className="cm-line cm-win" data-mode={w.status} onClick={() => hub.openWindow(w)}>
                <i aria-hidden />
                <span className="cm-clip">{w.title}</span>
                <span className="cm-soft">{w.app}</span>
                <span className="cm-win-mode">{STATUS_WORD[w.status]}</span>
              </button>
            ))}
            {ws.windows.length === 0 && <p className="cm-soft">{orWait(d, 'workspaces', 'windows', 'No windows yet')}</p>}
          </section>
          <section className="cm-sec">
            <Head n="02" title="Left off">
              {hub.closed[ws.id] && (!d.live || ws.leftOff) ? `written ${hub.closed[ws.id]}` : d.live ? undefined : 'earlier'}
            </Head>
            <p className="cm-strong">{ws.leftOff || 'No note yet'}</p>
            <ul className="cm-list cm-pairs">
              {[
                ['Last opened', hub.opened[ws.id] ?? (d.live ? '' : 'not today')],
                ['Last closed', hub.closed[ws.id] ?? (d.live ? '' : 'not today')],
                ['Chrome window', chrome ? 'open' : 'not open'],
              ]
                .filter(([, x]) => x)
                .map(([k, x]) => (
                <li key={k}>
                  <span className="cm-soft">{k}</span>
                  <Lead />
                  <span className="cm-px">{x}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <div>
          <section className="cm-sec">
            <Head n="03" title="To dos" />
            <ul className="cm-list cm-ruled">
              {ws.todos.map((t) => (
                <li key={t.id} data-done={t.done || undefined}>
                  <Check done={t.done} label={t.text} onClick={() => d.toggleTodo(t.id)} />
                  <span className="cm-grow">{t.text}</span>
                  <Due when={t.when} urgent={t.urgent && !t.done} />
                </li>
              ))}
            </ul>
            <Waiting d={d} group="todos" what="to dos">
              {ws.todos.length === 0 && <p className="cm-soft">Nothing to do</p>}
            </Waiting>
            {own && <AddTodo d={d} hub={hub} box={ws.name} inputRef={add} />}
          </section>
          <section className="cm-sec">
            <Head n="04" title="Notes and links" />
            <Waiting d={d} group="notes" what="notes" />
            <ul className="cm-list cm-pairs">
              {pages.map((n) => (
                <li key={n.id}>
                  <button type="button" className="cm-wiki" onClick={() => (hub.openPage(n.id), d.go('notes'))}>
                    {n.title}
                  </button>
                  <Lead />
                  <span className="cm-px">{n.edited}</span>
                </li>
              ))}
              {hub.linksOf(ws.id).map((l, i) => (
                <li key={`${l.url}${i}`}>
                  <button type="button" className="cm-wiki" onClick={() => (d.live ? visit(l.url) : d.doAct('Opened', l.label))}>
                    {l.label} ↗
                  </button>
                  <Lead />
                  <span className="cm-soft">{l.url.replace(/^https?:\/\//, '').split('/')[0]}</span>
                </li>
              ))}
            </ul>
            <Field
              label="New note"
              value={title}
              onChange={setTitle}
              go="Add"
              disabled={!title.trim()}
              onSubmit={() => {
                hub.addPage(title.trim(), ws.name, `workspaces/${ws.id}/${title.trim().toLowerCase().replace(/\s+/g, '-')}.md`)
                setTitle('')
              }}
            />
          </section>
        </div>
        <div>
          <section className="cm-sec">
            <Head n="05" title="Saved tabs" />
            <Waiting d={d} group="workspaces" what="saved tabs">
              {ws.tabs.length === 0 && <p className="cm-soft">No saved tabs</p>}
            </Waiting>
            {ws.tabs.length > 0 && <p className="cm-soft">When I close this workspace:</p>}
            <ul className="cm-list cm-ruled cm-tabs">
              {ws.tabs.map((t, i) => (
                <li key={`${t.title}${i}`}>
                  <span className="cm-two">
                    {d.live && !(d.hub?.more && t.url) ? (
                      <span>{t.title}</span>
                    ) : (
                      <button type="button" className="cm-wiki" onClick={() => (d.live ? d.hub?.more?.openLink(t.url) : d.doAct('Opened', `tab ${t.title}`))}>
                        {t.title}
                      </button>
                    )}
                    <span className="cm-soft">{t.site}</span>
                  </span>
                  <Seg label={`${t.title}, when I close this workspace`} options={MODES} value={t.mode} onPick={(m) => d.setTabMode(ws.id, i, m)} />
                  <AskBtn text="Remove" label={`Remove ${t.title}`} onYes={() => d.forgetTab(ws.id, i)} />
                </li>
              ))}
            </ul>
          </section>
          {ws.id === 'internships' && <Story d={d} hub={hub} />}
        </div>
      </div>
    </>
  )
}
