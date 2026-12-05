import { useEffect, useState, type ReactNode } from 'react'
import { PAGES, type PageId } from './pages'
import { clock, footerDate } from './time'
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

/** The clock, ticking on the minute. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer: number | undefined
    const tick = () => {
      const d = new Date()
      setNow(d)
      timer = window.setTimeout(tick, 60_000 - (d.getSeconds() * 1000 + d.getMilliseconds()) + 50)
    }
    tick()
    return () => window.clearTimeout(timer)
  }, [])
  return now
}

type Props = {
  page: PageId
  onPage: (id: PageId) => void
  /** Build version and the signed-in account's name, for the header. */
  build: string
  user: string | null
  /** The page status at the footer's right (Synced, Google not connected, ...). */
  status: string | null
  statusDown: boolean
  children: ReactNode
}

/** K7: header (wordmark, build and user, page nav), the page between two rules, footer (time, date, status). */
export default function Frame({ page, onPage, build, user, status, statusDown, children }: Props) {
  const now = useNow()
  return (
    <div className="wp grain">
      <header className="hdr">
        <div className="fc" style={{ flex: '0 0 250px', padding: '0 12px' }}>
          <pre className="logo" aria-label="Waypoint">
            {LOGO}
          </pre>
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
        <div style={{ flex: 1 }} />
        {status ? (
          <div className="fc" style={{ minWidth: 0, maxWidth: '50%' }}>
            <span className={statusDown ? 'status down' : 'status'}>{status}</span>
          </div>
        ) : null}
      </footer>
      <div className="scan" aria-hidden="true" />
    </div>
  )
}
