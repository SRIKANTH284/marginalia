import type { Highlight } from "~types"

const KEY = "highlights"

export const getHighlights = async (): Promise<Highlight[]> => {
  const result = await chrome.storage.local.get(KEY)
  return result[KEY] ?? []
}

export const getHighlightsForUrl = async (url: string): Promise<Highlight[]> => {
  const all = await getHighlights()
  return all.filter((h) => h.url === url)
}

export const addHighlight = async (highlight: Highlight): Promise<void> => {
  const all = await getHighlights()
  all.unshift(highlight)
  await chrome.storage.local.set({ [KEY]: all })
}

export const updateHighlightNote = async (id: string, note: string): Promise<void> => {
  const all = await getHighlights()
  const idx = all.findIndex((h) => h.id === id)
  if (idx !== -1) {
    all[idx] = { ...all[idx], note }
    await chrome.storage.local.set({ [KEY]: all })
  }
}

export const deleteHighlight = async (id: string): Promise<void> => {
  const all = await getHighlights()
  await chrome.storage.local.set({ [KEY]: all.filter((h) => h.id !== id) })
}

// Quote-escape a value for CSV and neutralize leading characters that
// spreadsheet apps treat as formulas (CSV injection).
const csvField = (value: string): string => {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value
  return `"${safe.replace(/"/g, '""')}"`
}

export const exportToCSV = (highlights: Highlight[]): void => {
  const headers = ["Page Title", "URL", "Highlighted Text", "Note", "Color", "Date"]
  const rows = highlights.map((h) => [
    csvField(h.pageTitle),
    csvField(h.url),
    csvField(h.text),
    csvField(h.note),
    csvField(h.color),
    csvField(new Date(h.createdAt).toLocaleString())
  ])
  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
  downloadFile(csv, `marginalia-highlights-${dateStamp()}.csv`, "text/csv")
}

export const exportToMarkdown = (highlights: Highlight[]): void => {
  const byUrl = new Map<string, Highlight[]>()
  for (const h of highlights) {
    const list = byUrl.get(h.url) ?? []
    list.push(h)
    byUrl.set(h.url, list)
  }

  const sections = Array.from(byUrl.entries()).map(([url, items]) => {
    const title = items[0].pageTitle || url
    const body = items
      .map((h) => {
        const quote = `> ${h.text.replace(/\n/g, "\n> ")}`
        return h.note ? `${quote}\n\n${h.note}` : quote
      })
      .join("\n\n")
    return `## [${title}](${url})\n\n${body}`
  })

  const markdown = sections.join("\n\n---\n\n")
  downloadFile(markdown, `marginalia-highlights-${dateStamp()}.md`, "text/markdown")
}

const dateStamp = (): string => new Date().toISOString().split("T")[0]

const downloadFile = (content: string, filename: string, type: string): void => {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
