import type { HighlightAnchor } from "~types"

const CONTEXT_LENGTH = 32

// Build a CSS selector path from <body> down to `el` using tag name +
// nth-of-type at each level, so it still resolves after minor DOM changes.
const getSelectorPath = (el: Element): string => {
  if (el === document.body) return "body"

  const parts: string[] = []
  let current: Element | null = el

  while (current && current !== document.body) {
    const parent = current.parentElement
    if (!parent) break
    const tag = current.tagName.toLowerCase()
    const siblings = Array.from(parent.children).filter(
      (c) => c.tagName === current!.tagName
    )
    const index = siblings.indexOf(current) + 1
    parts.unshift(siblings.length > 1 ? `${tag}:nth-of-type(${index})` : tag)
    current = parent
  }

  parts.unshift("body")
  return parts.join(" > ")
}

const elementOf = (node: Node): Element | null =>
  node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement

// Capture enough about a selection Range to re-find it on a later visit:
// the containing element, the character offsets of the text within it,
// and a bit of surrounding context to disambiguate repeated text.
export const serializeRange = (range: Range): HighlightAnchor | null => {
  const container = elementOf(range.commonAncestorContainer)
  if (!container) return null

  const fullText = container.textContent ?? ""

  const startRange = document.createRange()
  startRange.setStart(container, 0)
  startRange.setEnd(range.startContainer, range.startOffset)
  const startOffset = startRange.toString().length

  const text = range.toString()
  const endOffset = startOffset + text.length

  return {
    selector: getSelectorPath(container),
    startOffset,
    endOffset,
    prefix: fullText.slice(Math.max(0, startOffset - CONTEXT_LENGTH), startOffset),
    suffix: fullText.slice(endOffset, endOffset + CONTEXT_LENGTH)
  }
}

// Wrap each text node intersecting `range` in its own <mark>, so the
// highlight survives even if the selection spans multiple elements.
export const wrapHighlightRange = (range: Range, id: string, color: string): boolean => {
  const root = range.commonAncestorContainer
  const walkRoot = root.nodeType === Node.TEXT_NODE ? root.parentNode : root
  if (!walkRoot) return false

  const walker = document.createTreeWalker(walkRoot, NodeFilter.SHOW_TEXT)
  const textNodes: Text[] = []
  let node = walker.nextNode() as Text | null
  while (node) {
    if (node.nodeValue && range.intersectsNode(node)) {
      textNodes.push(node)
    }
    node = walker.nextNode() as Text | null
  }

  if (textNodes.length === 0) return false

  let wrapped = false
  textNodes.forEach((textNode) => {
    const start = textNode === range.startContainer ? range.startOffset : 0
    const end = textNode === range.endContainer ? range.endOffset : textNode.length
    if (start >= end) return

    let target = textNode
    if (start > 0) target = target.splitText(start)
    if (end - start < target.length) target.splitText(end - start)

    const mark = document.createElement("mark")
    mark.dataset.highlightId = id
    mark.className = "marginalia-highlight"
    mark.style.backgroundColor = color
    mark.style.color = "inherit"
    target.parentNode?.insertBefore(mark, target)
    mark.appendChild(target)
    wrapped = true
  })

  return wrapped
}

const rangeFromTextOffsets = (container: Element, start: number, end: number): Range | null => {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
  let pos = 0
  let startNode: Text | null = null
  let startOffset = 0
  let endNode: Text | null = null
  let endOffset = 0

  let node = walker.nextNode() as Text | null
  while (node) {
    const len = node.length
    if (startNode === null && pos + len >= start) {
      startNode = node
      startOffset = start - pos
    }
    if (endNode === null && pos + len >= end) {
      endNode = node
      endOffset = end - pos
      break
    }
    pos += len
    node = walker.nextNode() as Text | null
  }

  if (!startNode || !endNode) return null

  const range = document.createRange()
  range.setStart(startNode, startOffset)
  range.setEnd(endNode, endOffset)
  return range
}

// Re-find the Range for a stored highlight. Searches the anchor's container
// for every occurrence of the highlighted text, then picks the occurrence
// whose surrounding context best matches what was originally recorded.
export const findRangeForAnchor = (anchor: HighlightAnchor, text: string): Range | null => {
  let container: Element | null
  try {
    container = document.querySelector(anchor.selector)
  } catch {
    container = null
  }
  if (!container || !text) return null

  const fullText = container.textContent ?? ""

  const occurrences: number[] = []
  let from = 0
  while (true) {
    const found = fullText.indexOf(text, from)
    if (found === -1) break
    occurrences.push(found)
    from = found + 1
  }
  if (occurrences.length === 0) return null

  let best = occurrences[0]
  let bestScore = -1
  for (const index of occurrences) {
    const prefix = fullText.slice(Math.max(0, index - anchor.prefix.length), index)
    const suffix = fullText.slice(index + text.length, index + text.length + anchor.suffix.length)
    const score =
      (prefix === anchor.prefix ? 1 : 0) +
      (suffix === anchor.suffix ? 1 : 0) +
      (index === anchor.startOffset ? 1 : 0)
    if (score > bestScore) {
      bestScore = score
      best = index
    }
  }

  return rangeFromTextOffsets(container, best, best + text.length)
}
