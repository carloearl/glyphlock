# GlyphLock AI Connections

Implementation branch: `feat/ai-connection-center`. Integrated source baseline: `0dc2f244b4832d7bc5cc8125feece5cb74d45070`, following the merged media connector from PR #71. This document describes the end-user feature at `/AIConnections`; it is not evidence of a deployed OAuth connection. Completed local checks and remaining live evidence are recorded in the [current validation record](glyphlock-ai-connection-center-validation.md).

## User journey and truthful states

The page helps a signed-in user choose an assistant, launch its supported setup surface, complete native GlyphLock authorization, and run a connection test. Users can also pause GlyphLock's AI media access for their entire account and open instructions to disconnect an individual assistant.

| Stage | What the app can establish |
|---|---|
| Service available | The existing service check confirms the configured endpoint and OAuth discovery. It does not establish installation in another product. |
| Setup opened | A supported assistant page or installation dialog was launched. Copying a URL or opening a tab grants no authorization. |
| Native authorization | Base44's consent flow displays the pending request and processes approval/denial. A client display name is not a verified provider identity. |
| Test pending | The server issued an expiring account-bound challenge; the user sends its verification prompt in the assistant. |
| Tool test received | GlyphLock received the correct challenge through an authenticated function call for the same app user. This is a timestamped test receipt, not proof of which provider or transport called it, or a continuously live connection. |
| AI access paused | New requests to the six media tools are denied for this account. OAuth tokens and client installations are not revoked. Existing requests may finish. |

The selected assistant name is the user's setup choice. Do not turn that label, an assistant's prose response, `User-Agent`, MCP `clientInfo`, or a browser callback into proof of provider identity. Do not render a list of test attempts as a list of active OAuth grants.

## Supported assistant launch and disconnect controls

