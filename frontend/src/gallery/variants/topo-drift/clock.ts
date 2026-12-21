// Topo drift: the sample's fixed moment. The demo's view has no current time or date yet (asked for in the
// result's questions), so this one file reads it from sample.ts until the view carries it.

import { NOW } from '../../sample'

export const CLOCK = { hour: NOW.hour, time: NOW.time, date: NOW.dateLong, week: NOW.weekLabel }
