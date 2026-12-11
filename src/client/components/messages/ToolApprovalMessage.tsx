import { useState } from "react"
import { Check, Send, X } from "lucide-react"
import type { ProcessedToolCall } from "./types"
import { Button } from "../ui/button"
import { useTranscriptRenderOptions } from "./render-context"

interface Props {
  message: Extract<ProcessedToolCall, { toolKind: "tool_approval" }>
  onRespond: (toolUseId: string, confirmed: boolean, message?: string) => void
  isLatest: boolean
}

function approvalPrompt(payload: Record<string, unknown> | undefined): string {
  const prompt = payload?.prompt
  return typeof prompt === "string" && prompt.trim() ? prompt.trim() : ""
}

function approvalDetail(payload: Record<string, unknown> | undefined): string {
  if (!payload) return ""
  const parts: string[] = []
  const path = payload.path
  if (typeof path === "string" && path) parts.push(`Save to: ${path}`)
  const count = payload.n
  if (typeof count === "number" && count > 1) parts.push(`× ${count}`)
  const model = payload.model
  if (typeof model === "string" && model) parts.push(model)
  return parts.join(" · ")
}

/**
 * The confirm card for a gated MCP call (magpie image/video generation). The
 * call is parked server-side until the user answers; approving runs it with
 * the original input, declining denies it with an optional note.
 */
export function ToolApprovalMessage({ message, onRespond, isLatest }: Props) {
  const renderOptions = useTranscriptRenderOptions()
  const [showDeclineInput, setShowDeclineInput] = useState(false)
  const [declineMessage, setDeclineMessage] = useState("")
  const input = message.input
  const prompt = approvalPrompt(input.payload)
  const detail = approvalDetail(input.payload)
  const result = message.result ?? null
  const isComplete = result !== null
  const isDiscarded = result?.discarded === true

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-2xl border border-border bg-muted dark:bg-card px-4 py-3.5 md:px-5.5 flex flex-col gap-1.5">
        <div className="text-sm font-medium">
          Run {input.tool}?
        </div>
        {prompt ? (
          <p className="text-sm text-muted-foreground whitespace-pre-wrap break-words">{prompt}</p>
        ) : null}
        {detail ? (
          <p className="text-xs text-muted-foreground">{detail}</p>
        ) : null}
      </div>

      {isComplete ? (
        <div className="flex justify-end mx-2">
          <span className="inline text-sm text-muted-foreground italic">
            {isDiscarded ? "Discarded" : result?.confirmed ? "Approved" : "Declined"}
          </span>
        </div>
      ) : !isLatest ? (
        <div className="flex justify-end mx-2">
          <span className="inline text-sm text-muted-foreground italic">Approval pending (newer prompt active)</span>
        </div>
      ) : renderOptions.readonly ? (
        <div className="flex justify-end mx-2">
          <span className="inline text-sm text-muted-foreground italic">Approval pending in original session</span>
        </div>
      ) : !showDeclineInput ? (
        <div className="flex flex-row items-stretch md:items-center justify-end gap-2 mx-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowDeclineInput(true)}
            className="rounded-full flex-1 md:flex-initial"
          >
            <X className="h-4 w-4 mr-1.5" />
            Decline
          </Button>
          <Button
            size="sm"
            onClick={() => onRespond(message.toolId, true)}
            className="rounded-full bg-primary text-background flex-1 md:flex-initial"
          >
            <Check className="h-4 w-4 mr-1.5" />
            Approve
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <textarea
            autoFocus
            value={declineMessage}
            onChange={(e) => setDeclineMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && declineMessage.trim()) {
                e.preventDefault()
                onRespond(message.toolId, false, declineMessage.trim())
              }
              if (e.key === "Escape") {
                setShowDeclineInput(false)
                setDeclineMessage("")
              }
            }}
            placeholder="Why decline? Optional — leave blank to just decline."
            rows={3}
            className="w-full rounded-2xl border border-border bg-muted dark:bg-card px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground resize-none outline-none"
          />
          <div className="flex items-center justify-end gap-2 mx-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setShowDeclineInput(false)
                setDeclineMessage("")
              }}
              className="rounded-full text-muted-foreground"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onRespond(message.toolId, false)}
              className="rounded-full"
            >
              Decline
            </Button>
            <Button
              size="sm"
              disabled={!declineMessage.trim()}
              onClick={() => onRespond(message.toolId, false, declineMessage.trim())}
              className="rounded-full bg-primary text-background disabled:opacity-50 disabled:pointer-events-none"
            >
              <Send className="h-4 w-4 mr-1.5" />
              Decline with note
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
