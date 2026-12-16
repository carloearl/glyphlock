# Project Eclipse party rooms

The browser campaign and the room host use the same deterministic rules in `src/game/party/rules.mjs`. The browser saves solo encounters under the signed-in player’s progress. The private host keeps separate, temporary co-op encounters in memory.

Run `node --test tests/party-rules.test.mjs` to play through the campaign and exercise three independent HTTP clients. Run `node tools/party-room-server.mjs` to start the reference host on loopback port 4141. Override the port with `PARTY_PORT`.

1. `POST /rooms` creates an opening encounter and returns its ID plus one private bearer ticket per seat. Give each client only its own ticket.
2. `GET /rooms/{id}` with the seat ticket in the Authorization header returns the current snapshot, including initiative, enemy intents, and revision. Reconnecting uses the same request and ticket.
3. `POST /rooms/{id}/commands` accepts the envelope below. The host binds the ticket to the seat, verifies the turn and target, resolves enemy actions, and returns the new snapshot. Retrying the same command ID and payload returns the current state. A stale command returns HTTP 409. Reload the snapshot before choosing another action.

```json
{"version":1,"room":"<room-id>","revision":0,"id":"<unique-command-id>","actor":"pilot","skill":"strike","target":"foe0"}
```

Receipts cover the most recent 24 commands. Older retries are rejected by revision. The host limits rooms to 64 and expires idle rooms after 30 minutes. The three-seat test covers ownership, simultaneous duplicate submissions, stale inputs, reconnect, and victory.

A public MMO would still need authenticated matchmaking, durable authoritative progression, shared-world presence and interest management, and concurrency/load testing. The local seat tickets and solo account saves are scoped to this development milestone.
