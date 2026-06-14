import { getHighlightsForUrl } from "~lib/storage"

const ACCENT = "#d97757"

const updateBadgeForTab = async (tabId: number): Promise<void> => {
  try {
    const tab = await chrome.tabs.get(tabId)
    if (!tab.url) {
      await chrome.action.setBadgeText({ text: "", tabId })
      return
    }
    const highlights = await getHighlightsForUrl(tab.url)
    await chrome.action.setBadgeText({
      text: highlights.length > 0 ? String(highlights.length) : "",
      tabId
    })
    await chrome.action.setBadgeBackgroundColor({ color: ACCENT, tabId })
  } catch {
    // Tab may have closed before we got to it.
  }
}

const refreshActiveTab = async (): Promise<void> => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (tab?.id !== undefined) await updateBadgeForTab(tab.id)
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.action.setBadgeText({ text: "" })
})

chrome.tabs.onActivated.addListener(({ tabId }) => {
  updateBadgeForTab(tabId)
})

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "complete" || changeInfo.url) {
    updateBadgeForTab(tabId)
  }
})

// Highlights added/removed (e.g. from the content script) should refresh
// the badge for whichever page is currently active.
chrome.storage.onChanged.addListener((changes) => {
  if (changes.highlights) refreshActiveTab()
})
