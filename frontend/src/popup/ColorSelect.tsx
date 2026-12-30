// The popup's color and look, in Control and in Settings: the design's own, or one that stays whatever the app has.

import { setPopupColor, setPopupLook, usePrefs } from '../prefs'
import { COLORS, LOOKS, MATCH, type LookPick } from './looks'

export function PopupColor() {
  const { popupColor } = usePrefs()
  return (
    <select className="cx-select" aria-label="Popup color" value={popupColor} onChange={(e) => setPopupColor(e.target.value)}>
      <option value={MATCH}>Match with theme</option>
      {COLORS.map((d) => (
        <optgroup key={d.design} label={d.design}>
          {d.of.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </optgroup>
      ))}
    </select>
  )
}

export function PopupLookSelect() {
  const { popupLook } = usePrefs()
  return (
    <select className="cx-select" aria-label="Popup look" value={popupLook} onChange={(e) => setPopupLook(e.target.value as LookPick)}>
      <option value={MATCH}>Match design</option>
      {LOOKS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
    </select>
  )
}
