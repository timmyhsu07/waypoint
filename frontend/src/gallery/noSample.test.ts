import { describe, expect, test } from 'vitest'
import { badSampleImports, badSampleImportsIn } from './noSample'

describe('badSampleImports', () => {
  test('flags data, allows types, helpers and layout values', () => {
    const src = [
      "import { NOW, hourLabel12, type SampleEvent } from '../../sample'",
      "import type { WorkspaceId } from '../../sample'",
      "import { DAY_START, WORKSPACES as WS } from '../sample'",
      "import { other } from './helpers'",
    ].join('\n')
    expect(badSampleImports(src)).toEqual(['NOW', 'WORKSPACES'])
  })
  test('skips test files', () => {
    expect(badSampleImportsIn({ './a.test.ts': "import { NOW } from '../../sample'", './b.ts': "import { NOW } from '../../sample'" })).toEqual(['./b.ts: NOW'])
  })
})
