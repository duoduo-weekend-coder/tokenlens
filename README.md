# TokenLens

> View your AI API usage across OpenAI, Anthropic, Gemini, and Kimi — in one Chrome popup.

![TokenLens](icons/icon128.png)

## Features

- **One-click check** — validate all your API keys at once
- **Usage data** — shows today's token usage where providers expose it (OpenAI)
- **Quick dashboard links** — jump directly to each provider's usage page
- **Cross-Mac sync** — keys sync across your Macs via Chrome Sync
- **No backend** — all API calls go directly from your browser to the provider. Nothing is collected or sent elsewhere.

## Supported Providers

| Provider | Key Validation | Token Usage | Dashboard Link |
|---|---|---|---|
| OpenAI | ✅ | ✅ (today's tokens) | ✅ |
| Anthropic | ✅ | — (no public API) | ✅ |
| Gemini | ✅ | — (no public API) | ✅ |
| Kimi (Moonshot) | ✅ | — (no public API) | ✅ |

## Installation

### From Chrome Web Store (recommended)
*Coming soon*

### Load unpacked (developer mode)
1. Clone or download this repository
2. Go to `chrome://extensions`
3. Enable **Developer mode** (top right)
4. Click **Load unpacked** and select the `tokenlens` folder
5. Click the TokenLens icon in your toolbar and open Settings to add your API keys

## Privacy

API keys are stored in `chrome.storage.sync` (encrypted, tied to your Google account). They are never sent to any third-party server. Read the full [Privacy Policy](privacy.html).

## Contributing

PRs welcome. To add a new provider:
1. Add a file in `api/yourprovider.js` exporting `validateKey`, `fetchUsage`, and `DASHBOARD_URL`
2. Add the provider entry to the `PROVIDERS` array in `popup.js`
3. Add a settings field in `settings.html` and `settings.js`

## License

MIT
