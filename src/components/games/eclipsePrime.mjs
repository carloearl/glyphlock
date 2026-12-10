// The original Singularity card has thirteen phases. Its inspection controls can
// display any phase. Only the saved forge rank grants a campaign bonus.
export const PRIME_PHASES = [
  ['Void', 'Tovan pried the card out of the brake recorder. The socket still bore the GlyphLock seal. A single dot pulsed on its face, exactly once per turn of the last axle.'],
  ['White', 'Rill laid two fingers on the copper ribbon. The dot turned white. Across the yard, the bell inside a disconnected passenger car rang once.'],
  ['Alpha', 'A gate pin had welded itself shut in the blackout. The first Strike left a star-shaped dent. The second dropped the pin neatly into Tovan’s glove.'],
  ['Beta', 'Heat brought up a thumbprint on the ribbon. It belonged to the brakeman listed as absent that day. He had been holding the lever from inside the ninth car.'],
  ['Gamma', 'Eight wagons threw shadows behind the foundry. A ninth shadow sat under bare rail. Through the card, Rill could see a pair of boots moving inside it.'],
  ['Delta', 'Tovan stamped the car number on the GlyphLock tether. For the first time the crew could move the recorder without losing the signal at the other end.'],
  ['Epsilon', 'Halfway across the ice span, the steel sang. Aegis took the strain long enough for the last stretcher to reach solid ground.'],
  ['Zeta', 'At Frostline, both channels carried Rill’s warning. Mirror caught the same little tooth-click twice on one. Tovan called the other channel. She swore at him for taking so long.'],
  ['Eta', 'The Mire pump pulled three knocks from the water main. They were spaced the way Rill taught her children after the nursery door began sticking.'],
  ['Theta', 'Under Shelter 8, the two sets of tracks converged. The card held them apart for the width of a door. Someone pushed a lunch tin through. It was still warm.'],
  ['Iota', 'Sand had turned the carriage windows into black mirrors. Strike tapped each pane in turn. At the seventh window a hand tapped back.'],
  ['Kappa', 'The rescue band went quiet. On the recorder, a voice began reading the empty seats. Rill answered with the names of the people she had pulled out of them.'],
  ['Omega', 'When daylight reached Corona Watch, the station clock finally clicked to 12:05. Tovan hung the card beside the gate bell. For the first time all shift, neither one made a sound.'],
];
export function primeRank(progress) {
  const rank = progress?.glyphbotPhase;
  return Number.isInteger(rank) ? Math.max(0, Math.min(rank, PRIME_PHASES.length - 1)) : 0;
}
export function primeBonus(rank) {
  return { attack: Math.ceil(rank / 2), hp: Math.floor(rank / 2) * 3 };
}
export function primeCost(rank) {
  return rank < PRIME_PHASES.length - 1 ? 2 + rank : null;
}
export function upgradePrime(progress, expectedRank) {
  const rank = primeRank(progress);
  const cost = primeCost(rank);
  const parts = Number.isFinite(progress?.parts) ? Math.max(0, Math.floor(progress.parts)) : 0;
  if (rank !== expectedRank || cost === null || parts < cost) return null;
  return { ...progress, glyphbotPhase: rank + 1, parts: parts - cost };
}
