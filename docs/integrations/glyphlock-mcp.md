# GlyphLock AI connections

## Implementation and release state

GlyphLock's native Base44 App MCP server uses OAuth and eight specific tools: six artwork operations, a service status check, and an authenticated connection test. The [AI Connections feature](glyphlock-ai-connections.md) provides setup, test receipts, and an account-wide media access pause. It does not operate a separate OAuth server, forward browser cookies to an LLM, or grant an assistant general database access.

- Canonical repository: `carloearl/glyphlock`.
- Task branch: `feat/ai-connection-center`.
- Integrated source baseline: `0dc2f244b4832d7bc5cc8125feece5cb74d45070` (includes the prior media connector and subsequent upstream CI changes).
- Canonical Base44 app: `697a087fb354faebb72df54b`.
- Verified existing endpoint: **<https://glyphlock.io/api/mcp>**.
- Authentication after this configuration is published: OAuth, using `/login` and `/OAuthConsent`.

On December 18, 2026, a read-only `initialize` probe from the Base44 runtime reached that endpoint and returned HTTP 200, `text/event-stream`, protocol `2025-11-25`, and server name `Base44 App`. Its instructions described public read-only mode. This proves the endpoint exists; it does **not** prove that this branch's OAuth configuration or new tools are deployed. The previous source configuration contained `{"auth":"none"}`.

**Release status: the connection center passed local code gates; hosted required CI/review, publication, and authenticated external-client smoke evidence remain outstanding. Do not label a connector installed or live from a launch click, consent screen, or service status check.** See the [current validation record](glyphlock-ai-connection-center-validation.md), [baseline validation record](glyphlock-mcp-validation.md), and [feature contract](glyphlock-ai-connections.md). Record the exact commit, CI run, deployment, OAuth result, and tool results before changing release status.

## Tool contract

The contract lives in `base44/mcp/config.json`. Base44 advertises custom tools with an `invoke_` prefix, so the first configured name below is presented as `invoke_glyphlock_connection_status`. The configured verification ID remains `glyphlock_verify_connection`; connection prompts call its published MCP name, `invoke_glyphlock_verify_connection`.

| Configured tool | Backend handler | Inputs and result purpose |
|---|---|---|
| `glyphlock_connection_status` | `glyphlockMcpStatus` | No inputs. Reports the signed-in account and service configuration; distinguishes setup requirements from a confirmed client connection. |
| `glyphlock_verify_connection` | `glyphlockMcpVerifyConnection` | Required `challenge_id` and `challenge_code` from the signed-in connection page. Records an authenticated call for that account; provider identity remains unverified and transport is not attested. |
| `glyphlock_upload_artwork` | `glyphlockMcpUploadArtwork` | Required `name`, `content_base64`, `mime_type`. Non-interlaced PNG only; at most 8 MiB decoded and 16 million pixels. Fully decodes and checks the PNG before uploading promotional artwork; returns its owned image ID and actual file URL. |
| `glyphlock_list_images` | `glyphlockMcpListImages` | Optional `limit`, 1–50, default 20. Lists the signed-in user's image IDs. |
| `glyphlock_create_interactive_image` | `glyphlockMcpCreateInteractiveImage` | Required `image_id`, `target_url`; optional `label`, `publish`. Sets one full-image HTTPS link of at most 2,000 characters after URL normalization. `publish` defaults to `false`; `true` requests a tokenized public viewer URL. |
| `glyphlock_generate_qr` | `glyphlockMcpGenerateQr` | Required `payload_url`; optional `name`, `size` (256–2048, default 512). Creates and verifies an ordinary QR PNG, then saves an owned image. |
| `glyphlock_encode_stego` | `glyphlockMcpEncodeStego` | Required owned non-interlaced PNG `image_id` and `payload_url`; optional `name`. Produces a new image with a recoverable hidden payload. |
| `glyphlock_decode_stego` | `glyphlockMcpDecodeStego` | Required owned non-interlaced PNG `image_id`. Reports the recovered data, format, and actual integrity result. |

