// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { TokenRidge } from './tokens'

vi.mock('./useWidth', () => ({ useWidth: () => [null, 260] }))

it('renders while usage loads, including a single day or all zero days', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  const host = document.createElement('div')
  const root = createRoot(host)
  for (const values of [[], [0], [0, 0], [1, 5, 2], []]) {
    await act(async () => root.render(<TokenRidge values={values} capK={300} />))
    expect(host.querySelectorAll('svg')).toHaveLength(values.length ? 1 : 0)
    expect(host.innerHTML).not.toMatch(/NaN|Infinity|December/)
  }
  await act(async () => root.unmount())
})
