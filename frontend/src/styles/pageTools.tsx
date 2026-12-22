import { useContext } from 'react'
import { ToolsContext } from './selections'

export function PageTools({ className, edit = false }: { className: string; edit?: boolean }) {
  const open = useContext(ToolsContext)
  return open ? <button type="button" className={className} onClick={open}>{edit ? 'Edit notes' : 'Page tools'}</button> : null
}
