import { useContext, type ReactNode } from 'react'
import { ToolsContext } from './selections'

/** Opens the page's full set of actions. In each design's header, beside Control, on every page; `page` names the
 * page for screen readers, `icon` goes before the words. */
export function PageTools({ className, edit = false, page, icon }: { className: string; edit?: boolean; page?: string; icon?: ReactNode }) {
  const open = useContext(ToolsContext)
  if (!open) return null
  const text = edit ? 'Edit notes' : 'Page tools'
  return (
    <button type="button" className={className} onClick={open} aria-label={page && `${text}, ${page}`} title={page && `Every action for ${page}`}>
      {icon}
      {icon ? <span>{text}</span> : text}
    </button>
  )
}
