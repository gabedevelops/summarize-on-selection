# Summarize On Selection

Firefox and Chrome extension by Gabe Vaskevich (`personal@gabevaskevich.com`). Select text, or summarize the whole page, then read the result in an overlay and ask follow-up questions.

This repository is a maintained fork of [Belagum/summarize-on-select](https://github.com/Belagum/summarize-on-select). Public source: [github.com/gabedevelops/summarize-on-selection](https://github.com/gabedevelops/summarize-on-selection).

## What it does

1. Select text and use the floating button, **Alt+N**, or right-click **Summarize selection**.
2. Or right-click **Summarize this page** to collect the page text.
3. The overlay opens first and shows the model that will be used. Press **Summarize** to start.
4. After the summary arrives, use the chat box to ask about the summary or the source. Hover a posted question and use the pencil to edit it. If the text changed, the reply is sent again from that edited question.

Supported providers: OpenAI, Anthropic Claude, Google Gemini, DeepSeek, Qwen, xAI Grok, Mistral, OpenRouter, and any OpenAI-compatible custom endpoint.

## Privacy and API keys

API keys stay in local browser storage and are sent only to the provider you configured. The extension has no developer backend and does not log API keys.

Read [PRIVACY.md](PRIVACY.md) for the full policy: [github.com/gabedevelops/summarize-on-selection/blob/main/PRIVACY.md](https://github.com/gabedevelops/summarize-on-selection/blob/main/PRIVACY.md).

### How to verify that keys are not logged

1. Open `src/shared/storage.ts`. Keys are saved with `storage.local`, not sync storage.
2. Open `src/providers/adapters/`. Each adapter puts the key only on the request to the selected provider.
3. Open `src/background/summarize-session.ts`. The debug log records the provider, model, URL, and HTTP status. It does not record headers or bodies.
4. Open `src/shared/debuglog.ts`. `redact()` masks bearer tokens and key-shaped strings before a line is stored. Overlay error text uses the same redaction.
5. Run `npm test`. `tests/debuglog.test.ts` checks that sample keys never appear in the copyable log.
6. After installing, open the add-on debugger, summarize a page, and confirm the request goes only to your provider host.
7. If a request fails, click **Copy logs**. The copied text should not contain your API key.

## Install

### Firefox

Install from Firefox Add-ons after the listing is published, or load `summarize-on-select-firefox.zip` temporarily from `about:debugging`.

### Chrome

1. Unzip `summarize-on-select-chrome.zip`.
2. Open `chrome://extensions/`, enable Developer mode, and choose **Load unpacked**.

## Setup

1. Open the extension settings.
2. Choose a provider, paste your API key, and click **Save & connect**.
3. Choose a model, summary language, and compression level.

## Development

```bash
npm install
npm run build
npm run package
npm run typecheck && npm run lint && npm test
```

`npm run package` writes `summarize-on-select-firefox.zip` and `summarize-on-select-chrome.zip`.

### AMO source build

Reviewers can rebuild the packaged add-on from this repository:

- OS used for the published build: Windows 10
- Node.js 24.12.0, npm 11.6.2
- Commands:

```bash
npm ci
npm run package
```

The Firefox package is `summarize-on-select-firefox.zip`. Built files are produced in `dist/` and `build/firefox/`.

## License

Apache-2.0. Original work copyright 2025 Vova Orig. Fork maintenance copyright 2026 Gabe Vaskevich. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
