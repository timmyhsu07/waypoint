import type { StyleId } from './styles'

export const loaders = {
  code_editor: () => import('../gallery/variants/code-editor/index'),
  abstract: () => import('../gallery/variants/abstract-dark/index'),
  contour: () => import('../gallery/variants/contour/index'),
}
/** Warm the next local bundle without mounting its canvas or fetching data. */
export function warmDesign(style: StyleId) {
  void loaders[style]().catch(() => {})
}
