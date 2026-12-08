import './canvas.css'

type Props = { percent: number; onZoomIn: () => void; onZoomOut: () => void; onFit: () => void }

export function CanvasControls({ percent, onZoomIn, onZoomOut, onFit }: Props) {
  return (
    <div className="canvas-controls" onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" aria-label="Zoom out" onClick={onZoomOut}>
        [-]
      </button>
      <span className="canvas-percent">{percent}%</span>
      <button type="button" aria-label="Zoom in" onClick={onZoomIn}>
        [+]
      </button>
      <button type="button" aria-label="Fit" onClick={onFit}>
        [FIT]
      </button>
    </div>
  )
}
