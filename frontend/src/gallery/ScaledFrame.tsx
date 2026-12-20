// Design gallery: a variant in an iframe at its design size (1440 x 900 by default), scaled to fit the box it
// sits in. Every preview uses the same size, so the directions compare like for like; an iframe keeps each
// variant's styles and keys to itself.

import { useEffect, useRef, useState } from 'react'

/** Every preview's design size. */
const DESIGN = { w: 1440, h: 900 }

type Props = {
  src: string
  title: string
  /** Off for previews (the tile is the link); on for side-by-side compare. */
  interactive: boolean
  w?: number
  h?: number
  /** Lazy for the grid; eager when the frame is the page's main content. */
  lazy?: boolean
}

export default function ScaledFrame({ src, title, interactive, w = DESIGN.w, h = DESIGN.h, lazy = true }: Props) {
  const box = useRef<HTMLDivElement | null>(null)
  const [scale, setScale] = useState(0)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const fit = () => setScale(el.clientWidth / w)
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [w])

  return (
    <div ref={box} className="g-frame" style={{ aspectRatio: `${w} / ${h}` }}>
      {scale > 0 && (
        <iframe
          title={title}
          src={src}
          loading={lazy ? 'lazy' : 'eager'}
          tabIndex={interactive ? 0 : -1}
          aria-hidden={interactive ? undefined : true}
          style={{
            width: w,
            height: h,
            transform: `scale(${scale})`,
            pointerEvents: interactive ? 'auto' : 'none',
          }}
        />
      )}
    </div>
  )
}
