// The Models page's diagram in words and numbers: how tall it has to be, and what it calls each model.

import { accountOf } from '../../kit/accounts'
import type { Hub } from '../../kit/hub'

export type Job = Hub['v']['jobs'][number]

export const modelsOf = (jobs: Job[]) => [...new Set(jobs.flatMap((j) => j.models))]
/** Room for a name and the line under it for every model, and a line for every job. */
export const wiringHeight = (jobs: Job[]) => 64 + Math.max((modelsOf(jobs).length - 1) * 42, (jobs.length - 1) * 26)
/** A model as the diagram names it: without its account, unless another one there has the same name. */
export function modelName(m: string, all: string[]): string {
  const short = (x: string) => x.replace(/^[a-z]+:/, '')
  return all.some((x) => x !== m && short(x) === short(m)) ? `${accountOf(m.split(':')[0])} ${short(m)}` : short(m)
}
