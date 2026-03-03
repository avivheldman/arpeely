import { extract } from "./extractor.js";

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "extract") {
    setTimeout(() => {
      sendResponse(extract());
    }, 1500);
    return true;
  }
});
