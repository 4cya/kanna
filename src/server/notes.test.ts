import { afterEach, describe, expect, test } from "bun:test"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { NotesManager } from "./notes"

let tempDirs: string[] = []

afterEach(async () => {
  await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })))
  tempDirs = []
})

async function createNotesPath() {
  const dir = await mkdtemp(path.join(tmpdir(), "kanna-notes-"))
  tempDirs.push(dir)
  return path.join(dir, "notes.json")
}

describe("NotesManager", () => {
  test("starts empty and persists created notes across restarts", async () => {
    const filePath = await createNotesPath()
    const manager = new NotesManager(filePath)
    await manager.initialize()
    expect(manager.getSnapshot()).toEqual({ notes: [] })

    const first = await manager.create("start the tunnel")
    const second = await manager.create("# Deploy\n\nRun the script.")
    expect(manager.getSnapshot().notes.map((note) => note.id)).toEqual([second.id, first.id])
    expect(first.content).toBe("start the tunnel")
    expect(first.createdAt).toBe(first.updatedAt)

    const reopened = new NotesManager(filePath)
    await reopened.initialize()
    expect(reopened.getSnapshot()).toEqual(manager.getSnapshot())
  })

  test("updates preserve when a note was created and touch updatedAt", async () => {
    const filePath = await createNotesPath()
    const manager = new NotesManager(filePath)
    await manager.initialize()
    const created = await manager.create("old")
    const updated = await manager.update(created.id, "new")

    expect(updated.id).toBe(created.id)
    expect(updated.content).toBe("new")
    expect(updated.createdAt).toBe(created.createdAt)
    expect(updated.updatedAt).toBeGreaterThanOrEqual(created.updatedAt)
  })

  test("deletes persist and unknown ids fail", async () => {
    const filePath = await createNotesPath()
    const manager = new NotesManager(filePath)
    await manager.initialize()
    const first = await manager.create("one")
    await manager.create("two")

    await manager.delete(first.id)
    expect(manager.getSnapshot().notes.map((note) => note.content)).toEqual(["two"])
    await expect(manager.delete("missing")).rejects.toThrow("Note not found.")
    await expect(manager.update("missing", "nope")).rejects.toThrow("Note not found.")
  })

  test("rejects empty notes", async () => {
    const filePath = await createNotesPath()
    const manager = new NotesManager(filePath)
    await manager.initialize()

    await expect(manager.create("   ")).rejects.toThrow("A note cannot be empty.")
    const note = await manager.create("kept")
    await expect(manager.update(note.id, "\n")).rejects.toThrow("A note cannot be empty.")
  })

  test("concurrent saves leave every note on disk", async () => {
    const filePath = await createNotesPath()
    const manager = new NotesManager(filePath)
    await manager.initialize()
    await Promise.all(Array.from({ length: 6 }, (_, index) => manager.create(`note ${index}`)))

    const raw = JSON.parse(await readFile(filePath, "utf8")) as { notes: Array<{ content: string }> }
    expect(raw.notes.map((note) => note.content).sort()).toEqual(
      Array.from({ length: 6 }, (_, index) => `note ${index}`).sort(),
    )
  })

  test("ignores malformed entries and recovers from invalid JSON", async () => {
    const filePath = await createNotesPath()
    await writeFile(filePath, JSON.stringify({ notes: [
      { id: "ok", content: "kept", createdAt: 1, updatedAt: 2 },
      { id: "bad" },
    ] }), "utf8")
    const manager = new NotesManager(filePath)
    await manager.initialize()
    expect(manager.getSnapshot().notes.map((note) => note.id)).toEqual(["ok"])

    const brokenPath = await createNotesPath()
    await writeFile(brokenPath, "{not json", "utf8")
    const broken = new NotesManager(brokenPath)
    await broken.initialize()
    expect(broken.getSnapshot()).toEqual({ notes: [] })
  })
})
