import { afterEach, describe, expect, test } from "bun:test"
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import type { TranscriptEntry } from "../shared/types"
import { writeStandaloneTranscriptExport } from "./standalone-export"

const tempDirs: string[] = []

async function createTempDir(prefix: string) {
  const dir = await mkdtemp(path.join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function createViewerDist() {
  const viewerDistDir = await createTempDir("kanna-viewer-")
  await mkdir(path.join(viewerDistDir, "assets"), { recursive: true })
  await writeFile(path.join(viewerDistDir, "index.html"), "<!doctype html><html><body><div id=\"root\"></div></body></html>\n", "utf8")
  await writeFile(path.join(viewerDistDir, "assets", "viewer.js"), "console.log('viewer')\n", "utf8")
  return viewerDistDir
}

function createMessages(attachmentAbsolutePath: string): TranscriptEntry[] {
  return [
    {
      _id: "user-1",
      createdAt: Date.now(),
      kind: "user_prompt",
      messageId: "message-1",
      content: "Please review this attachment.",
      attachments: [{
        id: "attachment-1",
        kind: "image",
        displayName: "mock.png",
        absolutePath: attachmentAbsolutePath,
        relativePath: "./.kanna/uploads/mock.png",
        contentUrl: "/api/projects/project-1/uploads/mock.png/content",
        mimeType: "image/png",
        size: 4,
      }],
    },
    {
      _id: "assistant-1",
      createdAt: Date.now(),
      kind: "assistant_text",
      messageId: "message-2",
      text: `Looks good in ${attachmentAbsolutePath}.`,
    },
  ]
}

describe("writeStandaloneTranscriptExport", () => {
  test("publishes a metadata-only export to the configured directory", async () => {
    const viewerDistDir = await createViewerDist()
    const projectDir = await createTempDir("kanna-project-")
    const publishDir = await createTempDir("kanna-publish-")
    const uploadsDir = path.join(projectDir, ".kanna", "uploads")
    await mkdir(uploadsDir, { recursive: true })
    const attachmentPath = path.join(uploadsDir, "mock.png")
    await writeFile(attachmentPath, "mock", "utf8")

    const result = await writeStandaloneTranscriptExport({
      chatId: "chat-1",
      title: "Release Review",
      sourceOrigin: "http://user:password@kanna.example:5174/chat/one?token=secret",
      localPath: projectDir,
      theme: "dark",
      attachmentMode: "metadata",
      messages: createMessages(attachmentPath),
    }, {
      publishDir,
      publicBaseUrl: "https://share.example.com",
      viewerDistDir,
      now: new Date("2026-04-23T12:34:56.000Z"),
    })

    expect(result.ok).toBe(true)
    if (!result.ok) {
      throw new Error(result.error)
    }
    expect(await Bun.file(result.indexHtmlPath).exists()).toBe(true)
    expect(await Bun.file(path.join(result.outputDir, "assets", "viewer.js")).exists()).toBe(true)
    expect(result.totalAttachmentCount).toBe(1)
    expect(result.bundledAttachmentCount).toBe(0)
    expect(result.shareSlug).toBe("chat-chat-1")
    expect(result.shareUrl).toBe("https://share.example.com/chat-chat-1/")
    expect(result.uploadedFileCount).toBe(0)

    const publishedDir = path.join(publishDir, result.shareSlug)
    expect(await Bun.file(path.join(publishedDir, "index.html")).exists()).toBe(true)
    expect(await Bun.file(path.join(publishedDir, "assets", "viewer.js")).exists()).toBe(true)
    expect(await Bun.file(path.join(publishedDir, "transcript.json")).exists()).toBe(true)

    const bundle = await Bun.file(result.transcriptJsonPath).json()
    expect(bundle.title).toBe("Release Review")
    expect(bundle.sourceOrigin).toBe("http://kanna.example:5174")
    expect(bundle.viewerVersion).toBeDefined()
    expect(bundle.theme).toBe("dark")
    expect(bundle.attachmentMode).toBe("metadata")
    expect(bundle.localPath).toBe("/workspace")
    expect(bundle.messages[0].attachments[0].contentUrl).toBe("")
    expect(bundle.messages[0].attachments[0].absolutePath).toBe("")
    expect(bundle.messages[0].attachments[0].relativePath).toBe("")
    expect(JSON.stringify(bundle)).not.toContain(projectDir)
  })

  test("copies attachments into the published export when bundle mode is selected", async () => {
    const viewerDistDir = await createViewerDist()
    const projectDir = await createTempDir("kanna-project-")
    const publishDir = await createTempDir("kanna-publish-")
    const uploadsDir = path.join(projectDir, ".kanna", "uploads")
    await mkdir(uploadsDir, { recursive: true })
    const attachmentPath = path.join(uploadsDir, "mock.png")
    await writeFile(attachmentPath, "mock", "utf8")

    const result = await writeStandaloneTranscriptExport({
      chatId: "chat-1",
      title: "Release Review",
      localPath: projectDir,
      theme: "light",
      attachmentMode: "bundle",
      messages: createMessages(attachmentPath),
    }, {
      publishDir,
      publicBaseUrl: "https://share.example.com",
      viewerDistDir,
      now: new Date("2026-04-23T12:34:56.000Z"),
    })

    expect(result.ok).toBe(true)
    if (!result.ok) {
      throw new Error(result.error)
    }
    expect(result.totalAttachmentCount).toBe(1)
    expect(result.bundledAttachmentCount).toBe(1)
    expect(result.shareUrl).toBe("https://share.example.com/chat-chat-1/")
    expect(result.uploadedFileCount).toBe(0)

    const bundle = await Bun.file(result.transcriptJsonPath).json()
    const exportedAttachment = bundle.messages[0].attachments[0]
    expect(bundle.viewerVersion).toBeDefined()
    expect(exportedAttachment.contentUrl).toStartWith("./attachments/")
    expect(exportedAttachment.absolutePath).toStartWith("./attachments/")
    expect(exportedAttachment.relativePath).toStartWith("./attachments/")
    expect(await Bun.file(path.join(result.outputDir, exportedAttachment.contentUrl.replace(/^\.\//u, ""))).text()).toBe("mock")

    const publishedAttachmentPath = path.join(publishDir, result.shareSlug, exportedAttachment.contentUrl.replace(/^\.\//u, ""))
    expect(await Bun.file(publishedAttachmentPath).text()).toBe("mock")
  })

  test("returns transcript json for download when sharing is not configured", async () => {
    const viewerDistDir = await createViewerDist()
    const projectDir = await createTempDir("kanna-project-")
    const uploadsDir = path.join(projectDir, ".kanna", "uploads")
    await mkdir(uploadsDir, { recursive: true })
    const attachmentPath = path.join(uploadsDir, "mock.png")
    await writeFile(attachmentPath, "mock", "utf8")

    const result = await writeStandaloneTranscriptExport({
      chatId: "chat-1",
      title: "Release Review",
      localPath: projectDir,
      theme: "light",
      attachmentMode: "bundle",
      messages: createMessages(attachmentPath),
    }, {
      publishDir: "",
      publicBaseUrl: "",
      viewerDistDir,
      now: new Date("2026-04-23T12:34:56.000Z"),
    })

    expect(result.ok).toBe(false)
    if (result.ok) {
      throw new Error("Expected sharing to be disabled")
    }

    expect(result.error).toContain("Sharing is not configured")
    expect(result.shareUrl).toBe("")
    expect(result.transcriptFileName).toBe("Release-Review-2026-04-23T12-34-56Z-transcript.json")
    expect(path.basename(result.transcriptJsonPath)).toBe("transcript.json")
    expect(JSON.parse(result.transcriptJson).title).toBe("Release Review")
    expect(JSON.stringify(JSON.parse(result.transcriptJson))).not.toContain(projectDir)
  })
})

test("bundles sent files and preserves external attachment URLs", async () => {
  const viewerDistDir = await createViewerDist()
  const projectDir = await createTempDir("kanna-display-export-")
  const publishDir = await createTempDir("kanna-display-publish-")
  const source = path.join(projectDir, "report.txt")
  await writeFile(source, "Report contents")
  const visualization = path.join(projectDir, "visualization-abc.html")
  await writeFile(visualization, "<p>Visualization</p>")
  const result = await writeStandaloneTranscriptExport({
    chatId: "chat-1", title: "Report", localPath: projectDir, theme: "light", attachmentMode: "bundle",
    resolveMediaPath: url => url === "/api/chats/chat-1/media/report.txt" ? source : url === "/api/chats/chat-1/media/visualization-abc.html" ? visualization : null,
    messages: [{ _id: "result", createdAt: 1, kind: "tool_result", toolId: "files", content: [
      { type: "attachment", kind: "file", name: "report.txt", url: "/api/chats/chat-1/media/report.txt" },
      { type: "attachment", kind: "image", name: "photo", url: "https://example.com/photo.png" },
      { type: "visualization", version: 1, title: "Example", height: 360, url: "/api/chats/chat-1/media/visualization-abc.html" },
    ] }],
  }, {
    viewerDistDir,
    publishDir,
    publicBaseUrl: "https://share.example.com",
  })
  expect(result.ok).toBe(true)
  if (!result.ok) throw new Error(result.error)
  const bundle = await Bun.file(result.transcriptJsonPath).json()
  expect(bundle.messages[0].content[0].url).toBe("./attachments/report.txt")
  expect(bundle.messages[0].content[1].url).toBe("https://example.com/photo.png")
  expect(await Bun.file(path.join(result.outputDir, "attachments/report.txt")).text()).toBe("Report contents")
  expect(bundle.messages[0].content[2].url).toBe("./attachments/visualization-abc.html")
  expect(await Bun.file(path.join(result.outputDir, "attachments/visualization-abc.html")).text()).toBe("<p>Visualization</p>")
})
