import { randomUUID } from "node:crypto"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import type { NoteEntry, NotesSnapshot } from "../shared/types"

interface NotesFile {
  notes?: unknown
}

function isNoteEntry(value: unknown): value is NoteEntry {
  if (!value || typeof value !== "object") return false
  const entry = value as Partial<NoteEntry>
  return typeof entry.id === "string"
    && typeof entry.content === "string"
    && typeof entry.createdAt === "number"
    && typeof entry.updatedAt === "number"
}

function assertContent(content: string) {
  if (typeof content !== "string" || content.trim().length === 0) {
    throw new Error("A note cannot be empty.")
  }
}

export class NotesManager {
  readonly filePath: string
  private entries: NoteEntry[] = []
  private writeQueue: Promise<void> = Promise.resolve()

  constructor(filePath: string) {
    this.filePath = filePath
  }

  async initialize() {
    let text: string
    try {
      text = await readFile(this.filePath, "utf8")
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
        this.entries = []
        return
      }
      throw error
    }

    try {
      const parsed = JSON.parse(text) as NotesFile
      const notes = Array.isArray(parsed?.notes) ? parsed.notes : []
      this.entries = notes.filter(isNoteEntry)
    } catch {
      console.warn("[kanna] Notes file is invalid JSON. Starting with no notes.")
      this.entries = []
    }
  }

  getSnapshot(): NotesSnapshot {
    return {
      notes: [...this.entries].sort((left, right) =>
        right.createdAt - left.createdAt || right.updatedAt - left.updatedAt || left.id.localeCompare(right.id)),
    }
  }

  async create(content: string): Promise<NoteEntry> {
    assertContent(content)
    const now = Date.now()
    const entry: NoteEntry = { id: randomUUID(), content, createdAt: now, updatedAt: now }
    this.entries = [...this.entries, entry]
    await this.persist()
    return entry
  }

  async update(id: string, content: string): Promise<NoteEntry> {
    assertContent(content)
    const index = this.entries.findIndex((entry) => entry.id === id)
    if (index < 0) throw new Error("Note not found.")
    const current = this.entries[index]!
    const updated: NoteEntry = { ...current, content, updatedAt: Date.now() }
    this.entries = [...this.entries.slice(0, index), updated, ...this.entries.slice(index + 1)]
    await this.persist()
    return updated
  }

  async delete(id: string): Promise<void> {
    const nextEntries = this.entries.filter((entry) => entry.id !== id)
    if (nextEntries.length === this.entries.length) throw new Error("Note not found.")
    this.entries = nextEntries
    await this.persist()
  }

  private persist() {
    const payload = `${JSON.stringify({ notes: this.entries }, null, 2)}\n`
    const write = this.writeQueue.then(async () => {
      await mkdir(path.dirname(this.filePath), { recursive: true })
      await writeFile(this.filePath, payload, "utf8")
    })
    this.writeQueue = write.catch(() => {})
    return write
  }
}
