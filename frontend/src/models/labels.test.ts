import { expect, test } from 'vitest'
import { accountSummary, blockBar, jobSummary, capAfter, capTarget, choicesFor, orderAfter, runLabel, kindLabel, specLabel, stateLabel, tokens } from './labels'

test('specLabel names the account and the model', () => {
  expect(specLabel('claude:haiku')).toBe('PRO · HAIKU')
  expect(specLabel('claude:sonnet')).toBe('PRO · SONNET')
  expect(specLabel('anthropic:claude-sonnet-5-5')).toBe('API · SONNET 5.5')
  expect(specLabel('anthropic:claude-haiku-5-5')).toBe('API · HAIKU 5.5')
  expect(specLabel('ollama:qwen3:8b')).toBe('LOCAL · QWEN3:8B')
  expect(specLabel('chatgpt:default')).toBe('GPT · DEFAULT')
  expect(specLabel('gemini:default')).toBe('GEMINI · DEFAULT')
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
  expect(stateLabel({ ...base, id: 'chatgpt', connected: false }, NOW)).toBe('SIGNED OUT')
  expect(stateLabel({ ...base, id: 'gemini', connected: false }, NOW)).toBe('NOT SET UP')
  expect(stateLabel({ ...base, cooldown: until(new Date(2026, 11, 5, 15, 0)) }, NOW)).toBe('LIMIT · UNTIL 3:00 PM')
  expect(stateLabel({ ...base, cooldown: until(new Date(2026, 11, 8, 10, 0)) }, NOW)).toBe('LIMIT · UNTIL TUE 10:00 AM')
  const credit = { ...until(new Date(2026, 11, 5, 11, 0)), kind: 'credit' }
  expect(stateLabel({ ...base, cooldown: credit }, NOW)).toBe('NO CREDIT · UNTIL 11:00 AM')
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

test('capAfter steps the daily cap by 10K, within 10K and 1M, from any starting value', () => {
  expect(capAfter(300_000, -1)).toBe(290_000)
  expect(capAfter(300_000, 1)).toBe(310_000)
  expect(capAfter(123_456, -1)).toBe(120_000)
  expect(capAfter(123_456, 1)).toBe(130_000)
  expect(capAfter(10_000, -1)).toBeNull()
  expect(capAfter(1_000_000, 1)).toBeNull()
  expect(capAfter(5_000, 1)).toBe(10_000)
})

test('capTarget steps from the last cap asked for', () => {
  expect(capTarget(310_000, 300_000, 1)).toBe(320_000)
  expect(capTarget(null, 300_000, 1)).toBe(310_000)
  expect(capTarget(1_000_000, 990_000, 1)).toBeNull()
})

test('tokens shortens counts to K and M', () => {
  expect(tokens(950)).toBe('950')
  expect(tokens(1_520)).toBe('1.5K')
  expect(tokens(300_000)).toBe('300K')
  expect(tokens(999_999)).toBe('1M')
  expect(tokens(1_000_000)).toBe('1M')
  expect(tokens(1_250_000)).toBe('1.3M')
})

const day = (d: Date) => d.toISOString()
const run = (ts: Date, job: string, provider: string, tokens: number, error_kind: string | null) => ({
  ts: day(ts),
  job,
  provider,
  model: `${provider}:m`,
  tokens,
  error_kind,
})

test('jobSummary with no runs', () => {
  const s = jobSummary({ job: 'triage', order: [{ spec: 'claude:haiku' }, { spec: 'ollama:q' }], tokens_today: 0 }, [], NOW)
  expect(s).toEqual({ model: 'claude:haiku', backups: ['ollama:q'], last: null, tokens: 0, errors: 0 })
})

test('jobSummary shows a failed run and counts errors today only', () => {
  const runs = [
    run(new Date(2026, 11, 5, 9, 0), 'triage', 'claude', 0, 'rate_limit'),
    run(new Date(2026, 11, 4, 9, 0), 'triage', 'claude', 0, 'rate_limit'),
    run(new Date(2026, 11, 5, 8, 0), 'chat', 'claude', 5, null),
  ]
  const s = jobSummary({ job: 'triage', order: [{ spec: 'claude:haiku' }], tokens_today: 5 }, runs, NOW)
  expect(s.last?.label).toBe(kindLabel('rate_limit'))
  expect(s.errors).toBe(1)
})

test('account tokens are summed for today only', () => {
  const runs = [run(new Date(2026, 11, 5, 9, 0), 'a', 'claude', 7, null), run(new Date(2026, 11, 4, 9, 0), 'a', 'claude', 50, 'limit')]
  expect(accountSummary('claude', runs, NOW)).toEqual({ calls: 1, tokens: 7, lastError: kindLabel('limit') })
})
