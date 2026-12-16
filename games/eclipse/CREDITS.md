# Project Eclipse: engines, libraries and assets

Every third-party piece the game uses, with its source and license. Keep this list
current whenever an engine, library, model, texture, sound or font is added.

## Rendering engine

| Piece | Used for | Source | License |
|---|---|---|---|
| three.js 0.171 | WebGL GPU renderer, lighting, materials, instancing | https://github.com/mrdoob/three.js | MIT |
| pmndrs postprocessing | Selective bloom, SMAA, tone mapping, color effects and high-quality ambient occlusion | https://github.com/pmndrs/postprocessing | Zlib |
| three.js BufferGeometryUtils | Merging ship parts so each ship costs only a few draw calls | https://github.com/mrdoob/three.js/tree/dev/examples/jsm/utils | MIT |

## App libraries

| Piece | Source | License |
|---|---|---|
| React 18 | https://github.com/facebook/react | MIT |
| Tailwind CSS 3 + tailwindcss-animate | https://github.com/tailwindlabs/tailwindcss | MIT |
| lucide-react icons | https://github.com/lucide-icons/lucide | ISC |

## Fonts

| Font | Source | License |
|---|---|---|
| Chakra Petch, Inter, JetBrains Mono | https://fonts.google.com | SIL Open Font License 1.1 |

## Design ideas from open-source games (Round 6)

Ideas only. No code, art, names or levels were copied; Eclipse's versions are written from scratch.

| Idea | Where it shows up in Eclipse | Source | License |
|---|---|---|---|
| Threat-budget spawning, a field threat cap that a boss eats, timed spawn groups that speed up, a warning at the spawn point, enemy speed kept under player sprint | `src/game/waves.js` (THREAT, budgets), `src/game/director.js` (rifts), `GameEngine.updateWave` | https://github.com/Mr-Salticidae/last-stand | MIT |
| Enemy squads that swing wide and flank | `GameEngine.updateEnemies` roles | https://github.com/Mugen87/yuka | MIT |
| Browser-FPS visual polish (sky, fog, light) as a quality bar | `src/game/world.js`, `src/game/director.js` | https://github.com/mshumer/claude-of-duty | MIT |

## Art

### 3D models (CC0)

| Piece | Used for | Source | License |
|---|---|---|---|
| Quaternius Cyberpunk Game Kit | Enemy robots (drone, swarmer, lancer, sentinel, Ravager mini boss), loot crate, medkit | https://quaternius.com/packs/cyberpunkgamekit.html | CC0 1.0 |
| Quaternius Animated Mech Pack | Eclipse Warden final boss | https://quaternius.com/packs/animatedmech.html | CC0 1.0 |
| Quaternius Sci-Fi Modular Guns | First-person weapons and their Mk II and Mk III upgrades | https://quaternius.com/packs/scifimodularguns.html | CC0 1.0 |
| Quaternius Ultimate Nature Pack | Trees, bushes, grass, rocks, stumps and logs in the valley | https://quaternius.com/packs/ultimatenature.html | CC0 1.0 |
| three.js GLTFLoader and SkeletonUtils | Loading and cloning the models and their animations | https://github.com/mrdoob/three.js/tree/dev/examples/jsm | MIT |

Files were taken from the public mirror https://github.com/trebeljahr/quaternius-showcase.
The per-file list is in `public/models/LICENSES.md`.

### Made in code

The terrain, sky, sun, clouds, fog, glows, the arm and glove, the visor HUD and synthesized sound effects
are generated in code (`src/game/world.js`, `src/game/art.js`, `src/game/models.js`,
`src/game/audio.js`, `src/components/game/Visor.jsx`). The older procedural ships in
`models.js` stay as a fallback if a model fails to load.

The Cairn, Siltwing, Vesper Coil, and Kilnback chassis, cockpits, loadouts, regolith surface, and encounter relief were authored for Project Eclipse. The packed character and scenery assets are compressed versions of the Quaternius models credited above. Rendering uses pmndrs/postprocessing (Zlib), three.js and its KTX2 loader (MIT), and the Basis Universal transcoder (Apache-2.0). Physics uses Rapier (Apache-2.0). Meshoptimizer is MIT licensed.

