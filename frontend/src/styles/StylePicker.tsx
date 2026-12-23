import type { VariantProps } from '../gallery/types'
import { PICKS, STYLES } from './styles'
import './StylePicker.css'

type PickerProps = { style: NonNullable<VariantProps['style']>; theme: string }

/** A layout name restores its last theme. Every theme is also a direct shortcut across layouts. */
export function StylePicker({ style, theme }: PickerProps) {
  return (
    <div className="style-picker" role="group" aria-label="Style and theme">
      <div className="sp-heading">Style &amp; theme</div>
      {(style.gallery ? STYLES.filter((s) => s.id !== 'terminal') : PICKS).map(({ id, label, themes }) => (
        <div className="sp-group" key={id} role="group" aria-label={label}>
          <button
            type="button"
            className="sp-layout"
            aria-label={`Style: ${label}`}
            aria-pressed={style.id === id}
            title={`Use ${label} with its saved theme`}
            onClick={() => style.pick(id)}
          >
            {label}
            {id === style.id && <span aria-hidden="true">✓</span>}
          </button>
          <div className="sp-themes">
            {themes.map((t) => (
              <button
                key={t.id}
                type="button"
                className="sp-theme"
                aria-label={`Theme: ${t.label} (${label})`}
                aria-pressed={id === style.id && theme === t.id}
                onClick={() => style.pick(id, t.id)}
              >
                <span aria-hidden="true" data-swatch={t.id} />
                {t.label}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
