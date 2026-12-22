// Topographic: Models looks out from a high pass over the far ranges. The ground holds the five accounts as a
// row of stations (each with Test), each job's models in the order they are tried, the daily token cap
// against today's tokens and the last 14 days, the cooldowns and the run log.

import type { Demo } from '../../useDemo'
import { LandSil, Place, PlateHead } from './place'
import { Sec } from './parts'
import { BAND } from './frames'
import type { Look } from './spatial'
import { TokenRidge } from './tokens'
import { ModelsRequirements } from './requirements-ui'

export function ModelsScreen({ d, compact, look }: { d: Demo; compact: boolean; look: Look }) {
  const cap = d.state.capK
  const { accounts: ACCOUNTS, cooldowns: COOLDOWNS, runs: RUNS, tokens14d: TOKENS_14D, tokensTodayK: TOKENS_TODAY_K } = d.state.data
  const share = cap > 0 ? TOKENS_TODAY_K / cap : 0
  return (
    <Place
      id="models"
      compact={compact}
      look={look}
      band={BAND.models}
      silH={compact ? 64 : 88}
      plate={<PlateHead title="Models" sub={`Code first, models last. ${TOKENS_TODAY_K}K tokens today of a ${cap}K cap. Every call goes through the router.`} />}
      sil={(w, topo) => <LandSil id="tp-mod" p={look.palette} a={[4, 47]} b={[56, 44]} w={w} h={compact ? 64 : 88} topo={topo} maxPx={14} />}
    >
      <Sec title="Accounts" aside="Tried in the order each job lists them" className="tp-accounts-sec" id="tp-acc-h">
        <ul className="tp-stations">
          {ACCOUNTS.map((a) => (
            <li key={a.name} className={a.connected ? 'is-on' : undefined}>
              <p className="tp-station-name">{a.name}</p>
              <p className="tp-mono tp-ink2 tp-station-via">{a.via}</p>
              <p className="tp-conn">
                <span className="tp-sq" aria-hidden="true" />
                {a.connected ? 'Connected' : 'Not connected'}
              </p>
              <p className="tp-ink2 tp-station-note">{a.note}</p>
              <button type="button" className="tp-btn tp-btn-quiet tp-btn-sm" onClick={() => d.testAccount(a.name)}>
                Test
              </button>
            </li>
          ))}
        </ul>
      </Sec>
      <div className="tp-cols tp-models-cols">
        <Sec title="Models per job" aside="Click the first to change it" id="tp-jobs-h">
          <ul className="tp-list">
            {d.view.jobs.filter((_, i) => d.live || i !== 1).map((j) => (
              <li key={j.job} className="tp-line tp-job">
                <span className="tp-line-main">{j.job}</span>
                <span className="tp-chain">
                  <button type="button" className="tp-btn tp-btn-quiet tp-btn-sm" onClick={() => d.cycleModel(j.job)} aria-label={`${j.job}: ${j.model} first. Change it`}>
                    {j.model}
                  </button>
                  {j.models
                    .filter((m) => m !== j.model)
                    .slice(0, 1)
                    .map((m) => (
                      <span key={m} className="tp-ink2">
                        then {m}
                      </span>
                    ))}
                  <span className="tp-ink2 tp-block">Fallback: {j.fallback}</span>
                </span>
              </li>
            ))}
          </ul>
        </Sec>
        <Sec title="Daily token cap" aside={`${Math.round(share * 1000) / 10}% used`} id="tp-cap-h">
          <div className="tp-cap">
            <p className="tp-big tp-mono">{cap}K</p>
            <div className="tp-actions">
              <button type="button" className="tp-btn tp-btn-quiet tp-btn-sm" onClick={d.capDown} aria-label="Lower the cap by 10K">
                -10K
              </button>
              <button type="button" className="tp-btn tp-btn-quiet tp-btn-sm" onClick={d.capUp} aria-label="Raise the cap by 10K">
                +10K
              </button>
            </div>
          </div>
          <div className="tp-meter" role="meter" aria-valuemin={0} aria-valuemax={cap} aria-valuenow={TOKENS_TODAY_K} aria-label="Tokens today against the cap">
            <span style={{ width: `${Math.min(100, share * 100)}%` }} />
          </div>
          <p className="tp-ink2 tp-gap-sm">{TOKENS_TODAY_K}K today. Calls stop at the cap until midnight.</p>
          <TokenRidge values={TOKENS_14D} capK={cap} />
        </Sec>
        <div className="tp-col-stack">
          <Sec title="Cooldowns" id="tp-cool-h">
            <ul className="tp-list">
              {COOLDOWNS.map((c) => (
                <li key={c.via} className="tp-line">
                  <span className="tp-line-main">
                    {c.via}
                    <span className="tp-ink2 tp-block">{c.why}</span>
                  </span>
                  <span className="tp-mono tp-ink2">until {c.until}</span>
                </li>
              ))}
            </ul>
          </Sec>
          <Sec title="Run log" id="tp-runs-h">
            <ul className="tp-list">
              {RUNS.filter((_, i) => d.live || i !== 2).map((r, i) => (
                <li key={i} className="tp-line">
                  <span className="tp-line-main">
                    {r.job}
                    <span className="tp-ink2 tp-block">
                      {r.time}, {r.via}
                    </span>
                  </span>
                  <span className="tp-mono tp-ink2">{r.tokens}</span>
                </li>
              ))}
            </ul>
          </Sec>
        </div>
      </div>
      <ModelsRequirements d={d} />
    </Place>
  )
}
