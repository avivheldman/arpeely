# Future Improvements

## Origin Validation & Security Layer

Currently the backend accepts summarization requests from any source with no verification of the requesting origin.
In a production environment, we would implement an origin validation mechanism:

- The Chrome extension sends the page URL it's requesting to summarize
- The backend maintains an allowlist of trusted domains or validates the origin header against the actual request URL
- This prevents abuse scenarios where a malicious client sends arbitrary content to the summarization endpoint while claiming it came from a trusted page
- The CORS middleware would be tightened from `allow_origins=["*"]` to only accept requests from the specific Chrome extension origin (`chrome-extension://<EXTENSION_ID>`)

This creates a security layer where the server can verify that the content being summarized actually corresponds to the URL the user is browsing, rather than blindly trusting the client payload.

## Smarter Content Extraction

The current extractor uses heuristic DOM traversal — it works well for articles and blog posts but can struggle with:

- SPAs where content is loaded dynamically after the initial render
- Pages with content inside shadow DOM or iframes
- Complex layouts where the "main content" isn't in a semantic container

A more robust approach would integrate Mozilla's Readability library (used by Firefox Reader View) or use a headless DOM analysis pass to score content blocks by text density.

## Rate Limiting & Caching

- **Rate limiting** — protect the API from abuse with per-IP or per-session limits (e.g., using `slowapi` or Redis-backed middleware)
- **Response caching** — cache summaries by URL hash to avoid re-summarizing the same page. This saves API costs and gives instant results for repeat requests

## Multi-Provider LLM Support

The LangChain abstraction makes it straightforward to support multiple LLM providers (OpenAI, Anthropic, local models via Ollama). With a small configuration change, the backend could:

- Let users choose their preferred provider
- Fall back to a secondary provider if the primary is unavailable
- Support local models for privacy-sensitive use cases

## Error Recovery in Streaming

Currently, if the SSE stream fails mid-way (network drop, LLM error), the extension shows what was received plus an error. Improvements could include:

- Automatic retry with the accumulated context
- Partial summary persistence so the user doesn't lose what was already streamed
- A "retry" button that re-sends the same request
