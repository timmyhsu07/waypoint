// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, test, vi } from 'vitest'
import { StyleBoundary } from './StyleBoundary'

test('a failed design leaves direct choices and a working retry', async () => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const host = document.createElement('div')
  const root = createRoot(host, { onCaughtError: () => {} })
  const pick = vi.fn()
  let failed = true
  function Design() {
    if (failed) throw new Error('synthetic render failure')
    return <div>Loaded</div>
  }
  await act(async () => root.render(
    <StyleBoundary style={{id: 'code_editor', label: 'Code', pick}} theme="mono" retry={() => { failed = false }}>
      <Design />
    </StyleBoundary>,
  ))
  expect(host.querySelector('[role=alert]')?.textContent).toContain('Code')
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Style: Cyber + Mono"]')!.click())
  expect(pick).toHaveBeenCalledWith('cyber')
  await act(async () => [...host.querySelectorAll('button')].find((b) => b.textContent === 'Open Mono')!.click())
  expect(pick).toHaveBeenLastCalledWith('terminal')
  await act(async () => host.querySelector<HTMLButtonElement>('.style-recovery > button')!.click())
  expect(host.textContent).toBe('Loaded')
  await act(async () => root.unmount())
})
