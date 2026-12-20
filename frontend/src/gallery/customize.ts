// Design gallery: each variant's customization (palette, density, contrast, motion...), with deliberate
// defaults and a reset. Saved per variant in this browser's localStorage, so the gallery's preview and the full
// view agree; `?fresh=1` ignores what was saved, for previews that start from the defaults.

import { useCallback, useEffect, useState } from 'react'

export type CustomValue = string | number | boolean
export type CustomValues = Record<string, CustomValue>

const KEY = (variant: string) => `waypoint.gallery.${variant}`

function freshFromUrl(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('fresh') === '1'
  } catch {
    return false
  }
}

/** Saved values that still match the defaults' keys and types; anything else falls back to the default. */
export function mergeSaved<T extends CustomValues>(defaults: T, saved: unknown): T {
  if (!saved || typeof saved !== 'object') return defaults
  const out: CustomValues = { ...defaults }
  for (const [k, v] of Object.entries(saved as Record<string, unknown>)) {
    if (k in defaults && typeof v === typeof defaults[k]) out[k] = v as CustomValue
  }
  return out as T
}

function load<T extends CustomValues>(variant: string, defaults: T): T {
  if (freshFromUrl()) return defaults
  try {
    const raw = window.localStorage.getItem(KEY(variant))
    return raw ? mergeSaved(defaults, JSON.parse(raw)) : defaults
  } catch {
    return defaults
  }
}

function save(variant: string, values: CustomValues | null) {
  if (freshFromUrl()) return
  try {
    if (values === null) window.localStorage.removeItem(KEY(variant))
    else window.localStorage.setItem(KEY(variant), JSON.stringify(values))
  } catch {
    // Storage can be off (private windows, some embeds); the settings then last until reload.
  }
}

export function isDefault(defaults: CustomValues, values: CustomValues): boolean {
  return Object.keys(defaults).every((k) => defaults[k] === values[k])
}

/** True when the variant has saved settings that differ from its defaults (the gallery marks the tile). */
export function hasSavedSettings(variant: string): boolean {
  try {
    return window.localStorage.getItem(KEY(variant)) !== null
  } catch {
    return false
  }
}

export function clearSavedSettings(variant: string) {
  try {
    window.localStorage.removeItem(KEY(variant))
  } catch {
    // Nothing saved to clear.
  }
}

/** `defaults` must be a module-level constant (it is a hook dependency). */
export function useCustomize<T extends CustomValues>(variant: string, defaults: T) {
  const [values, setValues] = useState<T>(() => load(variant, defaults))

  // Another tab or the gallery's preview changed this variant's settings.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY(variant)) setValues(load(variant, defaults))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [variant, defaults])

  const set = useCallback(
    <K extends keyof T>(key: K, value: T[K]) => {
      setValues((prev) => {
        const next = { ...prev, [key]: value }
        save(variant, isDefault(defaults, next) ? null : next)
        return next
      })
    },
    [variant, defaults],
  )

  const reset = useCallback(() => {
    setValues(defaults)
    save(variant, null)
  }, [variant, defaults])

  return { values, set, reset, isDefault: isDefault(defaults, values) }
}
