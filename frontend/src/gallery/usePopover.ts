// Design gallery: a headless popover for each variant's one customization panel. It opens from its trigger,
// closes on Esc or a click outside, moves focus into the panel when it opens and back to the trigger when it
// closes. Each variant styles the trigger and the panel itself.

import { useCallback, useEffect, useId, useRef, useState } from 'react'

export function usePopover() {
  const [open, setOpen] = useState(false)
  const id = useId()
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)

  const close = useCallback(() => {
    setOpen(false)
    triggerRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!open) return
    panelRef.current?.querySelector<HTMLElement>('button, input, select, [tabindex]')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        // A list open inside the panel closes first.
        const list = panelRef.current?.querySelector<HTMLElement>('[aria-haspopup="listbox"][aria-expanded="true"]')
        if (list) {
          list.click()
          list.focus()
          return
        }
        close()
      }
    }
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!panelRef.current?.contains(t) && !triggerRef.current?.contains(t)) setOpen(false)
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('pointerdown', onDown, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('pointerdown', onDown, true)
    }
  }, [open, close])

  return {
    open,
    setOpen,
    close,
    triggerProps: {
      ref: triggerRef,
      type: 'button' as const,
      'aria-expanded': open,
      'aria-controls': id,
      'aria-haspopup': 'dialog' as const,
      onClick: () => setOpen((o) => !o),
    },
    panelProps: { ref: panelRef, id, role: 'dialog' as const, 'aria-label': 'Customize' },
  }
}