All input schemas reject unknown fields. IDs and artwork names are bounded to 160 characters. QR/steganography payload URLs are bounded to 2,048 characters; interactive destinations must fit 2,000 characters both before and after URL normalization so the saved link is not truncated. Upload base64 contains only file bytes, without a `data:` prefix, and `mime_type` must be `image/png`. JPEG and WebP uploads are outside this connector's first-release contract. Tool hosts can impose smaller request limits than the server's file limit; support for sending large attachments through each host must be verified separately. Existing images can be selected with `glyphlock_list_images`.

Steganography accepts original non-interlaced PNGs of at most 10 MiB and 16 million pixels, with no side exceeding 16,384 pixels. Interlaced PNGs are rejected before decompression; use GlyphLock's browser decoder on an interlaced original. Do not resave a PNG containing an existing hidden payload to change its encoding, because doing so can destroy the hidden bits.

The three outputs serve different purposes:

- A **visible QR PNG** can be read by an ordinary QR scanner.
- A **steganographic PNG** holds a hidden payload for GlyphLock's decoder. This is not encryption and does not make the hidden layer camera-scannable. Recompression or image editing can damage it. Legacy `GLQR_LEGACY` data has no checksum; `GLQR_V2` verification must report the actual checksum result.
- An **interactive image** is displayed by a web viewer containing the link. A standalone PNG or JPEG does not retain a clickable HTML link. Share the returned viewer URL, or place the image in a linked HTML element using the returned destination.

Do not open or follow a decoded payload automatically. It is untrusted data, even when its checksum is valid.

## Permission and business boundaries

Base44's native MCP defaults expose entities and agents omitted from its exclusions. This configuration therefore excludes every known entity name, including built-in `User`, and all known agents. Direct entity tools are unnecessary for this feature; the reviewed handlers own the business operations.

The source inventory is the union of:

- `base44/entities/` and `base44/agents/`;
- legacy `src/entities/` and `src/agents/`, when present;
- `config/base44-entities.json`;
- built-in `User`, even if no schema file declares it.

The baseline union contained 188 entity names and five agents. The connection center adds `AIConnectionAttempt` and `AIMediaAccessPause`, bringing exclusions to 190 entity names and five agents. Extra exclusions for legacy names are intentional. The prior live Base44 comparison covered 186 entity files and five agents. Source CI cannot discover future dashboard-only resources; repeat the comparison before publishing and commit any missing exclusions. Keep future schema changes in the same reviewed source workflow.

Custom handlers must verify the authenticated app user, restrict image access to its owner, validate URLs and file bytes, and retain the existing QR security decision. A score below 65 remains blocked. No assistant parameter overrides the score, claims ownership, chooses arbitrary entity names, invokes arbitrary backend functions, or elevates the caller's role.

Uploads in this workflow are public promotional artwork. Private identity evidence, API keys, credentials, payroll, venue financial data, and privileged configuration are outside the tool contract. Setting `publish:true` creates a public share link: anyone holding it can view the image. The link is a capability, not a password-protected publication.

The account-wide AI access pause denies the six media operations for new requests. Service status and connection testing remain available. Pausing does not revoke native OAuth tokens or remove a connector from an AI client. The connection manager is an authenticated app function and is not advertised as an MCP tool; clients cannot use the verification tool to change permissions. A test receipt records `proof_kind: authenticated_tool_call`, `provider_identity: unverified`, and `transport_attested: false`.

### Invariant review

No sales, GlyphBucks, contractor classification, payroll, ledger mode, or venue-scoping rule changes are part of this connector. The new tools must preserve INV-06 governed writes and auditability and INV-07 identity/secret boundaries. Direct native entity tools remain excluded so an assistant cannot sidestep domain validation. This is a material identity/API change and requires the repository's task-branch, pull-request, CI, review, deployment, and rollback gates.

## Local verification

Run the focused checks:

