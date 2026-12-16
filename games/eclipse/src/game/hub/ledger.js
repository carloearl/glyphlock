/*
 * Trades are settled on the server, then recorded in each player's ledger: which item ids went
 * out and which items came in. Every saved copy of the progress carries `ledgerSeen`, the last
 * entry already applied to it, so a copy that was open on a phone during a trade catches up the
 * next time it saves or pings the deck. Applying an entry twice changes nothing.
 */

export function applyLedger(progress, entries = []) {
  const base = progress && typeof progress === 'object' ? progress : {};
  const seen = Number(base.ledgerSeen) || 0;
  const todo = (Array.isArray(entries) ? entries : [])
    .filter((e) => e && Number(e.seq) > seen)
    .sort((a, b) => a.seq - b.seq);
  if (!todo.length) return progress;
  let armory = Array.isArray(base.armory) ? [...base.armory] : [];
  let vault = Array.isArray(base.vault) ? [...base.vault] : [];
  const ops = {};
  Object.entries(base.ops || {}).forEach(([id, op]) => {
    ops[id] = { ...op, equipped: { ...(op?.equipped || {}) } };
  });
  let last = seen;
  todo.forEach((entry) => {
    const out = new Set((entry.out || []).map(String));
    if (out.size) {
      vault = vault.filter(item => !out.has(String(item?.id)));
      armory = armory.filter((item) => !out.has(String(item?.id)));
      Object.values(ops).forEach((op) => {
        Object.keys(op.equipped).forEach((slot) => {
          if (out.has(String(op.equipped[slot]))) op.equipped[slot] = null;
        });
      });
    }
    (entry.in || []).forEach((item) => {
      if (item && item.id && !armory.some((x) => x?.id === item.id)) armory.push(item);
    });
    last = Math.max(last, Number(entry.seq));
  });
  return { ...base, armory, vault, ops, ledgerSeen: last };
}
