/*
 * Lightfall Dash stages. Each stage is stitched from short hand-drawn chunks, picked in a
 * fixed order per stage so every player gets the same course.
 *
 * Legend: # rock   ^ spikes   = thin ledge (jump up through it)   o light mote
 *         P start  C beacon (checkpoint)  G gate (finish)  S spring
 *         w crawler  d drone  t turret  W Warden   F splitter   A arc lance   B aegis   R overdrive
 */

export const LEVEL_H = 14;

// Bottom 8 rows of each chunk; the 6 rows above are open sky.
const CHUNKS = {
  switchyard: [
    '..................',
    '..................',
    '..........d.......',
    '........o...o.....',
    '...====..====.....',
    '..R...w........t..',
    '#######^^^########',
    '##################',
  ],
  aqueduct: [
    '..................',
    '..................',
    '.....d........d...',
    '..........o.......',
    '...o...======.....',
    '..S.....R......w..',
    '#####..######..###',
    '#####..######..###',
  ],
  breach: [
    '..................',
    '..................',
    '......d...........',
    '.........===......',
    '..F......o...o....',
    '......w........t..',
    '##################',
    '##################',
  ],
  railBridge: [
    '..................',
    '..................',
    '...........d......',
    '..................',
    '......====........',
    '...A...........o..',
    '#####.....########',
    '#####.....########',
  ],
  coolant: [
    '..................',
    '..................',
    '.............d....',
    '......o...........',
    '...=..====........',
    '..B...............',
    '#####^^^^#########',
    '##################',
  ],
  canopy: [
    '..................',
    '.........o........',
    '........===.......',
    '.....===..........',
    '....o.......d.....',
    '..S.............w.',
    '##################',
    '##################',
  ],
  gunline: [
    '..................',
    '..................',
    '.........d........',
    '......=====.......',
    '...F..........o...',
    '....t......w...t..',
    '##################',
    '##################',
  ],
  relay: [
    '..................',
    '..................',
    '.........d........',
    '......=..=........',
    '...A......o.......',
    '..............t...',
    '####.......#######',
    '####.......#######',
  ],
  sanctum: [
    '..................',
    '..............d...',
    '..........===.....',
    '...B..............',
    '...====...........',
    '.......w........t.',
    '##################',
    '##################',
  ],
  start: [
    '..............',
    '..............',
    '..............',
    '..............',
    '..............',
    '..P...........',
    '##############',
    '##############',
  ],
  flat: [
    '..............',
    '..............',
    '..............',
    '..............',
    '.....o.o.o....',
    '..............',
    '##############',
    '##############',
  ],
  gap: [
    '..............',
    '..............',
    '..............',
    '.....ooo......',
    '..............',
    '..............',
    '#####....#####',
    '#####....#####',
  ],
  steps: [
    '..............',
    '..........o...',
    '.........===..',
    '......o.......',
    '.....===......',
    '..o...........',
    '##############',
    '##############',
  ],
  spikes: [
    '..............',
    '..............',
    '.....ooo......',
    '..............',
    '....======....',
    '..............',
    '###^^^^^^^####',
    '##############',
  ],
  crawler: [
    '..............',
    '..............',
    '..............',
    '..............',
    '..............',
    '..o.o..w..o.o.',
    '##############',
    '##############',
  ],
  drones: [
    '..............',
    '..............',
    '....d....d....',
    '..............',
    '..o..o..o..o..',
    '..............',
    '##############',
    '##############',
  ],
  spring: [
    '.......ooo....',
    '..............',
    '..........===.',
    '..............',
    '..............',
    '...S..........',
    '##############',
    '##############',
  ],
  pillar: [
    '..............',
    '.......o......',
    '......##......',
    '......##......',
    '...d..##......',
    '......##..w...',
    '##############',
    '##############',
  ],
  turret: [
    '..............',
    '..............',
    '..............',
    '...=====......',
    '....o.o.......',
    '...........t..',
    '##############',
    '##############',
  ],
  chasm: [
    '..............',
    '..............',
    '.....o..o.....',
    '....==..==....',
    '..............',
    '..............',
    '###........###',
    '###........###',
  ],
  gauntlet: [
    '................',
    '................',
    '.......d........',
    '....======......',
    '..o..........o..',
    '.....w....w.....',
    '###^^######^^###',
    '################',
  ],
  climb: [
    '..........o.....',
    '.........===....',
    '......===.......',
    '...===..........',
    '..........d.....',
    '............t...',
    '################',
    '################',
  ],
  checkpoint: [
    '..............',
    '..............',
    '..............',
    '..............',
    '....o.o.o.....',
    '......C.......',
    '##############',
    '##############',
  ],
  arena: [
    '......................',
    '......................',
    '......................',
    '.....====....====.....',
    '......................',
    '...............W......',
    '######################',
    '######################',
  ],
  goal: [
    '..............',
    '..............',
    '..............',
    '..............',
    '..............',
    '.........G....',
    '##############',
    '##############',
  ],
};