| Assistant | Setup entry | Disconnect or stop use |
|---|---|---|
| ChatGPT | Open [ChatGPT Plugins](https://chatgpt.com/plugins), choose the plus button and **Add custom MCP server**, and paste `https://glyphlock.io/api/mcp`. Review OAuth setup and install the resulting plugin. No documented custom-server prefill link was found in the official setup guide. | **Settings → Plugins → GlyphLock**. Use **Connected accounts**, **Connection**, or the relevant more-options menu, then **Disconnect**. The launch button does not claim to open an undocumented settings route. |
| Claude | [Add GlyphLock to Claude](https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=GlyphLock&connectorUrl=https%3A%2F%2Fglyphlock.io%2Fapi%2Fmcp) opens the documented prefilled custom-connector dialog. The user reviews it, confirms, and completes OAuth. Provide the URL-copy/manual fallback. | Open [Customize → Connectors](https://claude.ai/customize/connectors), select GlyphLock, and choose **Disconnect** on its page or more-options menu. Organization setup can require an owner. |
| Cursor-compatible desktop clients | Use the documented `cursor://anysphere.cursor-deeplink/mcp/install` link. Its `name` parameter names the server; `config` is URL-encoded base64 of `JSON.stringify({ url: endpoint })`. Include the existing `mcp.json` fallback. | Open **Customize** and manage GlyphLock there. The server toggle disables its tools. A Cloud sign-in has its own **Log out** control; signing out locally does not sign out cloud agents. Removing a local configuration is not evidence that provider-side OAuth tokens were revoked. |

Cursor's official documentation currently redirects to the vendor's Grok Build documentation while retaining the `cursor://` install-link format. No settings-launch URL is assumed. Client availability and organization policy can prevent adding a custom server; show that as a setup limitation, not a successful connection.

## Backend contract

The native MCP surface contains eight reviewed tools. The new tool is:

```text
glyphlock_verify_connection → glyphlockMcpVerifyConnection
challenge_id: required string, 1–160, ^[A-Za-z0-9_-]{1,160}$
challenge_code: required string, exactly 64, ^[a-f0-9]{64}$
additionalProperties: false
```

Base44 advertises the configured name with its `invoke_` prefix. The manager's `verify_tool` value and the copied verification prompt use the published MCP name `invoke_glyphlock_verify_connection`; the configured ID above remains unchanged. `glyphlockConnectionManager` is a separate authenticated app function with `status`, `start`, `list`, `cancel`, and `set_access` actions. It is never advertised as an MCP tool. Neither a verification prompt nor an MCP tool can change the account's access setting.

`AIConnectionAttempt` and `AIMediaAccessPause` are excluded from native MCP entity access and disallow direct app-user CRUD. Server functions enforce the authenticated account boundary. The combined native configuration excludes 190 entity names and five agents; the exposure guard rejects an exposed manager or a verification schema that accepts permission fields or weakens challenge bounds.

### Verification

The server generates the test code, returns it once from `start`, and stores its hash. A pending attempt expires after ten minutes. The state model is `pending`, `verified`, `expired`, or `cancelled`. Verification uses an owner-bound conditional transition from a pending, unexpired attempt. Wrong codes, different accounts, expired pending attempts, and cancelled attempts cannot produce a new receipt. A compatible retry may return the existing receipt with `replayed:true`; it does not create a new authorization.

Every successful receipt explicitly reports:

```json
{
  "proof_kind": "authenticated_tool_call",
  "provider_identity": "unverified",
  "transport_attested": false
}
```

Keep raw challenge codes out of persisted records, logs, unrelated requests, and external launch URLs. The receipt's time is evidence of that test only. Do not replace native OAuth with this challenge or treat it as a credential for media operations.

### Account-wide pause

The media access check applies before work in upload, image listing, interactive-image creation/publication, QR generation, steganographic encoding, and steganographic decoding. Status and connection testing remain available so users can diagnose setup and return to the app. The control applies to all assistants using this account; resume restores that app permission without asserting a new OAuth grant.

The installed SDK's native `mcp` module exposes consent information and approval/denial, not a documented app-user grant-list or grant-revocation API. This implementation therefore makes no unsupported native revocation call. Native consent retains the existing opaque `ctx` handling, conditional bearer/cookie authentication, authenticated response gating, and platform-provided redirect.

## Validation and release

Run `npm run ci:base44`, `npm run lint`, `npm run typecheck`, and `npm run build` for the exact proposed commit. The prior [baseline validation](glyphlock-mcp-validation.md) does not cover this feature. Verify challenge ownership, expiry, cancellation, conditional consumption and replay behavior; check pause/resume on all six media tools; and confirm the manager and new entities remain excluded from MCP.

After approved publication, test launch, native authorization approval/denial, refresh, verification, pause, resume, and client-side disconnect in real client accounts. Review desktop and mobile behavior, including blocked popups, failed clipboard access, returning from the assistant, expired codes, errors, and keyboard navigation. Record actual observations; no source-only or mocked result establishes a live client connection.

This material permissions change preserves INV-06 governed writes/audits and INV-07 identity boundaries. It changes no financial, venue, payroll, GlyphBucks, or contractor-classification behavior. Rollback must retain native OAuth, entity/agent exclusions, and existing pause enforcement; disabling a setup page alone must not silently re-enable paused accounts. Disable the verification tool or correct its handler through the reviewed release path as needed. Client installations, native grants, previously uploaded artwork, and public shares require their own observed cleanup actions.

## Primary sources

- [Base44 App MCP, publication and per-user permissions](https://docs.base44.com/Integrations/app-mcp).
- Local installed SDK: `node_modules/@base44/sdk/dist/modules/mcp.types.d.ts` and `mcp.js` define `getConsentInfo` and `respondToConsent`; `client.js` defines request authentication propagation.
- [ChatGPT custom MCP setup](https://developers.openai.com/plugins/deploy/connect-chatgpt).
- [ChatGPT account management and disconnect](https://help.openai.com/en/articles/20001494-connecting-and-managing-app-accounts-in-chatgpt).
- [Claude custom install-link contract](https://claude.com/docs/connectors/building/directory-vs-custom).
- [Claude connector management and disconnect](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities).
- [Cursor-compatible install-link contract](https://cursor.com/docs/context/mcp/install-links) and [MCP settings/sign-in behavior](https://cursor.com/docs/context/mcp).

References checked December 18, 2026. No undocumented grant endpoint or client install callback is assumed.
