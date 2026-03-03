const API_BASE = "http://localhost:8000";

const btn = document.getElementById("summarize-btn");
const output = document.getElementById("output");

btn.addEventListener("click", async () => {
  btn.disabled = true;
  output.innerHTML =
    '<div class="sp-loading"><div class="sp-spinner"></div><span>Extracting page content…</span></div>';

  try {
    const content = await getPageContent();

    if (!content?.content || content.content.trim().length === 0) {
      output.innerHTML = '<p class="sp-error">No readable content found on this page.</p>';
      return;
    }

    output.innerHTML =
      '<div class="sp-loading"><div class="sp-spinner"></div><span>Summarizing…</span></div>';

    await streamSummary(content);
  } catch (err) {
    output.innerHTML = `<p class="sp-error">Failed to summarize: ${escapeHtml(err.message)}</p>`;
  } finally {
    btn.disabled = false;
  }
});

function getPageContent() {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ type: "extract-content" }, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else if (response?.error) {
        reject(new Error(response.error));
      } else {
        resolve(response);
      }
    });
  });
}

async function streamSummary({ url, title, content }) {
  const res = await fetch(`${API_BASE}/summarize/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, title, content }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Server error (${res.status})`);
  }

  output.innerHTML = '<div class="sp-summary"></div>';
  const summaryEl = output.querySelector(".sp-summary");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop();

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const data = JSON.parse(line.slice(6));

      if (data.error) {
        throw new Error(data.error);
      }

      if (data.chunk) {
        summaryEl.textContent += data.chunk;
      }

      if (data.done) {
        summaryEl.innerHTML = formatSummary(summaryEl.textContent);
        let meta = '<div class="sp-meta">';
        meta += `<span>Model: ${escapeHtml(data.model)}</span>`;
        if (data.truncated) {
          meta += '<span class="sp-warning">Content was truncated due to size limits.</span>';
        }
        meta += "</div>";
        output.insertAdjacentHTML("beforeend", meta);
      }
    }
  }
}

function formatSummary(text) {
  return text
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("");
}

function escapeHtml(str) {
  const el = document.createElement("span");
  el.textContent = str;
  return el.innerHTML;
}
