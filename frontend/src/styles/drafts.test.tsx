// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, test } from 'vitest'
import { DraftProvider } from './DraftProvider'
import type { Demo } from '../gallery/useDemo'
import { useAddLine, usePrepDraft, useWorkspaceLine } from './drafts'
import { putBack } from './putBack'

test('keeps unfinished lines across remounts and isolates tasks and notes by workspace', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  function Fields({ id }: { id: number }) {
    const [task, setTask] = useWorkspaceLine('task', id)
    const [note, setNote] = useWorkspaceLine('close', id)
    const [prep, setPrep] = usePrepDraft()
    return <button onClick={() => { setTask('task'); setNote('note'); setPrep('two-sum') }}>{[task, note, prep].join('|')}</button>
  }
  const host = document.createElement('div')
  const root = createRoot(host)
  const show = (id: number) => act(async () => root.render(<DraftProvider><Fields key={id} id={id} /></DraftProvider>))
  await show(17)
  await act(async () => host.querySelector('button')!.click())
  await show(29)
  expect(host.textContent).toBe('||two-sum')
  await show(17)
  expect(host.textContent).toBe('task|note|two-sum')
  await act(async () => root.unmount())
})

test('an add field keeps its line when the layout changes: Today, a workspace and this week apart', async () => {
  const d = { state: { data: { workspaces: [{ id: 'research', name: 'Research', nodeId: 7 }] } } } as unknown as Demo
  function Layout() {
    const [today, setToday] = useAddLine(d)
    const [box, setBox] = useAddLine(d, 'Research')
    const [week, setWeek] = useAddLine(d, undefined, true)
    return <button onClick={() => { setToday('a'); setBox('b'); setWeek('c') }}>{[today, box, week].join('|')}</button>
  }
  const host = document.createElement('div')
  const root = createRoot(host)
  const show = (layout: string) => act(async () => root.render(<DraftProvider><Layout key={layout} /></DraftProvider>))
  await show('cyber')
  await act(async () => host.querySelector('button')!.click())
  await show('wireframe')
  expect(host.textContent).toBe('a|b|c')
  await act(async () => root.unmount())
})

test('a line that was not saved goes back into its own field, but not over newer words', async () => {
  const d = { state: { data: { workspaces: [{ id: 'research', name: 'Research', nodeId: 7 }] } } } as unknown as Demo
  function Fields() {
    const [today, setToday] = useAddLine(d)
    const [box, setBox] = useAddLine(d, 'Research')
    return (
      <>
        <button onClick={() => { setToday('Milk'); setBox('Read paper') }}>{[today, box].join('|')}</button>
        <button onClick={() => { setToday(''); setBox('') }}>send</button>
        <button onClick={() => setToday('Eggs')}>type</button>
      </>
    )
  }
  const host = document.createElement('div')
  const root = createRoot(host)
  await act(async () => root.render(<DraftProvider><Fields /></DraftProvider>))
  const [fields, send, type] = [...host.querySelectorAll('button')]
  const press = (b: HTMLButtonElement) => act(async () => b.click())
  await press(fields)
  await press(send)
  expect(fields.textContent).toBe('|')
  await act(async () => putBack('Read paper #Research')) // the field adds its box
  expect(fields.textContent).toBe('|Read paper')
  await press(type)
  await act(async () => putBack('Milk'))
  expect(fields.textContent).toBe('Eggs|Read paper')
  await act(async () => putBack('Never typed here'))
  expect(fields.textContent).toBe('Eggs|Read paper')
  await act(async () => root.unmount())
})
