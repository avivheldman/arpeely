# Page Summarizer

A Chrome extension + FastAPI backend that summarizes any web page using AI. Click a button, get a concise summary streamed back in real-time.

## Architecture

```
┌──────────────────────────────────────────────────────┐
│  Chrome Extension                                     │
│                                                       │
│  ┌──────────────┐    message     ┌─────────────────┐ │
│  │ Side Panel    │◄─────────────►│ background.js    │ │
│  │ sidepanel.js  │   (chrome     │ Service Worker   │ │
│  │ sidepanel.css │    runtime)   └────────┬────────┘ │
│  └──────┬───────┘                         │          │
│         │                        message  │          │
│         │                         ┌───────▼────────┐ │
│         │                         │ content.js     │ │
│         │                         │ extractor.js   │ │
│         │                         │ (in page tab)  │ │
│         │                         └────────────────┘ │
└─────────┼────────────────────────────────────────────┘
          │ POST /summarize/stream
          │ SSE: data: {"chunk": "..."}
          ▼
  ┌──────────────────┐         ┌──────────────────┐
  │  FastAPI Backend  │────────►│  Google Gemini   │
  │  router.py        │astream()│  (LangChain)     │
  │  summarizer.py    │◄────────│                  │
  └──────────────────┘         └──────────────────┘
```

**Extension** (Manifest V3 with Side Panel):
- `sidepanel/` — the UI lives in Chrome's native Side Panel (isolated from page DOM)
- `background.js` — service worker that opens the panel and relays messages
- `content/content.js` — lightweight message listener that triggers content extraction
- `lib/extractor.js` — extracts meaningful text from the page, stripping nav/footer/ads/scripts

**Backend** (Python / FastAPI):
- `app/api/router.py` — REST endpoints (`/summarize` and `/summarize/stream`)
- `app/services/summarizer.py` — LangChain pipeline with Google Gemini
- `app/config.py` — settings via Pydantic, loaded from `.env`

## Setup & Running

### Prerequisites

- Python 3.11+
- Google Chrome
- A Google AI API key ([get one here](https://aistudio.google.com/apikey))

### Backend

```bash
cd backend

# Create virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install dependencies
pip install -e .

# Configure API key
cp .env.example .env
# Edit .env and add your GOOGLE_API_KEY

# Run the server
uvicorn app.main:app --reload
```

The API will be available at `http://localhost:8000`. Verify with `http://localhost:8000/health`.

### Chrome Extension

1. Open Chrome and navigate to `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked** and select the `extension/` folder
4. Click the extension icon in the toolbar — a **Side Panel** opens with a "Summarize this page" button

### Configuration

All backend settings are configurable via environment variables in `backend/.env`:

| Variable | Default | Description |
|---|---|---|
| `GOOGLE_API_KEY` | (required) | Google AI Studio API key |
| `MODEL_NAME` | `gemini-2.0-flash` | Gemini model to use |
| `MAX_CONTENT_LENGTH` | `100000` | Max chars sent to the LLM |
| `MAX_OUTPUT_TOKENS` | `1024` | Max tokens in the summary |
| `CORS_ORIGINS` | `["*"]` | Allowed CORS origins |

## API Endpoints

### `GET /health`
Health check. Returns `{"status": "ok"}`.

### `POST /summarize`
Synchronous summarization. Waits for the full LLM response.

**Request:** `{"url": "...", "title": "...", "content": "..."}`

**Response:** `{"summary": "...", "model": "gemini-2.0-flash", "truncated": false}`

### `POST /summarize/stream`
Streaming summarization via Server-Sent Events. Returns tokens as they are generated.

**Request:** Same as `/summarize`

**Response:** SSE stream:
```
data: {"chunk": "First part of "}
data: {"chunk": "the summary..."}
data: {"done": true, "model": "gemini-2.0-flash", "truncated": false}
```

## Design Decisions & Tradeoffs

### Why Chrome Side Panel over content script injection?

The extension UI uses Chrome's Side Panel API rather than injecting a button and panel directly into the page DOM. This avoids several real-world problems:

- **CSS conflicts** — injected styles can clash with the host page's stylesheets
- **Z-index wars** — modals, sticky headers, and overlays on the page can cover injected UI
- **DOM interference** — page JavaScript could inadvertently modify or remove injected elements

The Side Panel runs in an isolated context, so it's immune to all of these. The tradeoff is slightly more complexity: a background service worker relays messages between the side panel and the content script (which still runs in the page to extract text). This message-passing pattern is the standard architecture for Manifest V3 extensions.

### Why SSE streaming over WebSockets or background tasks?

Large pages can produce prompts that take 10-30 seconds for the LLM to process. A plain HTTP request leaves the user staring at a spinner with no feedback. I evaluated three approaches:

- **Background tasks + polling** — server returns a task ID immediately, client polls for results. Simple REST semantics, but polling adds latency and wasted requests. No real-time feedback.
- **WebSockets** — full-duplex persistent connection. Overkill for this use case since we only need server→client streaming. Also harder to debug, scale, and has limited support in Manifest V3 service workers.
- **SSE via StreamingResponse** — the client sends a POST, the server streams back tokens as SSE events. LangChain natively supports `.astream()`, so this required minimal plumbing. The user sees the summary being "typed out" in real-time.

**SSE was the best fit** because it's HTTP-native, unidirectional (which is all we need), and works cleanly with LangChain's streaming API and Chrome's `fetch()` + `ReadableStream`.

### Why a separate `/summarize/stream` endpoint?

Rather than modifying the existing `/summarize` endpoint, I kept both:
- `/summarize` returns a standard JSON response — clean for testing, curl, and non-streaming clients
- `/summarize/stream` returns an SSE stream — used by the extension for real-time display

They have different response content types (JSON vs event-stream), so separate routes keep the API predictable.

### Content extraction strategy

The extractor uses a heuristic approach: it looks for semantic HTML containers (`<main>`, `<article>`, `[role="main"]`) first, then falls back to `document.body`. It strips noise elements (nav, footer, ads, cookie banners) by both tag name and common CSS selectors. This balances simplicity with effectiveness — a full Readability-style parser would be more robust but more code.

### LangChain as the LLM layer

LangChain adds a thin abstraction over the Gemini API. The benefit is that switching LLM providers (OpenAI, Anthropic, local models) requires changing only the model class in `summarizer.py` — the prompt template and streaming logic stay the same.

## Assumptions & Limitations

- **No authentication** — the API is open. In production, requests would be validated against the extension's origin.
- **Content truncation** — pages exceeding 100K characters are truncated before sending to the LLM. The response indicates when this happens.
- **Text-only extraction** — the extractor only pulls text content. Images, tables, and embedded media are not summarized.
- **Single model** — currently configured for Google Gemini only. The LangChain abstraction makes it straightforward to add other providers.
- **Local only** — designed to run on `localhost:8000`. Deploying to production would require HTTPS, proper CORS, rate limiting, and authentication.
