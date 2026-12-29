import { startTransition, useCallback, useEffect, useState } from 'react'
import { getSettings, putSetting } from '../api'
import { FRAME, themeIds, STYLE_KEY, styleFrom, themeKey, defaultTheme, STYLES, type StyleId } from './styles'

export type SaveView = { show: boolean; retrying: boolean }

/**
 * 0.12: the latest value per settings key that failed to save, kept for the session. Only a key's newest request
 * counts, so an older one that settles late changes nothing. Dismiss hides the notice but keeps the values.
 */
export function createSaves(put: (key: string, value: unknown) => Promise<void>) {
  const latest = new Map<string, { value: unknown }>()
  const failed = new Set<string>()
  const listeners = new Set<() => void>()
  let hidden = false
  let retrying = false
  let view: SaveView = { show: false, retrying }
  const update = () => {
    const show = !hidden && failed.size > 0
    if (show === view.show && retrying === view.retrying) return
    view = { show, retrying }
    listeners.forEach((l) => l())
  }
  const save = (key: string, value: unknown): Promise<void> => {
    const sent = { value }
    latest.set(key, sent)
    return put(key, value).then(
      () => {
        if (latest.get(key) !== sent) return
        failed.delete(key)
        update()
      },
      () => {
        if (latest.get(key) !== sent) return
        failed.add(key)
        hidden = false
        update()
      },
    )
  }
  return {
    save,
    retry() {
      if (retrying || failed.size === 0) return
      retrying = true
      update()
      void Promise.all([...failed].map((key) => save(key, latest.get(key)!.value))).then(() => {
        retrying = false
        update()
      })
    },
    dismiss() {
      hidden = true
      update()
    },
    /** What is applied on screen but not saved. */
    unsaved: (): Record<string, unknown> => Object.fromEntries([...failed].map((key) => [key, latest.get(key)!.value])),
    view: () => view,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}
export type Saves = ReturnType<typeof createSaves>

/** The style and its theme, read from the settings once and saved as they change. */
export function useStyle() {
  const [style, setStyleState] = useState<StyleId>(FRAME)
  /** The settings were read, or could not be: until then `style` is only the first guess. */
  const [known, setKnown] = useState(false)
  const [customRows, setCustomRows] = useState<Record<string, unknown>>({})
  const [themes, setThemes] = useState<Record<StyleId, string>>(
    () => Object.fromEntries(STYLES.map((s) => [s.id, defaultTheme(s.id)])) as Record<StyleId, string>,
  )

  const [saves] = useState(() => createSaves((key, value) => putSetting(key, value)))

  /** Answers with the style now saved, or null when the settings could not be read. */
  const reload = useCallback((): Promise<StyleId | null> => {
    return getSettings()
      .then((loaded) => {
        // A value that failed to save stays applied over what the server still has.
        const s: Record<string, unknown> = { ...loaded, ...saves.unsaved() }
        const r = styleFrom(s)
        startTransition(() => {
          setCustomRows(s)
          setStyleState(r.style)
          setThemes(r.themes)
          setKnown(true)
        })
        return r.style
      })
      .catch(() => (setKnown(true), null))
  }, [saves])

  useEffect(() => void reload(), [reload])

  const setStyle = useCallback((id: StyleId, theme?: string) => {
    const valid = theme !== undefined && themeIds(id).includes(theme)
    startTransition(() => {
      setStyleState(id)
      if (valid) setThemes(prev => ({ ...prev, [id]: theme }))
    })
    if (valid) void saves.save(themeKey(id), theme)
    if (id !== style) void saves.save(STYLE_KEY, id)
  }, [saves, style])

  const setTheme = useCallback((theme: string) => setStyle(style, theme), [setStyle, style])
  return { style, known, theme: themes[style], customRows, reload, setStyle, setTheme, saves }
}
