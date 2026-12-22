// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, test } from 'vitest'
import { DraftProvider } from './DraftProvider'
import { usePrepDraft, useWorkspaceLine } from './drafts'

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
