import { useState, useEffect, useCallback, useRef } from "react"
import type { PlasmoCSConfig } from "plasmo"
import type { Highlight, HighlightColor, ScrollToHighlightMessage } from "~types"
import { HIGHLIGHT_COLORS, HIGHLIGHT_COLOR_ORDER } from "~types"
import { addHighlight, deleteHighlight, getHighlightsForUrl, updateHighlightNote } from "~lib/storage"
import { serializeRange, wrapHighlightRange, findRangeForAnchor } from "~lib/highlighter-dom"
import { FONT_FACE_CSS } from "~lib/font"

export const config: PlasmoCSConfig = {
  matches: ["<all_urls>"],
  all_frames: true,
  run_at: "document_idle"
}

export const getStyle = (): HTMLStyleElement => {
  const style = document.createElement("style")
  style.textContent = `${FONT_FACE_CSS}\n* { box-sizing: border-box; }`
  return style
}

const palette = {
  paper: "#fdf8ef",
  paperSoft: "#fffefb",
  border: "#e6d9c3",
  ink: "#3f3a34",
  inkLight: "#9b9082",
  accent: "#d97757"
}

// Strip our own scroll-to marker so the stored URL matches across visits.
const getPageUrl = (): string => {
  const url = new URL(window.location.href)
  if (url.hash.startsWith("#marginalia-")) url.hash = ""
  return url.toString()
}

const unwrapMark = (mark: HTMLElement) => {
  const parent = mark.parentNode
  if (!parent) return
  while (mark.firstChild) parent.insertBefore(mark.firstChild, mark)
  parent.removeChild(mark)
  parent.normalize()
}

const flashHighlight = (id: string) => {
  const mark = document.querySelector<HTMLElement>(`mark[data-highlight-id="${id}"]`)
  if (!mark) return
  mark.scrollIntoView({ behavior: "smooth", block: "center" })
  mark.style.transition = "box-shadow 0.4s ease"
  mark.style.boxShadow = `0 0 0 4px ${palette.accent}99`
  setTimeout(() => {
    mark.style.boxShadow = "none"
  }, 1600)
}

interface ToolbarState {
  x: number
  y: number
  range: Range
}

interface PopoverState {
  id: string
  x: number
  y: number
}