```sh
npm run check:mcp-exposure
npm run test:mcp-exposure
npm run test:mcp-media
```

`check:mcp-exposure` fails when inventories cannot be read, a new entity or agent is not excluded, authentication changes to anonymous, direct entity permissions appear, a custom handler is substituted, input objects accept unspecified fields, or an implementation is missing. It never edits exclusions automatically. Its fixture tests demonstrate those failure cases.

These scripts are registered in `.base44/ci-checks.json` and run through the existing `ci:base44` extension. No GitHub workflow permission change is needed. The release gate remains:

```sh
npm run ci:base44
npm run lint
npm run typecheck
npm run build
```

The current connection center passed all 45 configured `ci:base44` checks after upstream integration, including 12 exposure tests and 89 media/connection/share/frontend tests. Lint, typecheck, and build also exited 0. See the [current validation record](glyphlock-ai-connection-center-validation.md) for exact scope, warnings, and remaining live evidence. The [PR #71 record](glyphlock-mcp-validation.md) remains historical evidence for the prior connector. Local results do not verify live OAuth, storage integrations, scanning, publication, or deployed controls.

## Publish and connect

1. Review the complete diff and exclusions. Confirm the eight handlers exist and their input contracts match this configuration. Compare Base44's actual entity and agent inventory with the exclusions.
2. Complete the repository's required CI and owner review for protected scripts/package bindings. Merge through the normal protected-main process. Do not change or disable the governance checks to make this feature pass.
3. Publish the approved commit to the canonical Base44 app. Native App MCP access and tool changes become active on publication; committing this file alone is insufficient.
4. In Base44 Dashboard → MCP, verify **Sign in required · OAuth**, the intended tool set, and the connection URL. The verified existing URL is `https://glyphlock.io/api/mcp`; use the dashboard value if a later platform migration changes it.
5. Confirm unauthenticated access receives an OAuth discovery challenge and does not execute a private/write tool. Check the advertised protected-resource metadata and authorization server. Never accept HTML login output as an MCP success response.
6. Add the URL to an external client, complete account sign-in and consent, refresh tools, and perform the smoke checks below.

### ChatGPT

Open ChatGPT Plugins, use the plus button, and choose **Add custom MCP server**. Enter a name and the exact endpoint, choose OAuth, review the server information, and create the plugin. Install it, open a new conversation, and select it with `@`. Account/workspace policies may restrict custom connections. Metadata changes require refreshing the connection and testing again.

The connection uses the user's OAuth authorization. Do not paste a GlyphLock password, Base44 administrator token, browser cookie, or arbitrary API key into the MCP configuration. A private custom connection does not constitute a reviewed public plugin-directory listing.

### Claude

Open [Add GlyphLock to Claude](https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=GlyphLock&connectorUrl=https%3A%2F%2Fglyphlock.io%2Fapi%2Fmcp) to prefill the custom connector dialog. Alternatively, use Customize → Connectors → Add → Custom → Web and enter the same URL. Review the values, select OAuth, sign in to GlyphLock, and approve the presented tools. The link itself grants no access. Team/Enterprise administrators may need to add or allow the connector before members connect. Claude's remote connection originates in Anthropic's infrastructure, not in the user's local browser session.

### Cursor-compatible clients

For clients using `.cursor/mcp.json`, add this configuration at the project level or in the user's global MCP configuration and complete the client's OAuth sign-in:

```json
{
  "mcpServers": {
    "glyphlock": {
      "url": "https://glyphlock.io/api/mcp"
    }
  }
}
```

This is an endpoint configuration, not a credential. A cloud agent and a local editor can maintain separate sign-in state. Follow the current client documentation for its connection controls.

## Required live smoke evidence

Use a non-sensitive test artwork and a destination that passes the existing scanner. Record the tested commit and authenticated account context without retaining tokens or cookies.

| Check | Expected evidence |
|---|---|
| Signed out | OAuth discovery/authorization requirement; no app data or write tools executed anonymously. |
| Consent | Server-provided client display name and eight intended tools; denial returns without a grant; approval returns to the originating client. A display name is not proof of the provider's identity. |
| Tool discovery | Eight configured custom tools; no native entity or agent tools and no connection-manager tool. |
| Connection test | Expiring challenge accepted only for its owner; wrong/expired/cancelled codes fail. A receipt is an authenticated call, not provider or transport attestation. Compatible retries return the existing receipt. |
| AI access pause | All six media operations reject new requests while paused; status and testing remain available. Resume restores app permission without claiming new OAuth authorization. |
| Owner boundaries | Listing shows only caller-owned artwork; another account cannot read, encode, decode, or publish the first account's image by ID. |
| Upload | Valid non-interlaced PNG bytes save with an actual image ID; JPEG/WebP, interlaced PNGs, oversized input, invalid CRCs, and truncated images fail without a saved asset. |
| QR | Saved output decodes to the requested permitted URL. A blocked destination remains blocked and produces no successful asset. |
| Steganography | Encode/decode round trip returns the original permitted URL; integrity corruption fails verification; legacy format reports no checksum. |
| Draft link | `publish:false` prepares an owned draft and does not claim a public viewer exists; the saved normalized HTTPS destination exactly matches the requested link and is never silently truncated. |
| Published link | Explicit `publish:true` returns an actual viewer URL; the viewer opens the approved destination; invalid/revoked token fails. |
| Retry | Repeated compatible requests follow the handler's documented behavior without claiming unperformed work. |

A service status call or an HTTP 200 initialization response cannot substitute for these checks. If a URL is blocked by the scanner, record the decision; do not weaken the scanner to produce a green test.

## Production impact and rollback

Publication preserves the baseline OAuth configuration and direct entity/agent exclusions and adds the connection test tool. Native consent may require approval of the newly available tool. The app can also deny all six media operations for an account through its pause control. Public artwork storage and explicit image sharing remain the intended external content effects. The connector grants no new administrative, financial, payroll, role, or venue-management capability.

For a handler defect, publish a reviewed fix or set that custom tool's documented `disabled:true` flag and publish while retaining OAuth and all exclusions. For a wider incident, use supported client disconnect or platform access controls and record the observed result. Do not claim the app's pause control revokes OAuth tokens. Do not restore the earlier `auth:none` configuration as a rollback. Do not delete or make private-user data public to repair a tool call.

Record the last known-good deployed commit before release. If reverting application code, keep the hardened MCP configuration or replace it with a reviewed disabled configuration, and preserve enforcement for accounts that paused media access. Removing/unreadable MCP configuration on publish can stop OAuth connections, and restoring it does not restore those authorizations; clients may have to reconnect. A rollback must account for artwork already saved or links already issued instead of assuming code reversal undoes those effects.

## Primary platform references

- [Base44 App MCP: setup, publication, access, and connection behavior](https://docs.base44.com/Integrations/app-mcp).
- [Base44 MCP config fields and default exposure](https://docs.base44.com/developers/app-code/overview/project-structure#mcp-config).
- [Base44 backend handlers and shared modules](https://docs.base44.com/developers/backend/resources/backend-functions/overview).
- [ChatGPT custom MCP/plugin connection and testing](https://developers.openai.com/plugins/deploy/connect-chatgpt).
- [OpenAI OAuth and discovery requirements](https://developers.openai.com/plugins/build/auth).
- [Claude remote custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).
- [Claude custom connector install links](https://claude.com/docs/connectors/building/directory-vs-custom).
- [ChatGPT account disconnect controls](https://help.openai.com/en/articles/20001494-connecting-and-managing-app-accounts-in-chatgpt).
- [Claude connector disconnect controls](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities).
- [Cursor-compatible MCP configuration](https://cursor.com/docs/context/mcp) (redirects to the current vendor documentation).

References checked December 18, 2026. The actual deployed platform metadata and observed client results take precedence over assumptions about a URL or authentication state.
