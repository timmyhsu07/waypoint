// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from 'vitest'
import { localStore, settingsStore } from './customize'
import { VARIANTS } from './registry'
import { parseRoute } from './route'

const DEFAULTS = { density: 'fine', glow: true }

beforeEach(() => window.localStorage.clear())

test('the default store keeps values in localStorage', () => {
  localStore.save('v1', { density: 'coarse', glow: true }, DEFAULTS)
  expect(window.localStorage.getItem('waypoint.gallery.v1')).toContain('coarse')
  expect(localStore.load('v1', DEFAULTS)).toEqual({ density: 'coarse', glow: true })
  localStore.save('v1', null, DEFAULTS)
  expect(localStore.load('v1', DEFAULTS)).toEqual(DEFAULTS)
})

test('the settings store reads and writes look_<style>_<key> rows', () => {
  const write = vi.fn()
  const store = settingsStore('contour', { look_contour_density: 'coarse' }, write)
  expect(store.load('anything', DEFAULTS)).toEqual({ density: 'coarse', glow: true })
  store.save('anything', { density: 'coarse', glow: false }, DEFAULTS)
  expect(write).toHaveBeenCalledTimes(1)
  expect(write).toHaveBeenCalledWith('look_contour_glow', false)
  store.save('anything', null, DEFAULTS)
  expect(write).toHaveBeenCalledWith('look_contour_density', 'fine')
  expect(window.localStorage.length).toBe(0)
})

test('a key too long for a row stays for the session', () => {
  const write = vi.fn()
  const long = { a_very_long_option_name_that_cannot_be_a_key: 'x' }
  const store = settingsStore('code_editor', {}, write)
  store.save('v', { a_very_long_option_name_that_cannot_be_a_key: 'y' }, long)
  expect(write).not.toHaveBeenCalled()
  expect(store.load('v', long)).toEqual({ a_very_long_option_name_that_cannot_be_a_key: 'y' })
})

test('the registry has the five designs; the old orbital id is Contour on the orbital theme', () => {
  const ids = VARIANTS.map((v) => v.meta.id)
  expect(ids).toEqual(['code-editor', 'phosphor-terminal', 'cyber-mono', 'cyber-code', 'contour'])
  expect(parseRoute('?v=contour-orbital&bare=1', ids)).toEqual({
    kind: 'alone',
    id: 'contour',
    screen: 'map',
    embed: false,
    theme: 'orbital',
  })
})
