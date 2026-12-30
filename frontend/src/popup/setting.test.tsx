// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { connectPrefs, loadPrefs, resetPrefs, setPopupColor, setPopupLook } from '../prefs'

test('a picked look and color are saved', () => {
  const rows: Record<string, unknown> = {}
  connectPrefs((k, v) => void (rows[k] = v))
  setPopupLook('columns')
  setPopupColor('exchange.amber')
  expect(rows).toEqual({ popup_look: 'columns', popup_color: 'exchange.amber' })
  loadPrefs(rows)
  resetPrefs()
})
