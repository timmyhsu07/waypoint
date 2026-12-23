// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { accountState, daySpan } from './now'
import { TokenProfile } from './profiles'

vi.mock('./hooks', async (load) => ({ ...(await load<typeof import('./hooks')>()), useWidth: () => [() => {}, 600] }))

const NOW = new Date(2026, 11, 22, 19, 55).getTime()

beforeEach(() => vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true))
afterEach(() => vi.unstubAllGlobals())

async function draw(values: number[]) {
  const host = document.createElement('div')
  const root = createRoot(host)
  await act(async () => root.render(<TokenProfile values={values} now={NOW} />))
  const html = host.innerHTML
  await act(async () => root.unmount())
  return { html, text: host.textContent, labels: [...html.matchAll(/<text[^>]*>([^<]*)/g)].map((m) => m[1]) }
}

describe('TokenProfile', () => {
  it('names the first and last day it shows', async () => {
    expect((await draw(Array(14).fill(2))).labels).toEqual(['9 Dec', '22 Dec'])
    expect((await draw(Array(7).fill(2))).labels).toEqual(['16 Dec', '22 Dec'])
  })
  it('draws nothing before the data arrives, and a flat line for days with no use', async () => {
    expect((await draw([])).html).not.toContain('<svg')
    const flat = (await draw([0, 0, 0])).html
    expect(flat).toContain('<svg')
    expect(flat).not.toMatch(/NaN|Infinity/)
  })
})

it('daySpan crosses a month', () => {
  expect(daySpan(new Date(2027, 0, 3).getTime(), 14)).toEqual(['21 Dec', '3 Jan'])
})

it('accountState says the state once', () => {
  expect(accountState(true, '')).toBe('Connected')
  expect(accountState(false, 'Not connected')).toBe('Not connected')
  expect(accountState(true, 'Cooling down until 9:47 PM')).toBe('Connected, cooling down until 9:47 PM')
})
