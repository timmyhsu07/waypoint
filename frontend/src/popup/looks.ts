// The popup's looks (0.21). List is the one from 0.18, drawn as Code draws a file; the others put windows in their boxes.

export const POPUP_LOOK = 'popup_look'
export const LOOKS = [
  { id: 'boxes', label: 'Boxes', about: 'Every box at once, its windows inside it' },
  { id: 'columns', label: 'Columns', about: 'Boxes, the windows of one, and what is picked' },
  { id: 'single', label: 'One box', about: 'A tab for each box, its windows and to dos' },
  { id: 'recent', label: 'Recent', about: 'Open windows as tiles, the last used first' },
  { id: 'list', label: 'List', about: 'One long list with line numbers' },
] as const
export type PopupLook = (typeof LOOKS)[number]['id']
export const DEFAULT_LOOK: PopupLook = 'boxes'
export const popupLookFrom = (s: Record<string, unknown>): PopupLook => LOOKS.find((l) => l.id === s[POPUP_LOOK])?.id ?? DEFAULT_LOOK
