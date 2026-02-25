# Future Improvements

## Origin Validation & Security Layer

Currently the backend accepts summarization requests from any source with no verification of the requesting origin.
In a production environment, we would implement an origin validation mechanism:

- The Chrome extension sends the page URL it's requesting to summarize
- The backend maintains an allowlist of trusted domains or validates the origin header against the actual request URL
- This prevents abuse scenarios where a malicious client sends arbitrary content to the summarization endpoint while claiming it came from a trusted page
- The CORS middleware would be tightened from `allow_origins=["*"]` to only accept requests from the specific Chrome extension origin (`chrome-extension://<EXTENSION_ID>`)

This creates a security layer where the server can verify that the content being summarized actually corresponds to the URL the user is browsing, rather than blindly trusting the client payload.
