import { expect, test } from 'vitest'
import { flusher, installFlush, makeFlusher } from './flush'

test('flushAll runs every registered save and waits for each', async () => {
  const f = makeFlusher()
  const log: string[] = []
  f.on(async () => {
    await new Promise((r) => setTimeout(r, 5))
    log.push('notes')
  })
  f.on(async () => void log.push('other'))
  await f.all()
  expect(log.sort()).toEqual(['notes', 'other'])
})

test('a save taken off is not run', async () => {
  const f = makeFlusher()
  const log: string[] = []
  const off = f.on(async () => void log.push('notes'))
  off()
  await f.all()
  expect(log).toEqual([])
})

test('one failing save does not stop the others', async () => {
  const f = makeFlusher()
  const log: string[] = []
  f.on(async () => {
    throw new Error('offline')
  })
  f.on(() => {
    throw new Error('sync throw')
  })
  f.on(async () => void log.push('saved'))
  await expect(f.all()).resolves.toBeUndefined()
  expect(log).toEqual(['saved'])
})

test('installFlush saves when the window hides or the page goes, and gives the app waypointFlush', async () => {
  const win = new EventTarget() as unknown as Window & { waypointFlush?: () => Promise<void> }
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' }) as unknown as Document
  let saves = 0
  const off = flusher.on(() => void saves++)
  installFlush(win, doc)
  doc.dispatchEvent(new Event('visibilitychange')) // still visible: nothing
  ;(doc as { visibilityState: string }).visibilityState = 'hidden'
  doc.dispatchEvent(new Event('visibilitychange'))
  win.dispatchEvent(new Event('pagehide'))
  await win.waypointFlush?.()
  off()
  expect(saves).toBe(3)
})
