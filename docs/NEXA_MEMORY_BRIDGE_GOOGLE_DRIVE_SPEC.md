# NEXA MEMORY BRIDGE — Google Drive Conversation Archive

Status: architecture specification / implementation foundation  
Product: NEXA INTERCONECT  
Owning modules: NEXA ONE (user experience), NEXA CONNECT (OAuth, Drive adapter, sync), Ecosystem Core (policy, audit)  
Branch: feature/nexa-memory-bridge-google-drive

## 1. Product objective

Give the account owner a durable, searchable, user-controlled cloud archive of their ChatGPT conversation history, stored in their own Google Drive and usable from Drive and NEXA.

The user must not need to upload an export into a ChatGPT conversation. NEXA should provide an import-to-cloud workflow: the owner obtains an official ChatGPT export, selects/shares the ZIP to NEXA, and NEXA validates, indexes, and writes the archive directly to the owner's Google Drive.

## 2. Critical source-access boundary

Google OAuth authorizes access to Google APIs only. Signing into NEXA with Google, or granting NEXA Drive access, does NOT grant access to ChatGPT account history. No supported official consumer ChatGPT-history API was identified in the research for this feature.

Therefore:
- Do not scrape ChatGPT web pages, reuse ChatGPT cookies/session tokens, automate private endpoints, or ask for ChatGPT passwords.
- Initial ingestion uses the official ChatGPT data export selected by the user inside NEXA.
- Keep the source adapter interface replaceable. If OpenAI later publishes an authorized history API or connector, add it as a separate adapter after security and policy review.
- Never label the archive complete until import coverage has been validated against the source export.

Official export documentation: https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data

## 3. User experience

NEXA ONE > Memória e Continuidade > Histórico de Conversas

1. Connect Google Account.
2. Explain the exact Drive permission requested and why.
3. User grants Google OAuth consent.
4. NEXA creates a visible folder: `NEXA INTERCONECT/Memory Bridge/ChatGPT History/`.
5. User chooses a ChatGPT export ZIP using Android document picker / share sheet.
6. NEXA validates the archive, previews account/export metadata and conversation count, and asks for confirmation before cloud upload.
7. NEXA imports conversations, attachments/metadata where supported, and creates a searchable index.
8. Show sync state, last successful import, imported/failed/skipped counts, and a coverage report.
9. Search by phrase, date, project, participant role, and conversation title; each result links to its source archive item and Drive file.
10. User can pause sync, disconnect Google, export the archive, or request deletion of NEXA-managed Drive files.

Never claim that the Google connection itself retrieves ChatGPT conversations.

## 4. Google authorization and Drive storage

Use Google OAuth 2.0 Authorization Code flow with PKCE where supported by the selected client, and a trusted NEXA CONNECT backend for token exchange and storage.

Preferred Drive scope: `https://www.googleapis.com/auth/drive.file`.
- NEXA creates and manages only the files/folders it creates or files explicitly selected/shared by the user.
- Use Google Picker / Android file picker for user-selected source files.
- Do not request broad `drive` or `drive.readonly` scopes for the initial feature.
- Do not use `drive.appdata` for the conversation archive: that folder is hidden from the user and other Drive apps, contrary to the user's requirement to see and use the archive in Drive.
- Request offline access only if background synchronization is enabled and the user explicitly opts in. Store refresh tokens encrypted server-side; never embed them in the APK, frontend, logs, or repository.
- Provide account disconnect and token revocation. On disconnect, stop background jobs and delete stored credentials; do not silently delete archive files.

Google documentation:
- OAuth scopes: https://developers.google.com/workspace/drive/api/guides/api-specific-auth
- Offline access: https://developers.google.com/identity/protocols/oauth2/web-server
- App data folder behavior: https://developers.google.com/workspace/drive/api/guides/appdata

## 5. Drive archive layout

```
NEXA INTERCONECT/
  Memory Bridge/
    ChatGPT History/
      manifest.json
      conversations/
        YYYY/
          <conversation-id>.json
      attachments/
        <stable-file-id>/
      indexes/
        conversations.json
        terms.json
      reports/
        import-<timestamp>.json
```

