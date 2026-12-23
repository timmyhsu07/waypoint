// Search order: a row whose own name holds the typed text comes before one that only matches on its details
// (a note's folder, a window's workspace), so typing a page's name finds the page. Each half keeps its order. Pure.

export function matching<T extends { label: string; meta: string }>(rows: T[], text: string): T[] {
  if (!text) return rows
  const byName: T[] = []
  const byDetail: T[] = []
  for (const r of rows) {
    if (r.label.toLowerCase().includes(text)) byName.push(r)
    else if (`${r.label} ${r.meta}`.toLowerCase().includes(text)) byDetail.push(r)
  }
  return [...byName, ...byDetail]
}