const Highlighter = () => {
  const [toolbar, setToolbar] = useState<ToolbarState | null>(null)
  const [popover, setPopover] = useState<PopoverState | null>(null)
  const [noteText, setNoteText] = useState("")
  const highlightsRef = useRef<Map<string, Highlight>>(new Map())

  // Apply previously saved highlights, then jump to one if requested via hash.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const highlights = await getHighlightsForUrl(getPageUrl())
      if (cancelled) return
      for (const h of highlights) {
        highlightsRef.current.set(h.id, h)
        const range = findRangeForAnchor(h.anchor, h.text)
        if (range) wrapHighlightRange(range, h.id, HIGHLIGHT_COLORS[h.color])
      }

      if (window.location.hash.startsWith("#marginalia-")) {
        const id = window.location.hash.slice("#marginalia-".length)
        setTimeout(() => flashHighlight(id), 250)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // Jump to a highlight when the popup messages an already-open tab.
  useEffect(() => {
    const handler = (msg: ScrollToHighlightMessage) => {
      if (msg?.type === "SCROLL_TO_HIGHLIGHT") flashHighlight(msg.id)
    }
    chrome.runtime.onMessage.addListener(handler)
    return () => chrome.runtime.onMessage.removeListener(handler)
  }, [])

  // Show the highlight-color toolbar after a text selection.
  useEffect(() => {
    const handleMouseUp = (e: MouseEvent) => {
      const onOurUI = e
        .composedPath()
        .some((el) => el instanceof HTMLElement && el.dataset?.marginaliaUi)
      if (onOurUI) return

      const selection = window.getSelection()
      const text = selection?.toString().trim() ?? ""
      if (!selection || selection.isCollapsed || !text) {
        setToolbar(null)
        return
      }

      const range = selection.getRangeAt(0)
      const rect = range.getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0) return

      setPopover(null)
      setToolbar({
        x: Math.min(Math.max(rect.left + rect.width / 2, 70), window.innerWidth - 70),
        y: Math.max(rect.top, 50),
        range: range.cloneRange()
      })
    }

    document.addEventListener("mouseup", handleMouseUp)
    return () => document.removeEventListener("mouseup", handleMouseUp)
  }, [])

  // Open the note popover when an existing highlight is clicked; close it
  // when clicking anywhere else on the page.
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const path = e.composedPath()
      if (path.some((el) => el instanceof HTMLElement && el.dataset?.marginaliaUi)) return

      const target = e.target as Element | null
      const mark = target?.closest?.(".marginalia-highlight") as HTMLElement | null
      if (!mark) {
        setPopover(null)
        return
      }

      const id = mark.dataset.highlightId
      if (!id) return
      const rect = mark.getBoundingClientRect()
      setNoteText(highlightsRef.current.get(id)?.note ?? "")
      setToolbar(null)
      setPopover({
        id,
        x: Math.min(Math.max(rect.left, 8), window.innerWidth - 296),
        y: Math.min(rect.bottom + 6, window.innerHeight - 220)
      })
    }

    document.addEventListener("click", handleClick)
    return () => document.removeEventListener("click", handleClick)
  }, [])

  const handleHighlight = useCallback(
    async (color: HighlightColor) => {
      if (!toolbar) return
      const { range } = toolbar
      const text = range.toString().trim()
      if (!text) return

      const anchor = serializeRange(range)
      if (!anchor) return

      const id = crypto.randomUUID()
      wrapHighlightRange(range, id, HIGHLIGHT_COLORS[color])
      window.getSelection()?.removeAllRanges()
      setToolbar(null)

      const highlight: Highlight = {
        id,
        url: getPageUrl(),
        pageTitle: document.title,
        text,
        note: "",
        color,
        createdAt: new Date().toISOString(),
        anchor
      }
      highlightsRef.current.set(id, highlight)
      await addHighlight(highlight)

      const mark = document.querySelector<HTMLElement>(`mark[data-highlight-id="${id}"]`)
      if (mark) {
        const rect = mark.getBoundingClientRect()
        setNoteText("")
        setPopover({
          id,
          x: Math.min(Math.max(rect.left, 8), window.innerWidth - 296),
          y: Math.min(rect.bottom + 6, window.innerHeight - 220)
        })
      }
    },
    [toolbar]
  )

  const handleSaveNote = useCallback(async () => {
    if (!popover) return
    await updateHighlightNote(popover.id, noteText)
    const existing = highlightsRef.current.get(popover.id)
    if (existing) highlightsRef.current.set(popover.id, { ...existing, note: noteText })
    setPopover(null)
  }, [popover, noteText])

  const handleDelete = useCallback(async () => {
    if (!popover) return
    const mark = document.querySelector<HTMLElement>(`mark[data-highlight-id="${popover.id}"]`)
    if (mark) unwrapMark(mark)
    highlightsRef.current.delete(popover.id)
    await deleteHighlight(popover.id)
    setPopover(null)
  }, [popover])

  const activeHighlight = popover ? highlightsRef.current.get(popover.id) : null

  return (
    <>
      {toolbar && (
        <div
          data-marginalia-ui="true"
          style={{
            position: "fixed",
            left: toolbar.x,
            top: toolbar.y,
            transform: "translate(-50%, calc(-100% - 10px))",
            zIndex: 2147483647,
            background: palette.paper,
            border: `1px solid ${palette.border}`,
            borderRadius: "999px",
            boxShadow: "0 8px 24px rgba(63,58,52,0.2)",
            padding: "7px 10px",
            display: "flex",
            gap: "8px",
            alignItems: "center"
          }}>
          {HIGHLIGHT_COLOR_ORDER.map((color) => (
            <button
              key={color}
              onClick={() => handleHighlight(color)}
              title={`Highlight in ${color}`}
              style={{
                width: "22px",
                height: "22px",
                borderRadius: "50%",
                border: `2px solid ${palette.border}`,
                background: HIGHLIGHT_COLORS[color],
                cursor: "pointer",
                padding: 0
              }}
            />
          ))}
        </div>
      )}

      {popover && activeHighlight && (
        <div
          data-marginalia-ui="true"
          style={{
            position: "fixed",
            left: popover.x,
            top: popover.y,
            width: "280px",
            zIndex: 2147483647,
            background: palette.paper,
            border: `1px solid ${palette.border}`,
            borderRadius: "12px",
            boxShadow: "0 12px 32px rgba(63,58,52,0.24)",
            padding: "14px",
            color: palette.ink,
            fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
          }}>
          <div
            style={{
              fontFamily: "Caveat, sans-serif",
              fontSize: "21px",
              lineHeight: 1.35,
              marginBottom: "10px",
              paddingLeft: "10px",
              borderLeft: `4px solid ${HIGHLIGHT_COLORS[activeHighlight.color]}`,
              maxHeight: "90px",
              overflowY: "auto"
            }}>
            "{activeHighlight.text}"
          </div>
          <textarea
            autoFocus
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Add a note..."
            rows={3}
            style={{
              width: "100%",
              resize: "none",
              border: `1px solid ${palette.border}`,
              borderRadius: "8px",
              padding: "8px",
              fontSize: "13px",
              fontFamily: "inherit",
              outline: "none",
              background: palette.paperSoft,
              color: palette.ink
            }}
          />
          <div style={{ display: "flex", gap: "8px", marginTop: "10px" }}>
            <button
              onClick={handleSaveNote}
              style={{
                flex: 1,
                background: palette.accent,
                color: "#fff",
                border: "none",
                borderRadius: "8px",
                padding: "8px",
                cursor: "pointer",
                fontSize: "13px",
                fontWeight: 600
              }}>
              Save
            </button>
            <button
              onClick={handleDelete}
              style={{
                background: "#fbe3dc",
                color: "#b8503a",
                border: "none",
                borderRadius: "8px",
                padding: "8px 12px",
                cursor: "pointer",
                fontSize: "13px"
              }}>
              Delete
            </button>
            <button
              onClick={() => setPopover(null)}
              style={{
                background: "transparent",
                color: palette.inkLight,
                border: "none",
                cursor: "pointer",
                fontSize: "15px",
                padding: "0 4px"
              }}>
              ✕
            </button>
          </div>
        </div>
      )}
    </>
  )
}

export default Highlighter
