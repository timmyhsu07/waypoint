import { expect, test } from 'vitest'
import css from './theme.css?raw'
import { REQUIRED_VARS, THEMES, isThemeId } from './themes'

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

test('scarlet uses the design.md values', () => {
  const s = block('scarlet')
  expect([s['--bg'], s['--accent'], s['--road'], s['--route'], s['--hot']]).toEqual([
    '#0a0c13',
    '#e34c52',
    '#7fdbca',
    '#ffcb6b',
    '#ff4747',
  ])
})

test('orbital urgent is #ff4747', () => expect(block('orbital')['--hot']).toBe('#ff4747'))

test('isThemeId', () => {
  expect(isThemeId('tokyo')).toBe(true)
  expect(isThemeId('neon')).toBe(false)
  expect(isThemeId(undefined)).toBe(false)
})
