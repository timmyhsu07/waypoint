import { Component, type ReactNode } from 'react'
import type { VariantProps } from '../gallery/types'
import { StylePicker } from './StylePicker'
import { FRAME } from './styles'

type Props = {
  style: NonNullable<VariantProps['style']>
  theme: string
  retry: () => void
  children: ReactNode
}

/** Keep navigation and draft state mounted outside a failed design. */
export class StyleBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    const { style, theme, retry } = this.props
    return (
      <section className="style-recovery">
        <h2 role="alert">{style.label} couldn’t open</h2>
        <p>Try again or choose another style.</p>
        <button type="button" onClick={() => {
          retry()
          this.setState({ failed: false })
        }}>Retry</button>
        <button type="button" onClick={() => style.pick(FRAME)}>Open Mono</button>
        <StylePicker style={style} theme={theme} />
      </section>
    )
  }
}
