import { useEffect, useMemo, useState } from "react"
import { NotebookPen, Pencil, Search, Trash2, X } from "lucide-react"
import type { NoteEntry, NotesSnapshot } from "../../shared/types"
import { CopyButton } from "../components/ui/copy-button"
import { Button } from "../components/ui/button"
import { Input } from "../components/ui/input"
import { Textarea } from "../components/ui/textarea"
import { TranscriptMarkdown } from "../components/messages/shared"
import { useAppDialog } from "../components/ui/app-dialog"
import { useOutletContext } from "react-router-dom"
import type { KannaState } from "./useKannaState"
import { SidebarExpandControls } from "./SidebarExpandControls"

function formatTimestamp(ms: number) {
  return new Date(ms).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export function NotesPage() {
  const state = useOutletContext<KannaState>()
  const dialog = useAppDialog()
  const [notes, setNotes] = useState<NoteEntry[] | null>(null)
  const [draft, setDraft] = useState("")
  const [query, setQuery] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState("")

  useEffect(() => state.socket.subscribe<NotesSnapshot>({ type: "notes" }, (snapshot) => {
    setNotes(snapshot.notes)
  }), [state.socket])

  const filtered = useMemo(() => {
    const list = notes ?? []
    const needle = query.trim().toLowerCase()
    return needle ? list.filter((note) => note.content.toLowerCase().includes(needle)) : list
  }, [notes, query])

  async function createNote() {
    const content = draft.trim()
    if (!content || saving) return
    setSaving(true)
    setError(null)
    try {
      const result = await state.socket.command<NoteEntry>({ type: "notes.create", content })
      setNotes((current) => [result, ...(current ?? []).filter((note) => note.id !== result.id)])
      setDraft("")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setSaving(false)
    }
  }

  async function saveEdit(id: string) {
    const content = editDraft.trim()
    if (!content || saving) return
    setSaving(true)
    setError(null)
    try {
      const result = await state.socket.command<NoteEntry>({ type: "notes.update", id, content })
      setNotes((current) => (current ?? []).map((note) => note.id === result.id ? result : note))
      setEditingId(null)
      setEditDraft("")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setSaving(false)
    }
  }

  async function deleteNote(id: string) {
    const confirmed = await dialog.confirm({
      title: "Delete note?",
      description: "This cannot be undone.",
      confirmLabel: "Delete",
      confirmVariant: "destructive",
    })
    if (!confirmed) return
    setError(null)
    try {
      await state.socket.command({ type: "notes.delete", id })
      setNotes((current) => (current ?? []).filter((note) => note.id !== id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
  }

  function handleComposerKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault()
      void createNote()
    }
  }

  function handleEditKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>, id: string) {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault()
      void saveEdit(id)
    }
  }

  return (
    <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-background">
      <div
        data-window-drag
        aria-hidden
        className="hidden mac-app:md:block absolute inset-x-0 top-0 z-10 h-[calc(var(--mac-traffic-lights-center)*2)]"
      />
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-5 pt-16 pb-16 md:px-8">
          <div className="mb-6 flex items-center gap-2">
            {state.sidebarCollapsed ? <SidebarExpandControls onExpand={state.expandSidebar} className="-ml-1" /> : null}
            <NotebookPen className="h-5 w-5 text-muted-foreground" />
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Notes</h1>
          </div>

          <form
            className="rounded-2xl border border-border bg-card p-3 shadow-sm"
            onSubmit={(event) => {
              event.preventDefault()
              void createNote()
            }}
          >
            <Textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleComposerKeyDown}
              placeholder="Write a note… Markdown is supported."
              rows={4}
              className="min-h-[96px] resize-y border-0 bg-transparent px-1 py-1 focus-visible:outline-none"
            />
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">⌘/Ctrl + Enter to save</span>
              <Button type="submit" size="sm" disabled={!draft.trim() || saving}>
                {saving ? "Saving…" : "Save note"}
              </Button>
            </div>
          </form>

          <div className="relative mt-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search notes"
              className="pl-9"
            />
          </div>

          {error ? (
            <div role="alert" className="mt-4 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-foreground">
              {error}
            </div>
          ) : null}

          <div className="mt-4 space-y-3">
            {notes === null ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Loading notes…</p>
            ) : filtered.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {notes.length === 0 ? "No notes yet. Write one above." : "No notes match your search."}
              </p>
            ) : (
              filtered.map((note) => (
                <article key={note.id} className="rounded-2xl border border-border bg-card p-4">
                  {editingId === note.id ? (
                    <div>
                      <Textarea
                        value={editDraft}
                        onChange={(event) => setEditDraft(event.target.value)}
                        onKeyDown={(event) => handleEditKeyDown(event, note.id)}
                        rows={6}
                        autoFocus
                        className="min-h-[140px] resize-y"
                      />
                      <div className="mt-2 flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingId(null)
                            setEditDraft("")
                          }}
                        >
                          <X className="h-4 w-4" />
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={!editDraft.trim() || saving}
                          onClick={() => void saveEdit(note.id)}
                        >
                          {saving ? "Saving…" : "Save"}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="prose prose-sm dark:prose-invert max-w-none break-words [&_p]:whitespace-pre-line">
                        <TranscriptMarkdown text={note.content} />
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-3 border-t border-border/60 pt-2.5">
                        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                          <time dateTime={new Date(note.createdAt).toISOString()} title={new Date(note.createdAt).toLocaleString()}>
                            {formatTimestamp(note.createdAt)}
                          </time>
                          {note.updatedAt > note.createdAt ? <span>· Edited</span> : null}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <CopyButton text={note.content} title="Copy note" className="h-8 w-8" />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            title="Edit note"
                            aria-label="Edit note"
                            onClick={() => {
                              setEditingId(note.id)
                              setEditDraft(note.content)
                              setError(null)
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 hover:text-destructive"
                            title="Delete note"
                            aria-label="Delete note"
                            onClick={() => void deleteNote(note.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </>
                  )}
                </article>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
