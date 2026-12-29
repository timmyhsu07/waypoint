import type { StyleId } from './styles'

export const loaders = {
  code_editor: () => import('../gallery/variants/code-editor/index'),
  wireframe: () => import('../gallery/variants/phosphor-terminal/index'),
  exchange: () => import('../gallery/variants/exchange/index'),
  contour: () => import('../gallery/variants/contour/index'),
}
/** Warm the next local bundle without mounting its canvas or fetching data. */
export function warmDesign(style: StyleId) {
  if (style !== 'terminal') void loaders[style]().catch(() => {})
}