## Campaign environments

The Corona Watch, Ashfall, Frostline, Mire, and Dunes environment paintings were generated specifically for Project Eclipse with OpenAI image generation. The in-engine scenes, story, interactive receiver, and dispatch rules were authored for this game. Character model credits are listed above.

The ten eight-second campaign films were animated in Runway from original Project Eclipse world paintings. The private review mix features “The Ninth Carriage,” an original Suno score, and three original Suno radio performances for Ione Rill, Tovan Reed and GlyphBot Prime. Location effects were synthesized separately with NumPy, SciPy and FFmpeg. The effect stems and their synthesis source are released under CC0 1.0 in the accompanying production package.

The steel, enamel, rail ballast and tread albedo maps were generated for this project. Their tangent-space relief maps are derived from the same surfaces.

## Sounds

Since the Dec 10 sound redo, gunshots, impacts, enemy deaths, shell casings, explosions and armor
are real recordings, cut and layered (crack, mechanism, low thump, room tail) by
`scripts/sound/build.py` into the files in `public/sounds`. Every source below was found through
Freesound's Creative Commons 0 filter.

| Recording | Creator | Used for | Source | License |
|---|---|---|---|---|
| AR15 rifle shot | michorvath | rifle body and room | https://freesound.org/s/427596/ | CC0 1.0 |
| 9mm pistol shot | michorvath | sidearm, blaster | https://freesound.org/s/427592/ | CC0 1.0 |
| 20 gauge shotgun gunshot | michorvath | shotgun | https://freesound.org/s/427595/ | CC0 1.0 |
| AR15 pistol shot | michorvath | SMG | https://freesound.org/s/427598/ | CC0 1.0 |
| FPS Sniper Shot | qubodup | heavy and lance crack | https://freesound.org/s/816114/ | CC0 1.0 |
| 22 bolt action rifle cycle | Metrolynn | bolt and action clicks | https://freesound.org/s/620928/ | CC0 1.0 |
| AR15 Various Sounds | wadaltmon | rifle mechanism | https://freesound.org/s/263513/ | CC0 1.0 |
| 12 guage shotgun shell drop | MrGungus | shotgun shell drop | https://freesound.org/s/773860/ | CC0 1.0 |
| .30 Shell Bouncing | Danwardvs | brass casings | https://freesound.org/s/205126/ | CC0 1.0 |
| VisceralBulletImpacts.wav | u1769092 | body hits | https://freesound.org/s/423301/ | CC0 1.0 |
| Headshot.wav | Pablobd | critical hit | https://freesound.org/s/511194/ | CC0 1.0 |
| bullet impacts | pushkin | armor hits and debris | https://freesound.org/s/144444/ | CC0 1.0 |
| BOOMING PUNCHY EXPLOSION - close, big SCHOEPS MK41.wav | misosound | explosion, shotgun/heavy/fusion low end | https://freesound.org/s/251759/ | CC0 1.0 |
| low mid afar explosion 1.wav | Logicogonist | explosion distant tail | https://freesound.org/s/264031/ | CC0 1.0 |
| BODY FALL - V HVY - DIRT | leonelmail | enemy death fall | https://freesound.org/s/504626/ | CC0 1.0 |
| Metallic Clang | eben-frostey | armor break, lance ring | https://freesound.org/s/435681/ | CC0 1.0 |
| hit - metallic 01.wav | Anthousai | armor ring, blaster zing | https://freesound.org/s/406562/ | CC0 1.0 |
| Ricochet 2.wav | morganpurkis | ricochet | https://freesound.org/s/392975/ | CC0 1.0 |

Earlier Eclipse mixes (listed in `public/models/LICENSES.md`) are kept for `fusion-charge`,
`laser-tick` and the mode sounds in `public/sounds/extra.json`.

## Music

“Project Eclipse — First Light on Meridian” is an original Suno track made for Project Eclipse by Carlo (GlyphLock). It loops on the Meridian Deck hub only (`public/music/hub-first-light.mp3`, re-encoded to 128 kbps with the cover art and tags removed). It starts off until the player turns it on, and it never plays in combat or the mini-games.
