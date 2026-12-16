/*
 * Eclipse lore. Original to Project Eclipse.
 *
 * The sun went dark at noon and never moved again. The dark disc in front of it is the
 * Umbra, and everything that comes through the rifts under it serves the Umbra: Raiders,
 * Stalkers, Lancers, Sentinels, the Ravagers that lead them, and one Warden per world that
 * keeps the eclipse locked over that land.
 *
 * Each world has an entry (heard when the run travels there), and one transmission per
 * wave of its level. The last line is always the Warden. Levels past the fifth world go round the
 * worlds again; the cycle line says the Umbra has grown since you were last there.
 */

export const WORLD_LORE = {
  valley: {
    title: 'Eclipse Valley',
    entry:
      'This is where it started. At 12:04 the sun went black over the valley and the first rift opened in the meadow. The Corona Watch was a weather station. Now it is the last post with power.',
    waves: [
      'Relay: rifts are opening in the pines. Whatever comes out has never seen daylight. Show it some.',
      'Relay: they move in packs and test the edges first. Hold the middle and let them come to you.',
      'Relay: the Watch logged these as Raiders. Light armor, bad aim, a lot of them.',
      'Relay: something tall is pacing the ridge. Stalkers hunt the ones who stop moving.',
      'Relay: the dark sun is dropping shards on the valley. The rings show where. Use them.',
      'Relay: Lancers fire from range and wait for you to reload. Count your rounds.',
      'Relay: the old radio tower picked up a voice inside the rift. It was counting down.',
      'Relay: a Ravager leads this pack. Break it and the rest lose their nerve.',
      'Relay: the Eclipse Warden holds the valley dark. It is the reason noon never ended. End it.',
    ],
  },
  ashfall: {
    title: 'Ashfall Basin',
    entry:
      'The basin burned the day the light went out. The forest is still smoldering under an ember sky, and the ash never settles. The Watch lost two posts here.',
    waves: [
      'Relay: the air is half ash. Trust your sight, not your ears.',
      'Relay: they come out of the smoke line. Fight from the clearings.',
      'Relay: burned trucks on the north road. That was the second Watch post.',
      'Relay: embers are falling in rings. Step out, or walk them in after you.',
      'Relay: these Raiders are scorched black. The heat made them harder, not slower.',
      'Relay: Sentinels are guarding something under the ash. Supply caches, if we are lucky.',
      'Relay: the fire has a rhythm here. It flares every time a rift opens.',
      'Relay: the Ash Ravager wears what is left of a Watch helmet. Take it back.',
      'Relay: the Cinder Warden is feeding the fire from inside the eclipse. Put it out.',
    ],
  },
  frost: {
    title: 'Frostline Ridge',
    entry:
      'With no sun, the ridge froze in a week. White wind, blue ice, and a sky that has not changed color since noon. The Umbra likes the cold. Its rifts stay open longer here.',
    waves: [
      'Relay: cold slows your hands. It slows theirs too. Keep firing.',
      'Relay: footprints in the snow lead back to the rift and stop. They are not walking out.',
      'Relay: the ridge station is buried, but its beacon still pulses. Someone kept it on.',
      'Relay: ice spears are dropping from the cliffs. Inside the ring, you freeze.',
      'Relay: Stalkers in white. Look for the shimmer, not the shape.',
      'Relay: the beacon log has one line on repeat: hold the ridge until the light comes back.',
      'Relay: the wind just dropped. That only happens before something big moves.',
      'Relay: the Rime Ravager is breaking the ice under the ridge. Stop it before it reaches the station.',
      'Relay: the Glacier Warden has frozen the eclipse in place. Crack it.',
    ],
  },
  mire: {
    title: 'Violet Mire',
    entry:
      'The swamp started glowing after noon, and two moons rose that were not there before. The water hums. The Watch thinks the Mire is where the Umbra grows its soldiers.',
    waves: [
      'Relay: the glow is the swamp feeding on the dark. Keep off the bright water.',
      'Relay: two moons, two shadows. Watch both.',
      'Relay: these ones came out of the water, not a rift. The Mire is making them.',
      'Relay: spore pods are swelling. When the green rings show, leave.',
      'Relay: the hum is louder near the old pier. Something under it is awake.',
      'Relay: a Watch diver went in for samples. The line came back cut, and glowing.',
      'Relay: the moons are lining up with the dark sun. Do not let them finish.',
      'Relay: the Bog Ravager herds the spawn. Kill the herder.',
      'Relay: the Mire Warden is the root of the swamp. Burn the root.',
    ],
  },
  dunes: {
    title: 'Gilded Dunes',
    entry:
      'Here the eclipse is thinnest. Light leaks round the Umbra and melts the sand into glass. The obelisks are older than the Watch, and they all point at the dark sun.',
    waves: [
      'Relay: the corona is bright here. You can almost see the sun behind it.',
      'Relay: sand shifts under the ruins. They tunnel. Listen for it.',
      'Relay: the obelisks carry marks of an older eclipse. Someone beat it once.',
      'Relay: glass is falling from the sky. The gold rings will not miss twice.',
      'Relay: Lancers on the dunes have a clear line for a mile. Use the ruins.',
      'Relay: the marks say the last eclipse broke when all five Wardens fell in one day.',
      'Relay: the light is pushing back. They know it. They are throwing everything.',
      'Relay: the Dune Ravager guards the obelisk ring. Clear it and the light gets through.',
      'Relay: the Sun Warden holds the last edge of the dark. Break it and the corona burns through.',
    ],
  },
};

/** Spoken when the run comes back round to a world it has already cleared. */
export const CYCLE_LINES = [
  'The Umbra closed back over this land while you were gone. It is stronger now.',
  'Back again. The rifts here learned from last time.',
  'The dark sun has grown since your last pass. So have you.',
];

export function worldLore(worldId) {
  return WORLD_LORE[worldId] || WORLD_LORE.valley;
}

/** How many times the run has gone round the five worlds before this level (0 on the first pass). */
export function cycleOf(level, worldCount = 5) {
  return Math.floor((Math.max(1, level) - 1) / worldCount);
}

/** The transmission for one wave of a level. Missions use the same lines. */
export function waveLore(worldId, levelWave, boss = false) {
  const lore = worldLore(worldId);
  // Five waves a level now: they draw lines 1, 3, 5, 7 and 8 of the eight, so the story
  // still reaches the Ravager line before the Warden.
  const pick = [0, 2, 4, 6, 7][Math.max(0, Math.min(4, levelWave - 1))];
  const i = boss ? lore.waves.length - 1 : Math.min(lore.waves.length - 2, pick);
  return lore.waves[i];
}

/** The world entry, with a cycle line on later passes. */
export function levelLore(worldId, level, worldCount = 5) {
  const lore = worldLore(worldId);
  const cycle = cycleOf(level, worldCount);
  return cycle > 0 ? `${lore.entry} ${CYCLE_LINES[(cycle - 1) % CYCLE_LINES.length]}` : lore.entry;
}
