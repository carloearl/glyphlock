export const MAX_UPGRADE_RANK = 3;

export const VEHICLE_UPGRADES = {
  sparrow: [
    { id: 'motor', label: 'Plasma Booster', description: '+5 m/s boost and +2 m/s cruise per rank', cost: 8 },
    { id: 'cell', label: 'Capacitor Bank', description: 'Longer boost and faster recharge per rank', cost: 6 },
    { id: 'gyro', label: 'Stability Gyro', description: 'Sharper steering and less speed lost on rail hits', cost: 6 },
  ],
  ship: [
    { id: 'armor', label: 'Reactive Bulkhead', description: '+22 hull and +15 shield per rank', cost: 10 },
    { id: 'drive', label: 'Ion Overdrive', description: '+9 m/s boost, +3 m/s cruise and lower fuel burn per rank', cost: 12 },
    { id: 'freight', label: 'Cargo Racks', description: '+6 cargo slots per rank', cost: 8 },
  ],
};

export function upgradeRank(tuning, id) {
  return Math.min(MAX_UPGRADE_RANK, Math.max(0, Math.floor(Number(tuning?.[id]) || 0)));
}

export function buyVehicleUpgrade(progress, vehicle, id) {
  const module = VEHICLE_UPGRADES[vehicle]?.find((entry) => entry.id === id);
  if (!module) return progress;
  const key = vehicle === 'ship' ? 'reach' : 'races';
  const data = progress[key] || {};
  const rank = upgradeRank(data.tuning, id);
  const cost = module.cost * (rank + 1);
  const parts = Math.max(0, Math.floor(Number(progress.parts) || 0));
  if (rank >= MAX_UPGRADE_RANK || parts < cost) return progress;
  return {
    ...progress,
    parts: parts - cost,
    [key]: { ...data, tuning: { ...data.tuning, [id]: rank + 1 } },
  };
}
