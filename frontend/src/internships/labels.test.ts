import { expect, test } from 'vitest'
import { checkDeadline, counters, inFilter, nextStage, STAGE_ORDER, stageLabel } from './labels'

test('stages run Open to Offer, then the closed ones', () => {
  expect(STAGE_ORDER).toEqual(['open', 'applied', 'oa', 'interview', 'offer', 'rejected', 'withdrawn'])
  expect(STAGE_ORDER.map(stageLabel)).toEqual(['OPEN', 'APPLIED', 'OA', 'INTERVIEW', 'OFFER', 'REJECTED', 'WITHDRAWN'])
})

test('nextStage moves on and stops at Offer; closed stages stay', () => {
  expect(nextStage('open')).toBe('applied')
  expect(nextStage('applied')).toBe('oa')
  expect(nextStage('oa')).toBe('interview')
  expect(nextStage('interview')).toBe('offer')
  expect(nextStage('offer')).toBe('offer')
  expect(nextStage('rejected')).toBe('rejected')
  expect(nextStage('withdrawn')).toBe('withdrawn')
})

test('counters fold rejected and withdrawn into Closed', () => {
  const counts = { open: 4, applied: 2, oa: 1, interview: 1, offer: 0, rejected: 2, withdrawn: 1 }
  expect(counters(counts)).toEqual([
    { id: 'open', label: 'Open', n: 4 },
    { id: 'applied', label: 'Applied', n: 2 },
    { id: 'oa', label: 'OA', n: 1 },
    { id: 'interview', label: 'Interview', n: 1 },
    { id: 'offer', label: 'Offer', n: 0 },
    { id: 'closed', label: 'Closed', n: 3 },
  ])
})

test('inFilter: no filter keeps all; Closed keeps rejected and withdrawn', () => {
  expect(inFilter('oa', null)).toBe(true)
  expect(inFilter('oa', 'oa')).toBe(true)
  expect(inFilter('applied', 'oa')).toBe(false)
  expect(inFilter('withdrawn', 'closed')).toBe(true)
  expect(inFilter('offer', 'closed')).toBe(false)
})

test('checkDeadline: blank or yyyy-mm-dd passes; anything else says the form', () => {
  expect(checkDeadline('')).toBeNull()
  expect(checkDeadline(' 2026-12-15 ')).toBeNull()
  expect(checkDeadline('12/15')).toBe('Deadline: use yyyy-mm-dd')
  expect(checkDeadline('2026-13-40')).toBe('Deadline: use yyyy-mm-dd')
})
