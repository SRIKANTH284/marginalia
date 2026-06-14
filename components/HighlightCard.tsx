import { useState } from "react"
import type { Highlight } from "~types"
import { HIGHLIGHT_COLORS } from "~types"
import { timeAgo } from "~lib/format"
import { palette } from "~lib/theme"
import { deleteHighlight, updateHighlightNote } from "~lib/storage"

interface Props {
  highlight: Highlight
  onGoTo: () => void
  onUpdate: () => void
}

const HighlightCard = ({ highlight, onGoTo, onUpdate }: Props) => {
  const [expanded, setExpanded] = useState(false)
  const [note, setNote] = useState(highlight.note)
  const [saving, setSaving] = useState(false)

  const handleSaveNote = async () => {
    setSaving(true)
    await updateHighlightNote(highlight.id, note)
    setSaving(false)
    onUpdate()
  }

  const handleDelete = async () => {
    await deleteHighlight(highlight.id)
    onUpdate()
  }

  return (
    <div
      onClick={() => setExpanded((e) => !e)}
      style={{
        background: palette.paperSoft,
        border: `1px solid ${palette.border}`,
        borderRadius: "10px",
        padding: "10px 12px",
        marginBottom: "8px",
        cursor: "pointer"
      }}>
      <div
        style={{
          fontFamily: "Caveat, sans-serif",
          fontSize: "17px",
          lineHeight: 1.35,
          color: palette.ink,
          borderLeft: `4px solid ${HIGHLIGHT_COLORS[highlight.color]}`,
          paddingLeft: "10px"
        }}>
        "{highlight.text}"
      </div>

      {highlight.note && !expanded && (
        <div
          style={{
            fontSize: "12px",
            color: palette.inkLight,
            marginTop: "6px",
            paddingLeft: "14px",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis"
          }}>
          ✎ {highlight.note}
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "8px" }}>
        <span style={{ fontSize: "11px", color: palette.inkLight }}>{timeAgo(highlight.createdAt)}</span>
        <button
          onClick={(e) => {
            e.stopPropagation()
            onGoTo()
          }}
          style={{
            fontSize: "11px",
            color: palette.accent,
            background: "none",
            border: "none",
            cursor: "pointer",
            fontWeight: 600,
            padding: 0
          }}>
          Open →
        </button>
      </div>

      {expanded && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{ marginTop: "10px", borderTop: `1px solid ${palette.border}`, paddingTop: "10px" }}>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add a note..."
            rows={3}
            style={{
              width: "100%",
              resize: "none",
              border: `1px solid ${palette.border}`,
              borderRadius: "8px",
              padding: "8px",
              fontSize: "12px",
              outline: "none",
              boxSizing: "border-box",
              fontFamily: "inherit",
              background: "#ffffff",
              color: palette.ink
            }}
          />
          <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
            <button
              onClick={handleSaveNote}
              style={{
                flex: 1,
                background: palette.accent,
                color: "#fff",
                border: "none",
                borderRadius: "7px",
                padding: "7px",
                cursor: "pointer",
                fontSize: "12px",
                fontWeight: 600
              }}>
              {saving ? "Saving..." : "Save Note"}
            </button>
            <button
              onClick={handleDelete}
              style={{
                background: "#fbe3dc",
                color: "#b8503a",
                border: "none",
                borderRadius: "7px",
                padding: "7px 12px",
                cursor: "pointer",
                fontSize: "12px"
              }}>
              Delete
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default HighlightCard
