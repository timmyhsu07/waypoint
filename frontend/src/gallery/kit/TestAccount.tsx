// T3 (0.19): Test asks an account whether it is signed in, which uses no tokens. Only then stands "Make one model call" beside
// it, the one button here that calls a model, and it says so.

import type { AccountTest } from '../demo'
import type { Demo } from '../useDemo'

export const CALL = 'Make one model call'
export const CALL_HINT = 'One short model call. It uses tokens'

export const testOf = (d: Demo, name: string): AccountTest | undefined => d.state.tested[name]
export const isBusy = (t?: AccountTest) => t?.stage === 'checking' || t?.stage === 'calling'
export const isBad = (t?: AccountTest) => t?.stage === 'no' || t?.stage === 'failed'
/** The account answered that it is signed in, so a call can be made. */
export const canCall = (t?: AccountTest) => !!t && !['checking', 'no'].includes(t.stage)

/** The calls made here today, newest first, for a run log that has none of its own (the gallery). */
export const callsMade = (d: Demo) =>
  Object.entries(d.state.tested).filter(([, t]) => t.stage === 'passed' || t.stage === 'failed').map(([name, t]) => ({ name, time: t.time, result: t.says, bad: isBad(t) }))

type Of = { d: Demo; name: string; className?: string }

export function TestAccount({ d, name, className }: Of) {
  return (
    <button type="button" className={className} aria-label={`Test ${name}`} title="Checks the sign-in. No tokens" disabled={isBusy(testOf(d, name))} onClick={() => d.testAccount(name)}>
      Test
    </button>
  )
}

/** Stands with what the test said, once the account is signed in. */
export function CallAccount({ d, name, className }: Of) {
  const t = testOf(d, name)
  return canCall(t) && (
    <button type="button" className={className} aria-label={`${CALL} to ${name}. It uses tokens`} title={CALL_HINT} disabled={isBusy(t)} onClick={() => d.callAccount(name)}>
      {CALL}
    </button>
  )
}