Keep the original export immutable as an optional source snapshot only when the user chooses to retain it. Normalize each conversation into a stable JSON representation while preserving original IDs, timestamps, message order, role, content parts, and available attachment references. Do not flatten multimodal data into misleading text.

For Drive interoperability, provide optional Markdown conversation views and a top-level README/index, but JSON remains the canonical machine-readable archive.

## 6. Data model and integrity

Each import run records:
- source export checksum and source filename;
- import timestamp and parser version;
- total conversations discovered;
- imported, updated, unchanged, skipped, and failed counts;
- attachment count and unsupported item count;
- coverage status and warnings.

Use stable source conversation IDs for idempotency. Re-importing the same export must not duplicate conversations. A newer export should update changed records and add new ones without deleting archived records unless the owner explicitly requests reconciliation and confirms deletions.

## 7. Search and continuity

NEXA should support:
- exact full-text search;
- semantic search using an independently replaceable embedding/index provider;
- filters by project, date range, title, and role;
- project timelines and decision extraction with links to source messages;
- citations/provenance for every recalled fact;
- confidence labels distinguishing verbatim source, structured extraction, and AI inference.

The search index may be cached locally for offline access, but the Drive archive remains the user's durable source of truth. Avoid indexing unrelated Drive files.

## 8. Security and governance

All Drive operations pass through the NEXA Permission Manager and Operation Gateway. Deny by default.

Required controls:
- explicit, revocable Google consent;
- least-privilege OAuth scopes;
- authenticated account-to-tenant binding;
- encryption in transit and encrypted token storage;
- optional client-side encryption for archive content, with clear explanation that it limits direct preview/search in Drive;
- no secrets in logs, analytics, crash reports, APK, or Git;
- per-operation audit events without storing access tokens;
- rate limits, retry/backoff, resumable uploads, checksum verification;
- user-visible retention, export, pause, disconnect, and deletion controls;
- no background import or cloud upload before explicit confirmation.

The feature must not access any unrelated Drive content. The user chooses the export and can see the destination folder.

## 9. Delivery phases and acceptance criteria

### Phase A — Design and safe import foundation
- Document this contract and threat model.
- Build a parser for the official export ZIP in a sandbox.
- Validate malformed ZIPs, large archives, duplicate IDs, missing fields, and unsupported content.
- Produce an import preview and coverage report without network access.

### Phase B — Google Drive connector
- Implement OAuth consent and account binding in NEXA CONNECT.
- Create the visible archive folder and upload a test manifest using `drive.file`.
- Verify read/write only for NEXA-managed/explicitly selected files.
- Test token expiry, refresh, disconnect, revocation, and denied permissions.

### Phase C — Archive and search
- Upload normalized conversation records with resumable transfer and checksum verification.
- Build full-text index and Drive links.
- Verify idempotent re-import and recovery after interrupted upload.

### Phase D — Continuous continuity
- Add opt-in background sync for newly selected exports or new supported official source adapters.
- Until an official direct ChatGPT history API exists, do not promise automatic capture of every new ChatGPT conversation. Refresh requires a new official export or another explicitly supported source.
- Add timeline, project mapping, and source-cited recall.

Acceptance gate: no phase is complete without tests for allowed and denied access, audit coverage, data integrity, disconnect/revocation, and documented limitations.

## 10. Explicit non-goals

- No bypass of ChatGPT authentication or private endpoints.
- No access to Google account data outside the selected Drive files and NEXA-created archive.
- No claim of real-time or complete ChatGPT history access unless a supported source proves it.
- No destructive reconciliation or deletion without a separate explicit confirmation.
- No credentials, OAuth secrets, or refresh tokens committed to Git.

## 11. Research references

- OpenAI ChatGPT data export: https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data
- Google Drive OAuth scopes: https://developers.google.com/workspace/drive/api/guides/api-specific-auth
- Google OAuth offline access: https://developers.google.com/identity/protocols/oauth2/web-server
- Google Drive appData folder: https://developers.google.com/workspace/drive/api/guides/appdata
