import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { isComposing } from '../keys'

/** A field's keys: Enter runs onEnter, Esc runs onEsc; nothing while an input method is composing. */
export function fieldKeys(onEnter: () => void, onEsc: () => void) {
  return (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (isComposing(e.nativeEvent)) return
    if (e.key === 'Enter') {
      e.preventDefault()
      onEnter()
    } else if (e.key === 'Escape') {
      e.stopPropagation()
      onEsc()
    }
  }
}

export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}
