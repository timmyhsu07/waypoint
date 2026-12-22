// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { useDemo } from '../gallery/useDemo'
import { SAMPLE_DATA } from '../gallery/sample'
import { PageTools } from './pageTools'
import { createSelections, pageTarget, SelectionContext, ToolsContext, useDesignSelections } from './selections'

it('restores by identity and does not overwrite later user selections', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  const store = createSelections()
  store.remember('notes', SAMPLE_DATA.notes[1].id)
  store.remember('inbox', SAMPLE_DATA.mail[1].id)
  store.remember('workspaces', 42)
  const data = { ...SAMPLE_DATA, workspaces: SAMPLE_DATA.workspaces.map((w, i) => ({ ...w, nodeId: 40 + i })) }
  function Probe() {
    const d = useDemo('workspaces', data)
    useDesignSelections(d)
    return <button onClick={() => d.selectWorkspace(1)}>{[d.state.wsIndex, d.state.noteId, d.state.mailId].join('|')}</button>
  }
  const host = document.createElement('div')
  const root = createRoot(host)
  await act(async () => root.render(<SelectionContext.Provider value={store}><Probe /></SelectionContext.Provider>))
  expect(host.textContent).toBe([2, data.notes[1].id, data.mail[1].id].join('|'))
  await act(async () => host.querySelector('button')!.click())
  expect(pageTarget('workspaces', store.values)).toEqual({ type: 'page', page: 'workspaces', box: 41 })
  expect(pageTarget('notes', store.values)).toMatchObject({ path: data.notes[1].id })
  expect(pageTarget('inbox', store.values)).toMatchObject({ thread: data.mail[1].id })
  await act(async () => root.unmount())
})

it('exposes the editor only where the live app provides it', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  const host = document.createElement('div')
  const root = createRoot(host)
  const open = vi.fn()
  const button = <PageTools className="test" edit />
  await act(async () => root.render(button))
  expect(host.childElementCount).toBe(0)
  await act(async () => root.render(<ToolsContext.Provider value={open}>{button}</ToolsContext.Provider>))
  expect(host.textContent).toBe('Edit notes')
  host.querySelector('button')!.click()
  expect(open).toHaveBeenCalledOnce()
  await act(async () => root.unmount())
})
