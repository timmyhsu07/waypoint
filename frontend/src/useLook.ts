import { useCallback, useEffect, useState } from 'react'
import { getSettings, putSetting } from './api'
import { DEFAULT_LOOK, LOOK_KEYS, lookFrom, type Look } from './control'

/**
 * O12: the look Control [+] sets, read from the settings once and saved field by field as it changes. `reload`
 * reads it again (the popup may have picked another theme since the window loaded).
 */
export function useLook(): {
  look: Look
  change: (patch: Partial<Look>) => void
  reset: () => void
  reload: () => void
} {
  const [look, setLook] = useState<Look>(DEFAULT_LOOK)

  const reload = useCallback(() => {
    getSettings()
      .then((s) => setLook(lookFrom(s)))
      .catch(() => {})
  }, [])

  useEffect(reload, [reload])

  const save = useCallback((patch: Partial<Look>) => {
    for (const key of Object.keys(patch) as (keyof Look)[]) {
      putSetting(LOOK_KEYS[key], patch[key]).catch(() => {})
    }
  }, [])

  const change = useCallback(
    (patch: Partial<Look>) => {
      setLook((prev) => ({ ...prev, ...patch }))
      save(patch)
    },
    [save],
  )

  const reset = useCallback(() => {
    setLook(DEFAULT_LOOK)
    save(DEFAULT_LOOK)
  }, [save])

  return { look, change, reset, reload }
}
