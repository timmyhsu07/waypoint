// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { connectPrefs, loadPrefs, resetPrefs, setPopupLook } from '../prefs'

test('a picked look is saved under popup_look', () => {
  const rows: Record<string, unknown> = {}
  connectPrefs((k, v) => void (rows[k] = v))
  setPopupLook('columns')
  expect(rows).toEqual({ popup_look: 'columns' })
  loadPrefs(rows)
  resetPrefs()
})
