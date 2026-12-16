import { MAX_UPGRADE_RANK, VEHICLE_UPGRADES, upgradeRank } from '@/game/vehicleUpgrades';
import './vehicleUpgrades.css';

export default function VehicleUpgrades({ vehicle, parts, tuning, onBuy }) {
  return (
    <section className="vehicle-upgrades" aria-label="Vehicle upgrades">
      <p className="vehicle-budget">{parts} parts available</p>
      <ul>
        {VEHICLE_UPGRADES[vehicle].map((module) => {
          const rank = upgradeRank(tuning, module.id);
          const maxed = rank === MAX_UPGRADE_RANK;
          const cost = module.cost * (rank + 1);
          return (
            <li key={module.id}>
              <div>
                <strong>{module.label} · {rank}/{MAX_UPGRADE_RANK}</strong>
                <small>{module.description}</small>
              </div>
              <button type="button" aria-label={maxed ? module.label + ' maxed' : 'Upgrade ' + module.label + ' for ' + cost + ' parts'}
                disabled={maxed || parts < cost} onClick={() => onBuy(module.id)}>
                {maxed ? 'Maxed' : cost + ' parts'}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
