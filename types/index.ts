export type HighlightColor = "yellow" | "green" | "pink" | "blue"

export const HIGHLIGHT_COLORS: Record<HighlightColor, string> = {
  yellow: "#fde68a",
  green: "#bbf7d0",
  pink: "#fbcfe8",
  blue: "#bae6fd"
}

export const HIGHLIGHT_COLOR_ORDER: HighlightColor[] = ["yellow", "green", "blue", "pink"]

// Enough information to re-find the highlighted text on a future visit to the page.
export interface HighlightAnchor {
  selector: string
  startOffset: number
  endOffset: number
  prefix: string
  suffix: string
}

export interface Highlight {
  id: string
  url: string
  pageTitle: string
  text: string
  note: string
  color: HighlightColor
  createdAt: string
  anchor: HighlightAnchor
}

export interface ScrollToHighlightMessage {
  type: "SCROLL_TO_HIGHLIGHT"
  id: string
}
