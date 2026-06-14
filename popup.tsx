import { useState, useEffect, useCallback, useMemo, type CSSProperties } from "react"
import type { Highlight, HighlightColor } from "~types"
import { HIGHLIGHT_COLORS, HIGHLIGHT_COLOR_ORDER } from "~types"
import { getHighlights, exportToMarkdown, exportToCSV } from "~lib/storage"
import { palette } from "~lib/theme"
import { FONT_FACE_CSS } from "~lib/font"
import StatsBar from "~components/StatsBar"
import PageGroup from "~components/PageGroup"

type ColorFilter = "all" | HighlightColor

const stripHash = (url: string): string => url.split("#")[0]

const exportBtnStyle: CSSProperties = {
  background: palette.paperSoft,
  border: `1px solid ${palette.border}`,
  color: palette.inkLight,
  borderRadius: "8px",
  padding: "6px 10px",
  cursor: "pointer",
  fontSize: "11px",
  fontWeight: 600
}

const swatchStyle = (active: boolean): CSSProperties => ({
  width: "22px",
  height: "22px",
  borderRadius: "50%",
  border: `2px solid ${active ? palette.accent : palette.border}`,
  cursor: "pointer",
  padding: 0
})

export default function Popup() {
  const [highlights, setHighlights] = useState<Highlight[]>([])
  const [search, setSearch] = useState("")
  const [colorFilter, setColorFilter] = useState<ColorFilter>("all")

  const load = useCallback(async () => {
    setHighlights(await getHighlights())
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return highlights.filter((h) => {
      const matchesSearch =
        !q ||
        h.text.toLowerCase().includes(q) ||
        h.note.toLowerCase().includes(q) ||
        h.pageTitle.toLowerCase().includes(q)
      const matchesColor = colorFilter === "all" || h.color === colorFilter
      return matchesSearch && matchesColor
    })
  }, [highlights, search, colorFilter])

  const groups = useMemo(() => {
    const order: string[] = []
    const byUrl = new Map<string, Highlight[]>()
    for (const h of filtered) {
      if (!byUrl.has(h.url)) {
        byUrl.set(h.url, [])
        order.push(h.url)
      }
      byUrl.get(h.url)!.push(h)
    }
    return order.map((url) => ({
      url,
      pageTitle: byUrl.get(url)![0].pageTitle,
      highlights: byUrl.get(url)!
    }))
  }, [filtered])

  const goTo = useCallback(async (h: Highlight) => {
    const target = new URL(h.url)
    target.hash = `marginalia-${h.id}`

    const tabs = await chrome.tabs.query({})
    const existing = tabs.find((t) => t.url && stripHash(t.url) === stripHash(h.url))

    if (existing?.id !== undefined) {
      await chrome.tabs.update(existing.id, { active: true, url: target.toString() })
      if (existing.windowId !== undefined) {
        await chrome.windows.update(existing.windowId, { focused: true })
      }
      chrome.tabs.sendMessage(existing.id, { type: "SCROLL_TO_HIGHLIGHT", id: h.id }).catch(() => {})
    } else {
      await chrome.tabs.create({ url: target.toString() })
    }
  }, [])

  return (
    <div
      style={{
        width: "380px",
        minHeight: "520px",
        maxHeight: "600px",
        background: palette.paper,
        color: palette.ink,
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden"
      }}>
      <style>{FONT_FACE_CSS}</style>

      {/* Header */}
      <div style={{ padding: "16px 18px 10px", borderBottom: `1px solid ${palette.border}` }}>
        <h1
          style={{
            margin: 0,
            fontFamily: "Caveat, sans-serif",
            fontSize: "32px",
            fontWeight: 700,
            color: palette.ink,
            lineHeight: 1
          }}>
          Marginalia
        </h1>
        <p style={{ margin: "4px 0 0", fontSize: "11px", color: palette.inkLight }}>
          {highlights.length} highlight{highlights.length !== 1 ? "s" : ""} saved
        </p>
      </div>

      {/* Stats */}
      <div style={{ padding: "12px 18px 0" }}>
        <StatsBar highlights={highlights} />
      </div>

      {/* Search */}
      <div style={{ padding: "12px 18px 0" }}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search highlights & notes..."
          style={{
            width: "100%",
            background: palette.paperSoft,
            border: `1px solid ${palette.border}`,
            borderRadius: "8px",
            padding: "8px 12px",
            color: palette.ink,
            fontSize: "13px",
            outline: "none",
            boxSizing: "border-box"
          }}
        />
      </div>

      {/* Color filters + export */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 18px 12px" }}>
        <div style={{ display: "flex", gap: "6px" }}>
          <button
            onClick={() => setColorFilter("all")}
            title="All colors"
            style={{
              ...swatchStyle(colorFilter === "all"),
              background:
                "conic-gradient(#fde68a 0turn 0.25turn, #bbf7d0 0.25turn 0.5turn, #bae6fd 0.5turn 0.75turn, #fbcfe8 0.75turn 1turn)"
            }}
          />
          {HIGHLIGHT_COLOR_ORDER.map((c) => (
            <button
              key={c}
              onClick={() => setColorFilter(c)}
              title={c}
              style={{ ...swatchStyle(colorFilter === c), background: HIGHLIGHT_COLORS[c] }}
            />
          ))}
        </div>
        {highlights.length > 0 && (
          <div style={{ display: "flex", gap: "6px" }}>
            <button onClick={() => exportToMarkdown(highlights)} style={exportBtnStyle} title="Export as Markdown">
              ↓ MD
            </button>
            <button onClick={() => exportToCSV(highlights)} style={exportBtnStyle} title="Export as CSV">
              ↓ CSV
            </button>
          </div>
        )}
      </div>

      {/* List */}
      <div style={{ flex: 1, overflowY: "auto", padding: "0 18px 16px" }}>
        {groups.length === 0 ? (
          <div style={{ textAlign: "center", padding: "48px 16px", color: palette.inkLight }}>
            <div style={{ fontFamily: "Caveat, sans-serif", fontSize: "26px", color: palette.ink, marginBottom: "6px" }}>
              {highlights.length === 0 ? "Nothing highlighted yet" : "No matches"}
            </div>
            <div style={{ fontSize: "12px" }}>
              {highlights.length === 0
                ? "Select text on any page, then pick a color to highlight and jot a note."
                : "Try a different search or color filter."}
            </div>
          </div>
        ) : (
          groups.map((g) => (
            <PageGroup
              key={g.url}
              url={g.url}
              pageTitle={g.pageTitle}
              highlights={g.highlights}
              onGoTo={goTo}
              onUpdate={load}
            />
          ))
        )}
      </div>

      {/* Footer */}
      <div
        style={{
          padding: "8px 18px",
          borderTop: `1px solid ${palette.border}`,
          textAlign: "center",
          fontSize: "11px",
          color: palette.inkLight
        }}>
        Developed by{" "}
        <a
          href="https://srikanthbadavath.com"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: palette.accent, fontWeight: 600, textDecoration: "none" }}>
          Srikanth Badavath
        </a>
      </div>
    </div>
  )
}
