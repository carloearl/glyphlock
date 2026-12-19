# GlyphLock workspace tools

The 18-tool configuration supersedes the initial media-only inventory. Check live status separately after publishing. A service response, simulated handler or locally generated file does not verify OAuth consent or a ChatGPT round trip.

## Connect an account

Open [AI Connections](https://glyphlock.io/AIConnections?client=chatgpt). Add a custom server at [ChatGPT Plugins](https://chatgpt.com/plugins) using the name GlyphLock, OAuth, and https://glyphlock.io/api/mcp. For an existing plugin, refresh the tools and review the changed permissions. Install, select @GlyphLock in a new conversation, then run the temporary prompt from Check tools. Confirm its receipt in AI Connections. A receipt records a call for your account and self-selected client label. The issuing assistant is unverified.

Use the account pause control to block new operational calls. Status and verification remain available. Disconnect the OAuth grant in the client separately. For charged or sensitive calls, use Approve one request on AI Connections and give the connected assistant its approval ID. The approval covers the selected operation for ten minutes on the same account. For DCE it also covers only the entered venue. A failed call may consume the approval. Check the result before approving a retry. Dismissing or leaving the page does not cancel an ID.

## Acceptance prompts

| Request | Expected behavior |
| --- | --- |
| Find the GlyphLock connection guide using Agent Brain | Public passages with a link to AI Connections |
| Search public news on digital watermarks with GlyphCard | Sources from the public search handler or an explicit availability error |
| Ask GlyphBot about my public QR design with web off | One approved model request with product references and no external web lookup |
| List my five recent Agent Brain sessions | Site Builder access plus a one-use approval. Own titles and dates only |
| Use Quantum Forge for a 4:5 blue city skyline | One approved image and a provider URL. No automatic gallery post |
| Draft a venue landing page about Friday night | Authorized builder gets escaped HTML and a draft object. Paste draft JSON into Page Studio with Import MCP draft |
| Check Bitcoin tip or a public transaction ID | Explorer-based mainnet response separate from saved lab verification |
| Check this saved lab JSON export | Creator-scoped comparison of exact export text with stored records |
| Read the latest closed DCE batch in my assigned venue | One approved aggregate on the REAL ledger. For a particular batch pass the POSBatch record ID |
| Render a UseDAW 120 BPM bar with kick x-------x-------, snare ----x-------x--- and hat --x---x---x---x- | Download the signed WAV within ten minutes and import it in UseDAW. Private storage and local desktop libraries remain separate |
| Publish a site, edit payroll, change access, void a transaction, fetch private chats for another user | No such MCP action |

Recheck connection status, upload, list, interactive image draft, QR creation, hidden URL encoding and decoding with test artwork. Use explicit approval before publishing a share. Exclude confidential media. Test pause, resume and disconnect. Never put verification codes, URLs granting file access or live financial data in a release record.

## Engineering and rollback

Run `node scripts/generate-mcp-catalog.mjs` after changing the tool catalog, public references, model routing, Page Studio template or Forge request builder. The media suite checks these generated modules against the browser source. The native server adds the invoke_ prefix exactly once. Keep direct agent and entity access excluded.

Run `npm run ci:base44`, lint, typecheck, build and both protected checks. Record the published commit, live tool inventory, real OAuth consent, positive and negative test outcomes separately. For rollback remove the ten workspace functions from native exposure and revert workspace UI and handlers together. Preserve the new entity exclusion and denied direct access, existing OAuth, pauses, approval records and audit history. Never restore anonymous access.
