import type { StyleId } from './styles'

export const loaders = {
  code_editor: () => import('../gallery/variants/code-editor/index'),
  topographic: () => import('../gallery/variants/topographic/index'),
  abstract: () => import('../gallery/variants/abstract-dark/index'),
  contour: () => import('../gallery/variants/contour/index'),
}
/** Warm the next local bundle without mounting its canvas or fetching data. */
export function warmDesign(style: StyleId) {
  if (style !== 'terminal') void loaders[style]().catch(() => {})
}
