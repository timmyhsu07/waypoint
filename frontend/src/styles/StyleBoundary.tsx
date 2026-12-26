import { Component, type ReactNode } from 'react'
import type { VariantProps } from '../gallery/types'
import { StylePicker } from './StylePicker'
import { FRAME } from './styles'

type Props = {
  style: NonNullable<VariantProps['style']>
  theme: string
  retry?: () => void
  /** Page tools: the frame opened over a design. It names what failed and offers the way back to the design. */
  back?: () => void
  children: ReactNode
}

/** Keep navigation and draft state mounted outside a failed design, or outside the Mono frame. */
export class StyleBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    const { style, theme, retry, back } = this.props
    const frame = style.id === FRAME || !!back
    return (
      <section className="style-recovery">
        <h2 role="alert">{back ? 'Page tools' : style.label} couldn’t open</h2>
        <p>Try again or choose another style.</p>
        <button type="button" onClick={() => {
          retry?.()
          this.setState({ failed: false })
        }}>Retry</button>
        {back && <button type="button" onClick={back}>Back to {style.label}</button>}
        {!frame && <button type="button" onClick={() => style.pick(FRAME)}>Open Mono</button>}
        <StylePicker style={style} theme={theme} />
      </section>
    )
  }
}
