# Privacy

Summarize On Selection is maintained by Gabe Vaskevich (`personal@gabevaskevich.com`).

## What the extension does with your data

- API keys stay in the browser's local extension storage (`storage.local`). They are not synced, and they are not sent to the developer.
- When you press **Summarize** or **Chat**, the selected text or page text, plus any follow-up question, is sent only to the AI provider you configured.
- The extension has no analytics, no telemetry server, and no developer backend.

## API keys are not logged

The diagnostic log records the provider, model, request URL, HTTP status, and error text. It does not record request headers or bodies. Before a line is stored, `redact()` masks bearer tokens, common key prefixes, and key fields. Error messages shown in the overlay are passed through the same redaction.

## How to verify this yourself

1. Read the source:
   - `src/shared/storage.ts` stores keys in `storage.local`.
   - `src/providers/adapters/` attaches a key only to the chosen provider request.
   - `src/background/summarize-session.ts` logs the URL and status, never headers or the key.
   - `src/shared/debuglog.ts` redacts secrets before they enter the copyable log.
2. Build from source with `npm install && npm test && npm run package`.
3. In Firefox, open the add-on debugger and watch network traffic. Summarize requests should go only to the provider host you configured, such as `api.openai.com`.
4. After a failed request, use **Copy logs**. The copied text should not contain your API key.

## Contact

Open an issue at [github.com/gabedevelops/summarize-on-selection/issues](https://github.com/gabedevelops/summarize-on-selection/issues), or email `personal@gabevaskevich.com`.
