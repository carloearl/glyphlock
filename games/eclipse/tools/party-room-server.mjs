// Loopback co-op reference host. Its in-memory rooms never write campaign saves.
import http from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { SEATS, commandFor, createBattle, currentUnit, resolveTurn } from '../src/game/party/rules.mjs';
const mint = () => randomBytes(24).toString('base64url');
const BAD = 'Invalid room or ticket';
const TTL = 30 * 60 * 1000;
async function body(req) {
  let s = '';
  for await (const chunk of req) {
    s += chunk;
    if (s.length > 4096) throw Error('Request too large');
  }
  return JSON.parse(s || '{}');
}
export function roomServer() {
  const rooms = new Map();
  return http.createServer(async (req, res) => {
    const send = (status, data) => {
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(data));
    };
    try {
      if (req.headers.origin) return send(403, { error: 'Use the private room client' });
      for (const [id, r] of rooms) if (Date.now() - r.active > TTL) rooms.delete(id);
      if (req.method === 'POST' && req.url === '/rooms') {
        if (rooms.size >= 64) return send(503, { error: 'Rooms full' });
        const id = randomUUID(),
          tickets = Object.fromEntries(SEATS.map((seat) => [seat, mint()]));
        rooms.set(id, { tickets, snapshot: createBattle({ id }), active: Date.now() });
        return send(201, { id, tickets });
      }
      const match = /^\/rooms\/([a-f0-9-]+)(\/commands)?$/.exec(req.url || '');
      const room = match && rooms.get(match[1]);
      if (!room) return send(404, { error: BAD });
      const ticket = (req.headers.authorization || '').replace(/^Bearer /, '');
      const seat = SEATS.find((k) => room.tickets[k] === ticket);
      if (!seat) return send(403, { error: BAD });
      room.active = Date.now();
      if (req.method === 'GET' && !match[2]) return send(200, { seat, snapshot: room.snapshot });
      if (req.method !== 'POST' || !match[2]) return send(405, { error: 'Method unavailable' });
      const cmd = await body(req);
      let next = resolveTurn(room.snapshot, cmd, seat);
      while (next.status === 'active' && currentUnit(next).side === 'foe') {
        next = resolveTurn(
          next,
          commandFor(next, 'intent', currentUnit(next).intent.target, 'host-' + next.revision),
          'director',
        );
      }
      room.snapshot = next;
      return send(200, { seat, snapshot: next });
    } catch (err) {
      return send(409, { error: err.message });
    }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const host = roomServer();
  host.listen(Number(process.env.PARTY_PORT || 4141), '127.0.0.1', () =>
    console.log('Private party rooms at http://127.0.0.1:' + host.address().port),
  );
}
