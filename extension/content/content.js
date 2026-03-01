chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "extract") {
    const result = PageExtractor.extract();
    sendResponse(result);
  }
});
