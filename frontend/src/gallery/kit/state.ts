// Gallery kit: a workspace's state word from its windows.

export const stateWord = (wins: { status: 'open' | 'asleep' | 'closed' }[]): string => {
  const there = wins.filter((w) => w.status !== 'closed')
  if (!there.length) return wins.length ? 'Closed' : 'Empty'
  const open = there.filter((w) => w.status === 'open').length
  return open === there.length ? 'Live' : open === 0 ? 'Asleep' : 'Mixed'
}
