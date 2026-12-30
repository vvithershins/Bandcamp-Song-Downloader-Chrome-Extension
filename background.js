// Watch the network (what you see in DevTools > Network) for audio responses
// and tell the tab that requested them.
chrome.webRequest.onHeadersReceived.addListener(
  (details) => {
    const type = details.responseHeaders?.find((h) => h.name.toLowerCase() === "content-type");
    if (details.tabId < 0 || !type?.value?.toLowerCase().startsWith("audio/")) return;
    chrome.tabs.sendMessage(details.tabId, { type: "audio", url: details.url }).catch(() => {});
  },
  { urls: ["*://*.bcbits.com/*"] },
  ["responseHeaders"]
);

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg.type === "open") {
    chrome.tabs.create({ url: msg.url, index: sender.tab.index + 1 });
  } else if (msg.type === "save") {
    chrome.downloads.download({ url: msg.url, filename: msg.filename });
  }
});
