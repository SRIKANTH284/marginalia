import type { Highlight } from "~types"
import { hostnameOf } from "~lib/format"
import { palette } from "~lib/theme"
import HighlightCard from "~components/HighlightCard"

interface Props {
  url: string
  pageTitle: string
  highlights: Highlight[]
  onGoTo: (highlight: Highlight) => void
  onUpdate: () => void
}

const PageGroup = ({ url, pageTitle, highlights, onGoTo, onUpdate }: Props) => (
  <div style={{ marginBottom: "14px" }}>
    <div
      style={{
        display: "flex",
        alignItems: "baseline",
        justifyContent: "space-between",
        gap: "8px",
        marginBottom: "6px"
      }}>
      <div
        style={{
          fontFamily: "Caveat, sans-serif",
          fontSize: "19px",
          fontWeight: 700,
          color: palette.ink,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis"
        }}>
        {pageTitle || hostnameOf(url)}
      </div>
      <span style={{ fontSize: "11px", color: palette.inkLight, flexShrink: 0 }}>{hostnameOf(url)}</span>
    </div>
    {highlights.map((h) => (
      <HighlightCard key={h.id} highlight={h} onGoTo={() => onGoTo(h)} onUpdate={onUpdate} />
    ))}
  </div>
)

export default PageGroup
