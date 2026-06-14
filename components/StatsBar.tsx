import type { Highlight } from "~types"
import { palette } from "~lib/theme"

interface Props {
  highlights: Highlight[]
}

const Stat = ({ label, value }: { label: string; value: number }) => (
  <div
    style={{
      flex: 1,
      background: palette.paperSoft,
      border: `1px solid ${palette.border}`,
      borderRadius: "10px",
      padding: "10px 8px",
      textAlign: "center"
    }}>
    <div
      style={{
        fontFamily: "Caveat, sans-serif",
        fontSize: "26px",
        fontWeight: 700,
        color: palette.ink,
        lineHeight: 1
      }}>
      {value}
    </div>
    <div
      style={{
        fontSize: "10px",
        color: palette.inkLight,
        marginTop: "4px",
        textTransform: "uppercase",
        letterSpacing: "0.06em"
      }}>
      {label}
    </div>
  </div>
)

const StatsBar = ({ highlights }: Props) => {
  const pages = new Set(highlights.map((h) => h.url)).size
  const withNotes = highlights.filter((h) => h.note.trim().length > 0).length

  return (
    <div style={{ display: "flex", gap: "8px" }}>
      <Stat label="Highlights" value={highlights.length} />
      <Stat label="Pages" value={pages} />
      <Stat label="Notes" value={withNotes} />
    </div>
  )
}

export default StatsBar
