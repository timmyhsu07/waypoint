import type { ReactNode } from 'react'
import ControlMenu from './ControlMenu'
import { nextWordmark, type Look } from './control'
import { PAGES, type PageId } from './pages'
import { clock, footerDate } from './time'
import { useNow } from './useNow'
import './frame.css'

// The wordmark from the T-* drafts' header (ASCII style).
const LOGO = [
  '█   █  ███  █   █ ████   ███  ███ █   █ █████',
  '█░  █░█ ░░█ █░  █░█░░░█ █ ░░█  █░░██  █░ ░█░░░',
  '█░█ █░█░  █░ █ █ ░████ ░█░  █░ █░ █░█ █░  █░',
  '█░█░█░█████░  █ ░ █░░░░ █░  █░ █░ █░ ██░  █░',
  '██ ██░█░░░█░  █░  █░    █░  █░ █░ █░  █░  █░',
  '█░░ █░█░  █░  █░  █░     ███ ░███ █░  █░  █░',
  ' ░   ░ ░   ░   ░   ░      ░░░  ░░░ ░   ░   ░',
].join('\n')
const VSEP = '│\n'.repeat(6)
const RULE = '═'.repeat(400)

type Props = {
  page: PageId
  onPage: (id: PageId) => void
  /** Build version and the signed-in account's name, for the header. */
  build: string
  user: string | null
  /** The page status at the footer's right (Synced, Google not connected, ...). */
  status: string | null
  statusDown: boolean
  /** O12: what Control [+] sets, how to change it, and its reset. */
  look: Look
  onLook: (patch: Partial<Look>) => void
  onReset: () => void
  /** O10: the timer cell at the footer's right, when Control [+] shows it. */
  timer?: ReactNode
  /** P10: the footer's search field opens the guided search, docked above it. */
  onSearch: () => void
  children: ReactNode
}

/**
 * K7: header (wordmark, build and user, page nav, Control [+]), the page between two rules, footer (time, date,
 * the search field (P10), status, the timer). The scanlines layer shows while its setting is on.
 */
export default function Frame({
  page,
  onPage,
  build,
  user,
  status,
  statusDown,
  look,
  onLook,
  onReset,
  timer,
  onSearch,
  children,
}: Props) {
  const now = useNow()
  return (
    <div className="wp grain">
      <header className="hdr">
        <div className="fc" style={{ flex: '0 0 250px', padding: '0 12px' }}>
          {/* O11: the ASCII logo or the LED wordmark; a click switches them. */}
          {look.wordmark === 'led' ? (
            <button
              className="big"
              style={{ fontSize: 50, textTransform: 'uppercase' }}
              aria-label="Waypoint. Change the wordmark style"
              onClick={() => onLook({ wordmark: nextWordmark(look.wordmark) })}
            >
              Waypoint
            </button>
          ) : (
            <button
              className="logo"
              aria-label="Waypoint. Change the wordmark style"
              onClick={() => onLook({ wordmark: nextWordmark(look.wordmark) })}
            >
              {LOGO}
            </button>
          )}
        </div>
        <div className="vsep" aria-hidden="true">
          {VSEP}
        </div>
        <div className="fc" style={{ flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 5, minWidth: 120 }}>
          <span className="k">
            Build <b className="v">{build}</b>
          </span>
          <span className="k">
            User <b className="v">{user ?? '—'}</b>
          </span>
        </div>
        <div className="vsep" aria-hidden="true">
          {VSEP}
        </div>
        <nav className="nav" aria-label="Pages">
          {PAGES.map((p) => (
            <button
              key={p.id}
              className={p.id === page ? 'on' : ''}
              aria-current={p.id === page ? 'page' : undefined}
              onClick={() => onPage(p.id)}
            >
              {p.label}
            </button>
          ))}
        </nav>
        <div style={{ flex: 1 }} />
        <div className="vsep" aria-hidden="true">
          {VSEP}
        </div>
        <ControlMenu look={look} onLook={onLook} onReset={onReset} />
      </header>
      <div className="asc hr" aria-hidden="true">
        {RULE}
      </div>
      <main className="page">{children}</main>
      <div className="asc hr" aria-hidden="true">
        {RULE}
      </div>
      <footer className="foot2">
        <div className="fc inv">
          <span style={{ fontWeight: 700 }}>Time</span>
          <span className="big" style={{ fontSize: 30, color: 'inherit', textShadow: 'none' }}>
            {clock(now)}
          </span>
        </div>
        <div className="vsep" aria-hidden="true">
          {'│\n'.repeat(4)}
        </div>
        <div className="fc">
          <span>Date</span>
          <span className="v" style={{ fontSize: 12 }}>
            {footerDate(now)}
          </span>
        </div>
        <div className="vsep" aria-hidden="true">
          {'│\n'.repeat(4)}
        </div>
        <button className="fc foot-search" onClick={onSearch} aria-label="Search">
          <span className="v">⌕ Search</span>
          <span className="k">pick a tab, then search inside it</span>
          <span className="k foot-key">⌘K</span>
        </button>
        <div className="vsep" aria-hidden="true">
          {'│\n'.repeat(4)}
        </div>
        <div style={{ flex: 1 }} />
        {status ? (
          <div className="fc" style={{ minWidth: 0, maxWidth: '50%' }}>
            <span className={statusDown ? 'status down' : 'status'}>{status}</span>
          </div>
        ) : null}
        {timer}
      </footer>
      {look.scanlines ? <div className="scan" aria-hidden="true" /> : null}
    </div>
  )
}
