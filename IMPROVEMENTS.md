# Future Improvements

## Scaling the Backend

- **Redis caching by content hash** — Cache summaries keyed on hash url + content with TTL expiration. Eliminates redundant LLM calls for popular pages.
- **Queue-based LLM processing** — Decouple API servers from LLM inference with a task queue. API nodes accept requests and return immediately, dedicated workers handle inference. The two layers scale independently.
- **Token budget management** — Per-user token tracking with daily/hourly limits. Enables cost control at scale and tiered pricing. Extends the existing `max_output_tokens` config to per-user accounting.

## Smart Features
- **Image & visual content handling** — The extractor currently only pulls text. Collecting `<img>` src URLs, alt text, and captions would let the backend pass them to Gemini's multimodal input for summaries that describe visuals, not just text.
- **Content-type-aware summarization** — Detect page type (article, product, recipe, paper) via URL patterns or meta tags, then select a tailored prompt. A recipe should extract ingredients and steps; a product page should extract specs and pros/cons.
- **Follow-up Q&A** — Use the summery as contex for follow up questions
- **Summary history & semantic search** — Store summaries of the user
- **Multi-tab context** — Extract content from multiple open tabs and send as a batch to a `/summery/multi` endpoint. find the best hotel on 5 different websites."
