// What `help` prints in every command line (0.19): each command, what it does, and what each part of it can be. A design
// keeps its own list of commands; this reads the parts out of how a command is written.

/** `use` is how it is typed: <this> is filled in, [this] can be left out, a|b is one of them. */
export type HelpRow = { use: string; about: string; params: [part: string, meaning: string][]; example?: string }

/** The parts of a command, in order. `words` says what a part means; "cmd <part>" wins over "<part>". */
export function paramsOf(use: string, words: Record<string, string>): [string, string][] {
  const head = use.split(/[\s,]/)[0]
  const out: [string, string][] = []
  for (const part of use.match(/<[^>]+>/g) ?? []) {
    const meaning = words[`${head} ${part}`] ?? words[part]
    if (meaning && !out.some(([p]) => p === part)) out.push([part, meaning])
  }
  return out
}
/** One row as lines for a terminal: the command and what it does, then its parts under it. */
export function helpText(r: HelpRow, pad: number, example = false): string[] {
  return [
    `${r.use.padEnd(pad)}${r.use.length >= pad ? '  ' : ''}${r.about}`,
    ...r.params.map(([p, m]) => `  ${p.padEnd(pad - 2)}${p.length >= pad - 2 ? '  ' : ''}${m}`),
    ...(example && r.example ? [`  ${'example'.padEnd(pad - 2)}${r.example}`] : []),
  ]
}
/** The rows a word asks for: a command by its name, else any that mention it. */
export function helpFor(rows: HelpRow[], word: string): HelpRow[] {
  const q = word.trim().toLowerCase()
  const names = (r: HelpRow) => r.use.toLowerCase().split(/[,|]/).map((x) => x.trim().split(/\s+/)[0])
  const own = rows.filter((r) => names(r).includes(q))
  return own.length ? own : rows.filter((r) => `${r.use} ${r.about}`.toLowerCase().includes(q))
}
