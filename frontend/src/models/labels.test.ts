import { expect, test } from 'vitest'
import { blockBar, choicesFor, orderAfter, runLabel, specLabel, stateLabel } from './labels'

test('specLabel names the account and the model', () => {
  expect(specLabel('claude:haiku')).toBe('PRO · HAIKU')
  expect(specLabel('claude:sonnet')).toBe('PRO · SONNET')
  expect(specLabel('anthropic:claude-sonnet-5-5')).toBe('API · SONNET 5.5')
  expect(specLabel('anthropic:claude-haiku-5-5')).toBe('API · HAIKU 5.5')
  expect(specLabel('ollama:qwen3:8b')).toBe('LOCAL · QWEN3:8B')
})

const NOW = new Date(2026, 11, 5, 10, 0) // Sat 10:00 local
const base = { id: 'claude' as const, connected: true, cooldown: null }

function until(d: Date) {
  return { key: 'claude', kind: 'limit', until: d.toISOString(), reason: 'x', text: 'x' }
}

test('stateLabel: ready, not connected, or cooling down', () => {
  expect(stateLabel(base, NOW)).toBe('READY')
  expect(stateLabel({ ...base, connected: false }, NOW)).toBe('CLI NOT FOUND')
  expect(stateLabel({ ...base, id: 'anthropic', connected: false }, NOW)).toBe('NO KEY')
  expect(stateLabel({ ...base, id: 'ollama', connected: false }, NOW)).toBe('NOT RUNNING')
  expect(stateLabel({ ...base, cooldown: until(new Date(2026, 11, 5, 15, 0)) }, NOW)).toBe('LIMIT · UNTIL 15:00')
  expect(stateLabel({ ...base, cooldown: until(new Date(2026, 11, 8, 10, 0)) }, NOW)).toBe('LIMIT · UNTIL TUE 10:00')
  const credit = { ...until(new Date(2026, 11, 5, 11, 0)), kind: 'credit' }
  expect(stateLabel({ ...base, cooldown: credit }, NOW)).toBe('NO CREDIT · UNTIL 11:00')
})

test('runLabel: OK, or the error kind, and whether the call moved on', () => {
  expect(runLabel({ error_kind: null, fell_back: false })).toBe('OK')
  expect(runLabel({ error_kind: 'limit', fell_back: true })).toBe('LIMIT → FALLBACK')
  expect(runLabel({ error_kind: 'output', fell_back: false })).toBe('OUTPUT')
  expect(runLabel({ error_kind: 'too_large', fell_back: false })).toBe('TOO LARGE')
})

test('blockBar fills a fraction of its width, at least one block once anything is used', () => {
  expect(blockBar(0, 10)).toBe('░░░░░░░░░░')
  expect(blockBar(0.5, 10)).toBe('█████░░░░░')
  expect(blockBar(0.001, 10)).toBe('█░░░░░░░░░')
  expect(blockBar(1.7, 10)).toBe('██████████')
})

test('orderAfter: what the picker sends for change, remove, up and + backup', () => {
  const order = ['claude:haiku', 'anthropic:claude-haiku-5-5']
  expect(orderAfter(order, { action: 'change', i: 0, spec: 'claude:sonnet' })).toEqual([
    'claude:sonnet',
    'anthropic:claude-haiku-5-5',
  ])
  expect(orderAfter(order, { action: 'remove', i: 1 })).toEqual(['claude:haiku'])
  expect(orderAfter(order, { action: 'up', i: 1 })).toEqual(['anthropic:claude-haiku-5-5', 'claude:haiku'])
  expect(orderAfter(order, { action: 'add', spec: 'ollama:qwen3:8b' })).toEqual([...order, 'ollama:qwen3:8b'])
  expect(orderAfter(['claude:haiku'], { action: 'remove', i: 0 })).toBeNull() // the last one stays
  expect(orderAfter(order, { action: 'up', i: 0 })).toBeNull()
  expect(order).toEqual(['claude:haiku', 'anthropic:claude-haiku-5-5']) // unchanged
})

test('choicesFor: the picker offers what the job does not already use', () => {
  const choices = ['claude:haiku', 'claude:sonnet', 'anthropic:claude-haiku-5-5', 'ollama:qwen3:8b']
  expect(choicesFor(choices, ['claude:haiku', 'claude:sonnet'])).toEqual(['anthropic:claude-haiku-5-5', 'ollama:qwen3:8b'])
})