export const STAGES = [
  {
    id: 1,
    name: 'Ashline Outskirts',
    blurb: 'Learn the run. Jump twice, dash through trouble, your rifle fires on its own.',
    route: ['breach', 'switchyard', 'gap', 'canopy', 'crawler', 'checkpoint', 'coolant', 'railBridge', 'steps'],
  },
  {
    id: 2,
    name: 'Glasswind Ridge',
    blurb: 'Turrets hold the ridge. Keep moving and use the springs.',
    route: ['gunline', 'aqueduct', 'pillar', 'relay', 'canopy', 'checkpoint', 'coolant', 'chasm', 'turret', 'railBridge', 'gauntlet'],
  },
  {
    id: 3,
    name: 'The Umbral Gate',
    blurb: 'The Warden guards the gate. Break it to reach the light.',
    route: ['sanctum', 'climb', 'switchyard', 'gunline', 'relay', 'checkpoint', 'gauntlet', 'coolant', 'pillar', 'railBridge', 'gunline'],
    guardian: true,
  },
  {
    id: 4,
    name: 'Dune Freightway',
    blurb: 'Clear the freight causeway, weave through firing lanes and jump the coolant trenches.',
    route: ['railBridge', 'aqueduct', 'gunline', 'coolant', 'relay', 'climb', 'checkpoint', 'canopy', 'chasm', 'breach', 'relay', 'gunline'],
  },
  {
    id: 5,
    name: 'Corona Foundry',
    blurb: 'Storm the upper gantry and break the Warden before reaching the extraction gate.',
    route: ['sanctum', 'switchyard', 'gauntlet', 'aqueduct', 'relay', 'gunline', 'checkpoint', 'pillar', 'coolant', 'canopy', 'chasm', 'gunline', 'sanctum'],
    guardian: true,
  },
];

export const DASH_POWERUPS = {
  R: { name: 'Overdrive', icon: 'R', color: '#f183ff', duration: 14 },
  F: { name: 'Splitter', icon: 'F', color: '#ffb563', duration: 18 },
  A: { name: 'Arc Lance', icon: 'A', color: '#72e9ff', duration: 18 },
  B: { name: 'Aegis', icon: 'B', color: '#b5fba0', duration: 12 },
};

/** Builds stage n (1-based): the tile grid and everything placed on it. */
export function buildStage(n) {
  const st = STAGES[Math.max(0, Math.min(STAGES.length - 1, n - 1))];
  const list = ['start', ...st.route];
  if (st.guardian) list.push('checkpoint', 'arena');
  list.push('goal');

  const rows = Array.from({ length: LEVEL_H }, () => '');
  list.forEach((name) => {
    const c = CHUNKS[name];
    const w = c[0].length;
    for (let y = 0; y < LEVEL_H - c.length; y += 1) rows[y] += '.'.repeat(w);
    c.forEach((line, y) => {
      rows[LEVEL_H - c.length + y] += line;
    });
  });

  const grid = rows.map((row) => row.split(''));
  const width = grid[0].length;
  const out = { stage: st, grid, width, height: LEVEL_H, start: null, goal: null, enemies: [], motes: [], beacons: [], springs: [], powerups: [] };
  for (let y = 0; y < LEVEL_H; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const ch = grid[y][x];
      if (!'PCGSwdtWo'.includes(ch) && !DASH_POWERUPS[ch]) continue;
      grid[y][x] = '.';
      const cx = x + 0.5;
      if (ch === 'P') out.start = { x: cx, y: y + 1 };
      else if (ch === 'C') out.beacons.push({ x: cx, y: y + 1 });
      else if (ch === 'G') out.goal = { x: cx, y: y + 1 };
      else if (DASH_POWERUPS[ch]) out.powerups.push({ x: cx, y: y + 0.5, kind: ch });
      else if (ch === 'S') out.springs.push({ x: cx, y: y + 1 });
      else if (ch === 'o') out.motes.push({ x: cx, y: y + 0.5 });
      else if (ch === 'w') out.enemies.push({ type: 'crawler', x: cx, y: y + 1 });
      else if (ch === 'd') out.enemies.push({ type: 'drone', x: cx, y: y + 0.8 });
      else if (ch === 't') out.enemies.push({ type: 'turret', x: cx, y: y + 1 });
      else if (ch === 'W') out.enemies.push({ type: 'warden', x: cx, y: y + 1 });
    }
  }
  return out;
}

export const CHUNK_NAMES = Object.keys(CHUNKS);
export function chunkRows(name) {
  return CHUNKS[name];
}
