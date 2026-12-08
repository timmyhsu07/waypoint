import { expect, test } from 'vitest'
import css from './theme.css?raw'
import { DEFAULT_THEME, REQUIRED_VARS, THEMES, isThemeId, themeFrom } from './themes'

/** The `--name: value` pairs of one `.th-<id> { ... }` block in theme.css. */
function block(id: string): Record<string, string> {
  const m = css.match(new RegExp(`\\.th-${id}\\s*\\{([^}]*)\\}`))
  if (!m) throw new Error(`no .th-${id} block in theme.css`)
  return Object.fromEntries(
    m[1]
      .split(';')
      .map((d) => d.trim())
      .filter(Boolean)
      .map((d) => {
        const i = d.indexOf(':')
        return [d.slice(0, i).trim(), d.slice(i + 1).trim()]
      }),
  )
}

test.each(THEMES.map((t) => t.id))('%s defines every colorway variable', (id) => {
  const vars = block(id)
  for (const v of REQUIRED_VARS) expect(vars).toHaveProperty(`--${v}`)
})

test.each(THEMES.map((t) => t.id))('%s has no variable that refers to itself', (id) => {
  for (const [name, value] of Object.entries(block(id))) expect(value).not.toContain(`var(${name})`)
})

test('the four themes are Mono, Ice, Arasaka, Orbital', () => {
  expect(THEMES.map((t) => t.label)).toEqual(['Mono', 'Ice', 'Arasaka', 'Orbital'])
})

test('mono matches the design brief', () => {
  const t = block('mono')
  expect([t['--bg'], t['--accent'], t['--rule'], t['--inv-bg']]).toEqual(['#0a0a0a', '#ffffff', '#5a5a5a', '#ffffff'])
})

test('ice matches the design brief', () => {
  const t = block('ice')
  expect([t['--bg'], t['--accent'], t['--rule'], t['--inv-bg']]).toEqual(['#0a0a0a', '#3d82ff', '#2c4fa3', '#0f67f5'])
})

test('arasaka matches the design brief', () => {
  const t = block('arasaka')
  expect([t['--bg'], t['--accent'], t['--rule'], t['--inv-bg']]).toEqual(['#0a0a0b', '#e34c52', '#e34c52', '#e34c52'])
})

test('orbital matches the design brief', () => {
  const t = block('orbital')
  expect([t['--bg'], t['--accent'], t['--rule'], t['--inv-bg']]).toEqual(['#05040a', '#47ffa9', '#c08a1e', '#f0b32a'])
})

test('mono is the default', () => {
  expect(DEFAULT_THEME).toBe('mono')
  expect(isThemeId('arasaka')).toBe(true)
  expect(isThemeId('scarlet')).toBe(false)
  expect(isThemeId(undefined)).toBe(false)
})

test('themeFrom maps old names', () => {
  expect(themeFrom('scarlet')).toBe('arasaka')
  expect(themeFrom('tokyo')).toBe('mono')
  expect(themeFrom(42)).toBe('mono')
  expect(themeFrom('ice')).toBe('ice')
  expect(themeFrom('orbital')).toBe('orbital')
})

test('each theme has its due color: Mono red, Ice pink, Arasaka yellow, Orbital red (it flashes)', () => {
  expect(['mono', 'ice', 'arasaka', 'orbital'].map((id) => block(id)['--due'])).toEqual([
    '#ff3b3b',
    '#ff7ac8',
    '#ffd400',
    '#ff4747',
  ])
  expect(css).toMatch(/\.th-orbital \.due\s*\{[^}]*animation:\s*due-flash/)
})

test('every theme has the same neon teal for account states (K8)', () => {
  expect(THEMES.map((t) => block(t.id)['--teal'])).toEqual(THEMES.map(() => '#2ff3e0'))
  expect(REQUIRED_VARS).toContain('teal')
})

test('0.7: every theme has the day bar and due teal, and its done stripe color (DEC2, DEC7)', () => {
  expect(THEMES.map((t) => block(t.id)['--due-teal'])).toEqual(THEMES.map(() => '#39d6c8'))
  expect(['mono', 'ice', 'arasaka', 'orbital'].map((id) => block(id)['--done'])).toEqual([
    '#ff2a2a',
    '#b84dff',
    '#ff6a1f',
    '#ff6a1f',
  ])
  expect(REQUIRED_VARS).toEqual(expect.arrayContaining(['due-teal', 'done']))
})
