# NEXA Memory Bridge — importer and local search (MVP)

This module is the first executable slice of the Memory Bridge. It accepts a **user-selected, already-parsed ChatGPT export JSON** and converts it into a stable, searchable archive representation.

## Current capabilities

- Reads common ChatGPT export shapes: a conversation array, `{ "conversations": [...] }`, or a single conversation with `mapping`.
- Preserves conversation/message IDs, titles, roles, timestamps, text and a flag for multimodal message parts.
- Rejects missing and duplicate conversation IDs instead of silently losing records.
- Searches conversation titles and message text and returns source message IDs with short excerpts.
- Produces a coverage report that explicitly refuses to claim completeness without comparing the original export.

## Run

Requires Node.js 20+.

```sh
node --test test/memory-bridge.test.js
```

## Explicit non-capabilities

- This does not connect to ChatGPT account servers or bypass their access controls.
- Google sign-in does not grant ChatGPT history access.
- This slice does not yet parse ZIP files, upload to Google Drive, perform OAuth, or synchronize in the background.
- Multimodal binary attachments are not extracted; metadata is flagged where detected.
- Do not pass credentials, cookies, session tokens, or private account data to this module.

Next implementation steps: ZIP ingestion with size/path limits, user preview and confirmation, encrypted Drive integration using least-privilege OAuth, and end-to-end tests.
