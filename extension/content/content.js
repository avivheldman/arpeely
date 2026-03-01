(() => {
  const API_BASE = "http://localhost:8000";

  if (document.getElementById("page-summarizer-btn")) return;

  const btn = document.createElement("button");
  btn.id = "page-summarizer-btn";
  btn.textContent = "✦ Summarize";
  btn.title = "Summarize this page with AI";
  document.body.appendChild(btn);

  const panel = document.createElement("div");
  panel.id = "page-summarizer-panel";
  panel.innerHTML = `
    <div class="ps-panel-header">
      <span class="ps-panel-title">Page Summary</span>
      <button class="ps-panel-close">&times;</button>
    </div>
    <div class="ps-panel-body">
      <p class="ps-placeholder">Click "Summarize" to get started.</p>
    </div>
  `;
  panel.classList.add("ps-hidden");
  document.body.appendChild(panel);

  const panelBody = panel.querySelector(".ps-panel-body");
  const closeBtn = panel.querySelector(".ps-panel-close");

  closeBtn.addEventListener("click", () => {
    panel.classList.add("ps-hidden");
  });

  btn.addEventListener("click", async () => {
    panel.classList.remove("ps-hidden");
    panelBody.innerHTML =
      '<div class="ps-loading"><div class="ps-spinner"></div><span>Summarizing…</span></div>';
    btn.disabled = true;

    try {
      const { url, title, content } = PageExtractor.extract();

      if (!content || content.trim().length === 0) {
        panelBody.innerHTML =
          '<p class="ps-error">No readable content found on this page.</p>';
        return;
      }

      const res = await fetch(`${API_BASE}/summarize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, title, content }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Server error (${res.status})`);
      }

      const data = await res.json();

      let html = `<div class="ps-summary">${formatSummary(data.summary)}</div>`;
      html += '<div class="ps-meta">';
      html += `<span>Model: ${data.model}</span>`;
      if (data.truncated) {
        html += '<span class="ps-warning">Content was truncated due to size limits.</span>';
      }
      html += "</div>";
      panelBody.innerHTML = html;
    } catch (err) {
      panelBody.innerHTML = `<p class="ps-error">Failed to summarize: ${escapeHtml(err.message)}</p>`;
    } finally {
      btn.disabled = false;
    }
  });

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
})();
