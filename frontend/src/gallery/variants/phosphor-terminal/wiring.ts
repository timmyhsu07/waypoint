// The Models page's diagram in words and numbers: how tall it has to be, and what it calls each model.

import { accountOf } from '../../kit/accounts'
import type { Hub } from '../../kit/hub'

export type Job = Hub['v']['jobs'][number]

/** First choices in the order of their jobs, then the models that are only a backup. */
export const modelsOf = (jobs: Job[]) => [...new Set([...jobs.flatMap((j) => j.models.slice(0, 1)), ...jobs.flatMap((j) => j.models)])]
/** Room for a name and the line under it for every model, and a line for every job. */
export const wiringHeight = (jobs: Job[]) => 64 + Math.max((modelsOf(jobs).length - 1) * 42, (jobs.length - 1) * 26)
/** A model as the diagram names it: without its account, unless another one there has the same name. */
export function modelName(m: string, all: string[]): string {
  const short = (x: string) => x.replace(/^[a-z]+:/, '')
  return all.some((x) => x !== m && short(x) === short(m)) ? `${accountOf(m.split(':')[0])} ${short(m)}` : short(m)
}

/** Heights for a diagram `h` tall. Jobs with the same first model stand together and that model stands beside the
 *  middle of them, so no two first-choice lines cross. */
export function wiringRows(jobs: Job[], h: number) {
  const models = modelsOf(jobs)
  const top = 30
  const end = h - 34
  const rows = [...jobs].sort((a, b) => models.indexOf(a.models[0]) - models.indexOf(b.models[0]))
  const jobY = new Map(rows.map((j, i) => [j.job, rows.length < 2 ? (top + end) / 2 : top + (i * (end - top)) / (rows.length - 1)]))
  const ys = models.map((m) => {
    const mine = rows.filter((j) => j.models[0] === m).map((j) => jobY.get(j.job)!)
    return mine.length ? mine.reduce((a, b) => a + b, 0) / mine.length : end
  })
  // Two models never stand closer than their text needs: down past the one above, then up from the foot.
  for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + 42)
  for (let i = ys.length - 1; i >= 0; i--) ys[i] = Math.min(ys[i], i === ys.length - 1 ? end : ys[i + 1] - 42)
  return { rows, models, jobY: (j: string) => jobY.get(j)!, modelY: (m: string) => ys[models.indexOf(m)] }
}
