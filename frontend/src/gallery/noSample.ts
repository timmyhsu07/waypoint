// Build 0.10 (DEC2): a design reads data only through its hook (d.state.data or d.view), so the live app can
// never show sample data. From sample.ts a design may import types, and only these helpers and layout values.

export const SAMPLE_ALLOWED = new Set(['hourLabel12', 'DAY_START', 'DAY_END'])

const IMPORT = /import\s+(type\s+)?\{([^}]*)\}\s+from\s+['"](?:\.\.?\/)+(?:gallery\/)?sample['"]/g

/** The value names one source file imports from sample.ts that aren't allowed. */
export function badSampleImports(src: string): string[] {
  const out: string[] = []
  for (const m of src.matchAll(IMPORT)) {
    if (m[1]) continue
    for (const raw of m[2].split(',')) {
      const name = raw.trim()
      if (!name || name.startsWith('type ')) continue
      const local = name.split(/\s+as\s+/)[0].trim()
      if (!SAMPLE_ALLOWED.has(local)) out.push(local)
    }
  }
  return out
}

/** For files from import.meta.glob(..., { query: '?raw', import: 'default', eager: true }): "file: name" per bad import. */
export function badSampleImportsIn(files: Record<string, unknown>): string[] {
  const out: string[] = []
  for (const [path, src] of Object.entries(files)) {
    if (/\.test\.tsx?$/.test(path)) continue
    for (const name of badSampleImports(String(src))) out.push(`${path}: ${name}`)
  }
  return out.sort()
}
