import { create } from "zustand"
import { DEVICE_FONTS_STORAGE_KEY } from "../lib/storageKeys"

/**
 * Fonts installed on this device, chosen by the user in Settings. Kept in
 * this browser only: a font name that resolves on Windows may not exist on
 * macOS or a phone, so the server must not carry it between devices.
 *
 * Each value is a whole CSS font-family stack. Empty means the built-in
 * stack from index.css / TerminalPane. The builders below always append
 * those defaults, so a typo'd name falls through instead of leaving text
 * unstyled.
 */

export const DEFAULT_UI_FONT_STACK = `"Body", "Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif`
export const DEFAULT_CODE_FONT_STACK = `"Roboto Mono", ui-monospace, "Noto Sans Mono CJK SC", "Sarasa Mono SC", "Microsoft YaHei Mono", monospace`
export const DEFAULT_TERMINAL_FONT_STACK = `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Noto Sans Mono CJK SC", "Sarasa Mono SC", monospace`
export const DEFAULT_TERMINAL_FONT_SIZE = 13
export const MIN_TERMINAL_FONT_SIZE = 10
export const MAX_TERMINAL_FONT_SIZE = 20

export interface DeviceFonts {
  /** Extra font families prepended to the built-in UI stack. */
  ui: string
  /** Extra font families prepended to the built-in code stack. */
  code: string
  /** Extra font families prepended to the built-in terminal stack. */
  terminal: string
  terminalSize: number
}

const EMPTY_FONTS: DeviceFonts = {
  ui: "",
  code: "",
  terminal: "",
  terminalSize: DEFAULT_TERMINAL_FONT_SIZE,
}

/**
 * One comma segment of a pasted CSS font value. One pair of surrounding
 * quotes is stripped (so `"JetBrains Mono", monospace` pastes cleanly), then
 * control characters and anything that would end a declaration — quotes,
 * semicolons, braces — is dropped. The value only ever goes into CSS
 * variables and xterm options, never into markup.
 */
export function sanitizeFontFamilyName(value: string): string {
  let trimmed = value.trim()
  if (
    trimmed.length >= 2
    && ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    trimmed = trimmed.slice(1, -1)
  }
  trimmed = trimmed.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim()
  if (!trimmed) return ""
  if (/["';{}<>()[\]\\/]/.test(trimmed)) return ""
  if (trimmed.length > 80) return ""
  return trimmed
}

// CSS-wide keywords invalidate the whole declaration when they appear in a
// list, and generic families are already in the default stacks.
const RESERVED_FONT_NAMES = new Set([
  "inherit", "initial", "unset", "revert", "revert-layer", "default",
  "serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui",
  "ui-serif", "ui-sans-serif", "ui-monospace", "ui-rounded", "emoji", "math", "fangsong",
])

function quoteFontFamily(name: string): string {
  if (RESERVED_FONT_NAMES.has(name.toLowerCase())) return ""
  return /^-?[A-Za-z_][A-Za-z0-9_-]*$/.test(name) ? name : `"${name}"`
}

const MAX_FONT_FAMILIES = 8

/** `custom, custom, <defaults>` — custom entries first, defaults as the floor. */
export function buildFontStack(custom: string, defaults: string): string {
  const extra = custom
    .split(",")
    .map((part) => sanitizeFontFamilyName(part))
    .filter(Boolean)
    .map(quoteFontFamily)
    .filter(Boolean)
    .slice(0, MAX_FONT_FAMILIES)
  return extra.length > 0 ? `${extra.join(", ")}, ${defaults}` : defaults
}

export function resolveUiFontStack(custom: string): string {
  return buildFontStack(custom, DEFAULT_UI_FONT_STACK)
}

export function resolveCodeFontStack(custom: string): string {
  return buildFontStack(custom, DEFAULT_CODE_FONT_STACK)
}

export function resolveTerminalFontStack(custom: string): string {
  return buildFontStack(custom, DEFAULT_TERMINAL_FONT_STACK)
}

export function normalizeTerminalFontSize(value: unknown): number {
  const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN
  if (!Number.isFinite(parsed)) return DEFAULT_TERMINAL_FONT_SIZE
  return Math.min(MAX_TERMINAL_FONT_SIZE, Math.max(MIN_TERMINAL_FONT_SIZE, Math.round(parsed)))
}

function normalizeFontStackInput(value: string): string {
  return value
    .split(",")
    .map((part) => sanitizeFontFamilyName(part))
    .filter(Boolean)
    .slice(0, MAX_FONT_FAMILIES)
    .join(", ")
}

interface DeviceFontsState extends DeviceFonts {
  setUiFont: (value: string) => void
  setCodeFont: (value: string) => void
  setTerminalFont: (value: string) => void
  setTerminalSize: (value: number) => void
  resetFonts: () => void
}

function readStoredFonts(): DeviceFonts {
  if (typeof window === "undefined") return EMPTY_FONTS
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(DEVICE_FONTS_STORAGE_KEY) ?? "null")
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return EMPTY_FONTS
    const record = parsed as Record<string, unknown>
    return {
      ui: typeof record.ui === "string" ? normalizeFontStackInput(record.ui) : "",
      code: typeof record.code === "string" ? normalizeFontStackInput(record.code) : "",
      terminal: typeof record.terminal === "string" ? normalizeFontStackInput(record.terminal) : "",
      terminalSize: normalizeTerminalFontSize(record.terminalSize),
    }
  } catch {
    return EMPTY_FONTS
  }
}

function persistFonts(fonts: DeviceFonts) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(DEVICE_FONTS_STORAGE_KEY, JSON.stringify(fonts))
  } catch {
    // Private mode or quota: the choice lasts for this session only.
  }
}

/** Writes the resolved stacks onto :root so index.css can consume them. */
export function applyDeviceFonts(fonts: Pick<DeviceFonts, "ui" | "code">) {
  if (typeof document === "undefined") return
  const root = document.documentElement.style
  root.setProperty("--kanna-ui-font", resolveUiFontStack(fonts.ui))
  root.setProperty("--kanna-code-font", resolveCodeFontStack(fonts.code))
}

export const useDeviceFontsStore = create<DeviceFontsState>()((set, get) => {
  const update = (patch: Partial<DeviceFonts>) => {
    const next: DeviceFonts = { ...get(), ...patch }
    persistFonts(next)
    applyDeviceFonts(next)
    set(next)
  }
  return {
    ...readStoredFonts(),
    setUiFont: (value) => update({ ui: normalizeFontStackInput(value) }),
    setCodeFont: (value) => update({ code: normalizeFontStackInput(value) }),
    setTerminalFont: (value) => update({ terminal: normalizeFontStackInput(value) }),
    setTerminalSize: (value) => update({ terminalSize: normalizeTerminalFontSize(value) }),
    resetFonts: () => update({ ...EMPTY_FONTS }),
  }
})
