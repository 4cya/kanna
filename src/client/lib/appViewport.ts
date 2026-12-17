/**
 * Returning to the installed PWA after opening an external link
 * (`target="_blank"`) can leave the whole app shell shifted down.
 *
 * The shell is a fixed-height, `overflow: hidden` page: the document itself
 * must never scroll, only inner regions (the transcript, the sidebar) do.
 * Mobile browsers nevertheless restore a document/visual-viewport scroll
 * offset when a page comes back from the back-forward cache or from a
 * background tab — the offset that was live when the external page took
 * over, or while the browser chrome was collapsing. With nothing scrolling
 * the document back to the origin, that stale offset stays as a permanent
 * downward shift of the UI.
 *
 * `resetAppViewport` puts the document back at the origin, but only when an
 * offset is actually present, and never while the user is pinch-zoomed
 * (scale !== 1), so a return can not fight an ongoing gesture.
 */

export interface AppViewportScrollTarget {
  scrollTop: number
  scrollLeft: number
}

export interface AppViewportDocument {
  documentElement: AppViewportScrollTarget
  body: AppViewportScrollTarget | null
}

export interface AppViewportWindow {
  scrollTo(x: number, y: number): void
  visualViewport?: {
    offsetTop: number
    offsetLeft: number
    scale: number
  } | null
}

export function needsAppViewportReset(doc: AppViewportDocument, win: AppViewportWindow): boolean {
  if (doc.documentElement.scrollTop !== 0 || doc.documentElement.scrollLeft !== 0) return true
  if (doc.body && (doc.body.scrollTop !== 0 || doc.body.scrollLeft !== 0)) return true
  const viewport = win.visualViewport
  return Boolean(viewport && viewport.scale === 1 && (viewport.offsetTop !== 0 || viewport.offsetLeft !== 0))
}

/** Returns true when a stale offset was found and cleared. */
export function resetAppViewport(doc: AppViewportDocument, win: AppViewportWindow): boolean {
  if (!needsAppViewportReset(doc, win)) return false
  doc.documentElement.scrollTop = 0
  doc.documentElement.scrollLeft = 0
  if (doc.body) {
    doc.body.scrollTop = 0
    doc.body.scrollLeft = 0
  }
  win.scrollTo(0, 0)
  return true
}
