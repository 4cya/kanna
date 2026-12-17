import { describe, expect, test } from "bun:test"
import { needsAppViewportReset, resetAppViewport, type AppViewportDocument, type AppViewportWindow } from "./appViewport"

function fakeDoc(scrollTop = 0, scrollLeft = 0, bodyScrollTop = 0): AppViewportDocument {
  return {
    documentElement: { scrollTop, scrollLeft },
    body: { scrollTop: bodyScrollTop, scrollLeft: 0 },
  }
}

function fakeWindow(visualViewport?: AppViewportWindow["visualViewport"]) {
  const calls: Array<[number, number]> = []
  const win: AppViewportWindow = {
    visualViewport,
    scrollTo(x, y) {
      calls.push([x, y])
    },
  }
  return { win, calls }
}

describe("app viewport reset", () => {
  test("is a no-op when the document sits at the origin", () => {
    const { win, calls } = fakeWindow({ offsetTop: 0, offsetLeft: 0, scale: 1 })
    expect(needsAppViewportReset(fakeDoc(), win)).toBe(false)
    expect(resetAppViewport(fakeDoc(), win)).toBe(false)
    expect(calls).toEqual([])
  })

  test("clears a restored document scroll offset (bfcache return)", () => {
    const doc = fakeDoc(47, 0, 47)
    const { win, calls } = fakeWindow({ offsetTop: 0, offsetLeft: 0, scale: 1 })
    expect(resetAppViewport(doc, win)).toBe(true)
    expect(doc.documentElement).toEqual({ scrollTop: 0, scrollLeft: 0 })
    expect(doc.body).toEqual({ scrollTop: 0, scrollLeft: 0 })
    expect(calls).toEqual([[0, 0]])
  })

  test("clears a stale visual-viewport offset at scale 1", () => {
    const { win, calls } = fakeWindow({ offsetTop: 47, offsetLeft: 0, scale: 1 })
    expect(resetAppViewport(fakeDoc(), win)).toBe(true)
    expect(calls).toEqual([[0, 0]])
  })

  test("does not fight a pinch zoom (scale !== 1)", () => {
    const { win, calls } = fakeWindow({ offsetTop: 47, offsetLeft: 0, scale: 1.5 })
    expect(needsAppViewportReset(fakeDoc(), win)).toBe(false)
    expect(resetAppViewport(fakeDoc(), win)).toBe(false)
    expect(calls).toEqual([])
  })

  test("tolerates a missing visualViewport and a null body", () => {
    const doc: AppViewportDocument = { documentElement: { scrollTop: 12, scrollLeft: 0 }, body: null }
    const { win, calls } = fakeWindow(undefined)
    expect(resetAppViewport(doc, win)).toBe(true)
    expect(doc.documentElement.scrollTop).toBe(0)
    expect(calls).toEqual([[0, 0]])
  })
})
