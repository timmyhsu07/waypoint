// Design gallery: each variant's customization (palette, density, contrast, motion...), with deliberate
// defaults and a reset. Saved per variant in this browser's localStorage, so the gallery's preview and the full
// view agree; `?fresh=1` ignores what was saved, for previews that start from the defaults.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

import { lookKey, type StyleId } from '../styles/styles'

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

/** Where a variant's values live. The gallery uses localStorage; the live app (StyleHost) uses settings rows. */
export type CustomStore = {
  /** The saved values for a variant (anything unknown is dropped against `defaults`). */
  load<T extends CustomValues>(variant: string, defaults: T): T
  /** Saves the values, or clears them (null: back to the defaults). */
  save(variant: string, values: CustomValues | null, defaults: CustomValues): void
  /** Watches for changes made elsewhere (another tab); returns the stop function. */
  watch?(variant: string, onChange: () => void): () => void
}

export const localStore: CustomStore = {
  load(variant, defaults) {
    if (freshFromUrl()) return defaults
    try {
      const raw = window.localStorage.getItem(KEY(variant))
      return raw ? mergeSaved(defaults, JSON.parse(raw)) : defaults
    } catch {
      return defaults
    }
  },
  save(variant, values) {
    if (freshFromUrl()) return
    try {
      if (values === null) window.localStorage.removeItem(KEY(variant))
      else window.localStorage.setItem(KEY(variant), JSON.stringify(values))
    } catch {
      // Storage can be off (private windows, some embeds); the settings then last until reload.
    }
  },
  watch(variant, onChange) {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY(variant)) onChange()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  },
}

export const CustomStoreContext = createContext<CustomStore>(localStore)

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

export type Customize<T> = { values: T; set: <K extends keyof T>(key: K, value: T[K]) => void; reset: () => void; isDefault: boolean }

/** `defaults` must be a module-level constant (it is a hook dependency). */
export function useCustomize<T extends CustomValues>(variant: string, defaults: T) {
  const store = useContext(CustomStoreContext)
  const [values, setValues] = useState<T>(() => store.load(variant, defaults))

  // Another tab or the gallery's preview changed this variant's settings.
  useEffect(() => store.watch?.(variant, () => setValues(store.load(variant, defaults))), [store, variant, defaults])

  const set = useCallback(
    <K extends keyof T>(key: K, value: T[K]) => {
      setValues((prev) => {
        const next = { ...prev, [key]: value }
        store.save(variant, isDefault(defaults, next) ? null : next, defaults)
        return next
      })
    },
    [store, variant, defaults],
  )

  const reset = useCallback(() => {
    setValues(defaults)
    store.save(variant, null, defaults)
  }, [store, variant, defaults])

  return { values, set, reset, isDefault: isDefault(defaults, values) }
}

/** Build 0.11: in the live app the theme belongs to the style settings (theme_<style>), not to a design's own rows. */
export function useThemed<T extends { theme: string }>(c: Customize<T>, theme?: string, onTheme?: (id: string) => void): Customize<T> {
  return useMemo(() => {
    if (theme === undefined || !onTheme) return c
    return {
      ...c,
      values: { ...c.values, theme },
      set: (key, value) => (key === 'theme' ? onTheme(String(value)) : c.set(key, value)),
    }
  }, [c, theme, onTheme])
}

/**
 * Build 0.10 (DEC4): values kept as settings rows look_<style>_<key>. `rows` is what getSettings returned
 * (read once, before the design shows); `write` saves one row. A key too long or odd for lookKey is kept for
 * the session only. The variant name does not matter: one style has one set of rows.
 */
export function settingsStore(
  style: StyleId,
  rows: Record<string, unknown>,
  write: (key: string, value: CustomValue) => void,
): CustomStore {
  const session: CustomValues = {}
  const rowKey = (k: string): string | null => {
    try {
      return lookKey(style, k)
    } catch {
      return null
    }
  }
  return {
    load(_variant, defaults) {
      const saved: Record<string, unknown> = {}
      for (const k of Object.keys(defaults)) {
        const rk = rowKey(k)
        if (rk && rk in rows) saved[k] = rows[rk]
        else if (k in session) saved[k] = session[k]
      }
      return mergeSaved(defaults, saved)
    },
    save(_variant, values, defaults) {
      const target = values ?? defaults
      for (const [k, v] of Object.entries(target)) {
        const rk = rowKey(k)
        if (!rk) {
          session[k] = v
          continue
        }
        const had = rk in rows
        if (had ? rows[rk] === v : v === defaults[k]) continue
        rows[rk] = v
        write(rk, v)
      }
    },
  }
}

export function useSettingsStore(
  style: StyleId,
  rows: Record<string, unknown>,
  write: (key: string, value: CustomValue) => void,
): CustomStore {
  return useMemo(() => settingsStore(style, rows, write), [style, rows, write])
}
