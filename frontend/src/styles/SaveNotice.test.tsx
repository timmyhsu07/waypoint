// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, test, vi } from 'vitest'
import SaveNotice from './SaveNotice'
import { createSaves, useStyle } from './useStyle'

const api = vi.hoisted(() => ({
  settings: {} as Record<string, string>,
  put: vi.fn<(key: string, value: unknown) => Promise<void>>(),
}))
vi.mock('../api', () => ({ getSettings: async () => ({ ...api.settings }), putSetting: api.put }))

const ok = () => Promise.resolve()
const fail = () => Promise.reject(new Error('down'))
function deferred() {
  let resolve!: () => void
  let reject!: () => void
  const promise = new Promise<void>((a, b) => {
    resolve = a
    reject = () => b(new Error('down'))
  })
  return { promise, resolve, reject }
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  api.put.mockReset()
  api.settings = {}
})

async function mount(put = api.put) {
  const saves = createSaves(put)
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  await act(async () => root.render(<SaveNotice saves={saves} />))
  const button = (name: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === name)!
  const click = (name: string) => act(async () => button(name).click())
  const text = () => host.querySelector('[role="status"]')!.textContent
  const done = async () => {
    await act(async () => root.unmount())
    host.remove()
  }
  return { saves, button, click, text, done }
}

test('a failure shows the notice without taking focus or naming the value; Retry sends each latest value once', async () => {
  api.put.mockImplementation(fail)
  const n = await mount()
  expect(n.text()).toBe('')
  await act(async () => n.saves.save('theme_contour', 'first'))
  await act(async () => n.saves.save('theme_contour', 'secret'))
  await act(async () => n.saves.save('style', 'contour'))
  expect(n.text()).toBe('Applied for this sessionRetryDismiss')
  expect(document.activeElement).toBe(document.body)

  const slow = deferred()
  api.put.mockReset()
  api.put.mockImplementation(() => slow.promise)
  await n.click('Retry')
  expect(n.text()).toContain('Saving…')
  await n.click('Saving…')
  expect(api.put.mock.calls).toEqual([['theme_contour', 'secret'], ['style', 'contour']])
  await act(async () => slow.resolve())
  expect(n.text()).toBe('')
  expect(n.saves.unsaved()).toEqual({})
  await n.done()
})

test('a failed Retry keeps the notice; Dismiss hides it until the next failure', async () => {
  api.put.mockImplementation(fail)
  const n = await mount()
  await act(async () => n.saves.save('style', 'cyber'))
  await n.click('Retry')
  expect(n.button('Retry')).toBeTruthy()
  await n.click('Dismiss')
  expect(n.text()).toBe('')
  expect(n.saves.unsaved()).toEqual({ style: 'cyber' })
  await act(async () => n.saves.save('style', 'contour'))
  expect(n.text()).toContain('Applied for this session')
  api.put.mockImplementation(ok)
  await act(async () => n.saves.save('style', 'wireframe'))
  expect(n.text()).toBe('')
  await n.done()
})

test('an older request that fails after a newer one worked brings no notice', async () => {
  const old = deferred()
  api.put.mockImplementationOnce(() => old.promise).mockImplementation(ok)
  const n = await mount()
  act(() => void n.saves.save('style', 'cyber'))
  await act(async () => n.saves.save('style', 'contour'))
  await act(async () => old.reject())
  expect(n.text()).toBe('')
  expect(n.saves.unsaved()).toEqual({})
  await n.done()
})

test('a style switch and a reload keep the notice and the unsaved choice', async () => {
  api.put.mockImplementation((key) => (key === 'theme_code_editor' ? fail() : ok()))
  let h!: ReturnType<typeof useStyle>
  const Probe = () => {
    h = useStyle()
    return <SaveNotice saves={h.saves} />
  }
  const host = document.createElement('div')
  const root = createRoot(host)
  await act(async () => root.render(<Probe />))
  await act(async () => h.setTheme('solarized'))
  expect(h.theme).toBe('solarized')
  await act(async () => h.setStyle('contour'))
  expect(host.textContent).toContain('Applied for this session')
  await act(async () => h.reload())
  await act(async () => h.setStyle('code_editor'))
  expect(h.theme).toBe('solarized')
  expect(host.textContent).toContain('Applied for this session')
  await act(async () => root.unmount())
})
