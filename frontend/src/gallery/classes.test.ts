// The app loads every design's styles at once, so a class name two designs use for different things breaks one of them.

import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const ROOT = join(__dirname, 'variants')
/** Every design's files of one kind, by `<design>/<file>`. Read from disk: the test runner empties imported styles. */
const files = (end: string) =>
  Object.fromEntries(
    readdirSync(ROOT, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .flatMap((d) => readdirSync(join(ROOT, d.name)).filter((f) => f.endsWith(end)).map((f) => [`${d.name}/${f}`, readFileSync(join(ROOT, d.name, f), 'utf8')])),
  ) as Record<string, string>
const css = files('.css')
const code = files('.tsx')
const designOf = (path: string) => path.split('/')[0]

it('no design draws with a class that another design styles for the whole app', () => {
  /** The classes a design styles without its own root before them. */
  const loose: Record<string, Set<string>> = {}
  for (const [path, text] of Object.entries(css)) {
    const mine = (loose[designOf(path)] ??= new Set())
    // What stands in brackets, as in `:is(.a, .b) > .c`, starts no rule of its own.
    const rules = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\([^()]*\)/g, '').matchAll(/(?:^|[{};,])\s*\.([a-z][\w-]*)/g)
    for (const [, name] of rules) mine.add(name)
  }
  expect(Object.values(loose).reduce((n, x) => n + x.size, 0)).toBeGreaterThan(100)
  const clashes: string[] = []
  for (const [path, text] of Object.entries(code)) {
    const used = new Set([...text.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)].flatMap((m) => (m[1] ?? m[2]).split(/[^\w-]+/)))
    for (const [design, names] of Object.entries(loose)) {
      if (design === designOf(path)) continue
      for (const name of names) if (used.has(name)) clashes.push(`${path} uses .${name} of ${design}`)
    }
  }
  expect(clashes).toEqual([])
})
