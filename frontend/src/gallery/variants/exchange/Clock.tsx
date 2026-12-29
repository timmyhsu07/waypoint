// Terminal: the time in seven segments. The unlit ones stay faintly visible, as on a real display.

const LIT = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg']
const bar = (x: number, y: number) => `${x} ${y} ${x + 4} ${y - 4} ${x + 20} ${y - 4} ${x + 24} ${y} ${x + 20} ${y + 4} ${x + 4} ${y + 4}`
const post = (x: number, y: number) => `${x} ${y} ${x + 4} ${y + 4} ${x + 4} ${y + 19} ${x} ${y + 23} ${x - 4} ${y + 19} ${x - 4} ${y + 4}`
const AT: Record<string, string> = { a: bar(5, 4), g: bar(5, 28.5), d: bar(5, 53), f: post(4, 4.8), b: post(30, 4.8), e: post(4, 29.3), c: post(30, 29.3) }

/** `time` is what the app shows everywhere else: "5:20 PM". */
export function Clock({ time }: { time: string }) {
  const [digits, half] = time.split(' ')
  const wide = [...digits].map((c) => (c === ':' ? 14 : 40))
  const left = wide.map((_, i) => wide.slice(0, i).reduce((a, b) => a + b, 0))
  return (
    <span className="ex-clock" role="img" aria-label={time}>
      <svg viewBox={`0 0 ${wide.reduce((a, b) => a + b, 0) - 6} 57`} aria-hidden>
        {[...digits].map((c, i) => (
          <g key={i} transform={`translate(${left[i]} 0)`} className={c === ':' ? 'colon' : undefined}>
            {c === ':' ? (
              <path d="M2 16h6v6H2ZM2 35h6v6H2Z" />
            ) : (
              Object.entries(AT).map(([k, points]) => <polygon key={k} points={points} className={LIT[Number(c)]?.includes(k) ? undefined : 'off'} />)
            )}
          </g>
        ))}
      </svg>
      <b>{half}</b>
    </span>
  )
}
