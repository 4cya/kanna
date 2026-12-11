import { describe, expect, test } from "bun:test"
import {
  buildFontStack,
  normalizeTerminalFontSize,
  resolveCodeFontStack,
  resolveTerminalFontStack,
  resolveUiFontStack,
  sanitizeFontFamilyName,
} from "./deviceFontsStore"

describe("sanitizeFontFamilyName", () => {
  test("trims and collapses whitespace", () => {
    expect(sanitizeFontFamilyName("  Noto   Sans SC ")).toBe("Noto Sans SC")
  })

  test("strips one pair of surrounding quotes so CSS pastes work", () => {
    expect(sanitizeFontFamilyName('"JetBrains Mono"')).toBe("JetBrains Mono")
    expect(sanitizeFontFamilyName("'OpenMono'")).toBe("OpenMono")
  })

  test("drops values that would end a CSS declaration", () => {
    expect(sanitizeFontFamilyName('x"; color: red')).toBe("")
    expect(sanitizeFontFamilyName("a; background: url(x)")).toBe("")
    expect(sanitizeFontFamilyName("a{b}")).toBe("")
    expect(sanitizeFontFamilyName("a'b")).toBe("")
    expect(sanitizeFontFamilyName("x !important")).toBe("x !important")
  })

  test("replaces control characters instead of passing them through", () => {
    expect(sanitizeFontFamilyName("a\u0000b")).toBe("a b")
  })

  test("drops implausibly long values", () => {
    expect(sanitizeFontFamilyName("a".repeat(81))).toBe("")
  })
})

describe("reserved names never reach a stack", () => {
  test("CSS-wide keywords are dropped, since they invalidate the whole list", () => {
    expect(buildFontStack("inherit, Inter", "Body, sans-serif")).toBe("Inter, Body, sans-serif")
    expect(buildFontStack("initial", "Body, sans-serif")).toBe("Body, sans-serif")
    expect(buildFontStack("monospace", "Body, sans-serif")).toBe("Body, sans-serif")
  })
})

describe("buildFontStack", () => {
  test("quotes multi-word families and keeps single-word ones bare", () => {
    expect(buildFontStack("Inter, Noto Sans SC", "Body, sans-serif")).toBe(
      'Inter, "Noto Sans SC", Body, sans-serif'
    )
  })

  test("drops unsafe entries instead of emitting them", () => {
    expect(buildFontStack('evil"; x, Inter', "Body, sans-serif")).toBe("Inter, Body, sans-serif")
  })

  test("falls back to the defaults when nothing survives", () => {
    expect(buildFontStack("", "Body, sans-serif")).toBe("Body, sans-serif")
    expect(buildFontStack("  , ,", "Body, sans-serif")).toBe("Body, sans-serif")
  })
})

describe("resolved stacks keep the built-ins as the floor", () => {
  test("UI stack", () => {
    expect(resolveUiFontStack("")).toContain('"Body"')
    expect(resolveUiFontStack("Inter")).toStartWith("Inter, ")
  })

  test("code stack", () => {
    expect(resolveCodeFontStack("")).toContain('"Roboto Mono"')
    expect(resolveCodeFontStack("OpenMono")).toStartWith("OpenMono, ")
  })

  test("terminal stack", () => {
    expect(resolveTerminalFontStack("")).toContain("ui-monospace")
    expect(resolveTerminalFontStack("Cascadia Code")).toStartWith('"Cascadia Code", ')
  })
})

describe("normalizeTerminalFontSize", () => {
  test("clamps to the supported range", () => {
    expect(normalizeTerminalFontSize(4)).toBe(10)
    expect(normalizeTerminalFontSize(40)).toBe(20)
    expect(normalizeTerminalFontSize(13.6)).toBe(14)
  })

  test("falls back to the default for non-numbers", () => {
    expect(normalizeTerminalFontSize("nope")).toBe(13)
    expect(normalizeTerminalFontSize(undefined)).toBe(13)
    expect(normalizeTerminalFontSize(null)).toBe(13)
    expect(normalizeTerminalFontSize("")).toBe(13)
    expect(normalizeTerminalFontSize(true)).toBe(13)
  })
})
