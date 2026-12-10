import { describe, expect, test } from "bun:test"
import { renderToStaticMarkup } from "react-dom/server"
import { RefreshCw } from "lucide-react"
import {
  getKeybindingsSubtitle,
  resolveChatBrowserNotificationPreferenceAfterPermission,
  resolveSettingsSectionId,
  SettingsSidebarHeading,
  shouldPreviewChatSoundChange,
  SkillsSection,
} from "./SettingsPage"
import { SettingsActionButton } from "./settings/shared"

describe("resolveSettingsSectionId", () => {
  test("accepts known settings sections", () => {
    expect(resolveSettingsSectionId("general")).toBe("general")
    expect(resolveSettingsSectionId("providers")).toBe("providers")
    expect(resolveSettingsSectionId("keybindings")).toBe("keybindings")
    expect(resolveSettingsSectionId("skills")).toBe("skills")
  })

  test("hides upstream sections", () => {
    expect(resolveSettingsSectionId("changelog")).toBeNull()
    expect(resolveSettingsSectionId("cloud")).toBeNull()
  })

  test("rejects unknown settings sections", () => {
    expect(resolveSettingsSectionId("page-1")).toBeNull()
    expect(resolveSettingsSectionId("page-2")).toBeNull()
    expect(resolveSettingsSectionId("page-3")).toBeNull()
    expect(resolveSettingsSectionId("nope")).toBeNull()
    expect(resolveSettingsSectionId(undefined)).toBeNull()
  })

  test("This Mac exists only in Kanna for Mac", () => {
    expect(resolveSettingsSectionId("mac")).toBeNull()
  })
})

describe("SkillsSection", () => {
  test("renders the installed-skills filter and empty state", () => {
    const html = renderToStaticMarkup(
      <SkillsSection
        state={{
          connectionStatus: "connected",
          socket: {
            command: async () => ({ skills: [] }),
          } as never,
        }}
      />
    )

    expect(html).toContain("No global skills installed yet")
    expect(html).toContain("Filter installed skills")
    expect(html).toContain("searchbox")
  })
})

describe("getKeybindingsSubtitle", () => {
  test("renders the active keybindings path", () => {
    expect(getKeybindingsSubtitle("~/.kanna-dev/keybindings.json")).toBe(
      "Edit global app shortcuts stored in ~/.kanna-dev/keybindings.json."
    )
  })
})

describe("shouldPreviewChatSoundChange", () => {
  test("previews only when the selected value actually changes", () => {
    expect(shouldPreviewChatSoundChange("always", "always")).toBe(false)
    expect(shouldPreviewChatSoundChange("always", "never")).toBe(true)
    expect(shouldPreviewChatSoundChange("never", "unfocused")).toBe(true)
    expect(shouldPreviewChatSoundChange("funk", "glass")).toBe(true)
  })
})

describe("resolveChatBrowserNotificationPreferenceAfterPermission", () => {
  test("keeps enabled browser notification preferences only after permission is granted", () => {
    expect(resolveChatBrowserNotificationPreferenceAfterPermission("always", "granted")).toBe("always")
    expect(resolveChatBrowserNotificationPreferenceAfterPermission("unfocused", "granted")).toBe("unfocused")
  })

  test("falls back to never when browser notifications cannot be used", () => {
    expect(resolveChatBrowserNotificationPreferenceAfterPermission("always", "denied")).toBe("never")
    expect(resolveChatBrowserNotificationPreferenceAfterPermission("unfocused", "unsupported")).toBe("never")
    expect(resolveChatBrowserNotificationPreferenceAfterPermission("always", "default")).toBe("never")
  })

  test("keeps never without requiring browser permission", () => {
    expect(resolveChatBrowserNotificationPreferenceAfterPermission("never", "denied")).toBe("never")
  })
})

describe("SettingsSidebarHeading", () => {
  const render = (sidebarCollapsed: boolean) => renderToStaticMarkup(
    <SettingsSidebarHeading sidebarCollapsed={sidebarCollapsed} onExpandSidebar={() => {}} />
  )

  test("with the sidebar collapsed, puts the expand controls above the heading, in its flow", () => {
    const html = render(true)
    expect(html).toContain('title="Expand sidebar"')
    expect(html.indexOf('title="Expand sidebar"')).toBeLessThan(html.indexOf(">Settings<"))
  })

  test("hides the expand controls in the Mac app, which pins its own toggle", () => {
    const html = render(true)
    const controls = html.slice(0, html.indexOf('title="Expand sidebar"'))
    expect(controls).toContain("mac-app:hidden")
  })

  test("pulls the controls out of the column's padding onto the open sidebar's logo", () => {
    const html = render(true)
    const controls = html.slice(0, html.indexOf('title="Expand sidebar"'))
    expect(controls).toContain("-mt-[17.5px]")
    expect(controls).toContain("-ml-1")
  })

  test("with the sidebar open, shows only the heading", () => {
    const html = render(false)
    expect(html).not.toContain("Expand sidebar")
    expect(html).toContain(">Settings<")
  })
})

describe("SettingsActionButton", () => {
  test("renders the label and icon as plain text, with no box", () => {
    const html = renderToStaticMarkup(
      <SettingsActionButton icon={<RefreshCw />}>
        Check for updates
      </SettingsActionButton>
    )

    expect(html).toContain("Check for updates")
    expect(html).toContain("lucide-refresh-cw")
    expect(html).toContain("text-foreground")
    expect(html).not.toContain("border")
    expect(html).not.toContain("bg-")
  })

  test("tints the prominent action with the brand colour", () => {
    const html = renderToStaticMarkup(
      <SettingsActionButton prominent>
        Update
      </SettingsActionButton>
    )

    expect(html).toContain("Update")
    expect(html).toContain("text-logo")
  })
})
