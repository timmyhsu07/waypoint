// V7-N2: where a workspace's notes live. Its page is workspaces/<slug>.md (Waypoint keeps its to do list there,
// I4) and its other notes sit under workspaces/<slug>/. The slug is the name in lowercase, anything but a-z and
// 0-9 turned into -, so Academic is academic and RealTorch is realtorch. backend/waypoint/todo_pages.py matches.

export const WORKSPACES_DIR = 'workspaces'
/** A page name is at most 60 characters, so the slug leaves room for .md (as the backend's MAX_NAME). */
const MAX_SLUG = 57

export function workspaceSlug(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG)
    .replace(/-+$/, '')
  return slug || 'workspace'
}

/** The workspace's own page. */
export function workspacePage(name: string): string {
  return `${WORKSPACES_DIR}/${workspaceSlug(name)}.md`
}

/** The folder for its other notes. */
export function workspaceDir(name: string): string {
  return `${WORKSPACES_DIR}/${workspaceSlug(name)}`
}

/** Whether a note belongs to the workspace: its page or anything under its folder. */
export function inWorkspace(path: string, name: string): boolean {
  return path === workspacePage(name) || path.startsWith(`${workspaceDir(name)}/`)
}

/** The workspace slug a note path belongs to, or null. */
export function workspaceOf(path: string): string | null {
  const m = /^workspaces\/([a-z0-9-]+)(?:\.md$|\/)/.exec(path)
  return m ? m[1] : null
}
