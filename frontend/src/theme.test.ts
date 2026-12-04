import { expect, test } from 'vitest'
import css from './theme.css?raw'
import { DEFAULT_THEME, REQUIRED_VARS, THEMES, isThemeId } from './themes'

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

test('the four themes are Orbital, Ice, Scarlet, Tokyo', () => {
  expect(THEMES.map((t) => t.label)).toEqual(['Orbital', 'Ice', 'Scarlet', 'Tokyo'])
})

test('ice matches the design brief', () => {
  const t = block('ice')
  expect([t['--bg'], t['--accent'], t['--rule'], t['--inv-bg']]).toEqual(['#060608', '#3d82ff', '#3d82ff', '#0f67f5'])
})

test('scarlet matches the design brief', () => {
  const t = block('scarlet')
  expect([t['--bg'], t['--accent'], t['--route'], t['--inv-bg'], t['--hot']]).toEqual([
    '#0a0c13',
    '#e34c52',
    '#ffd060',
    '#e34c52',
    '#ff4747',
  ])
})

test('orbital is the default and arasaka is gone', () => {
  expect(DEFAULT_THEME).toBe('orbital')
  expect(isThemeId('arasaka')).toBe(false)
  expect(isThemeId('ice')).toBe(true)
  expect(isThemeId(undefined)).toBe(false)
})
