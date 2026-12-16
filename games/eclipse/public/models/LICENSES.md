# 3D models in this folder

Every model here is by Quaternius and released under CC0 1.0 (public domain).
The files were taken from the public mirror https://github.com/trebeljahr/quaternius-showcase
(public/glb/<pack>/), whose LICENSES.md lists them as CC0-1.0, and were renamed for the game.

| Files | Quaternius pack | Pack page | License |
|---|---|---|---|
| enemy-drone, enemy-swarmer, enemy-lancer, enemy-sentinel, enemy-brute, lootbox, pickup-health | Cyberpunk Game Kit | https://quaternius.com/packs/cyberpunkgamekit.html | CC0 1.0 |
| char-trooper (the Raider and Stalker soldiers; the pack's Character.glb) | Cyberpunk Game Kit | https://quaternius.com/packs/cyberpunkgamekit.html | CC0 1.0 |
| boss-mech | Animated Mech Pack | https://quaternius.com/packs/animatedmech.html | CC0 1.0 |
| gun-rifle-1/2/3, gun-smg-1/2, gun-heavy-1/2, gun-lance-1/2 | Sci-Fi Modular Guns | https://quaternius.com/packs/scifimodularguns.html | CC0 1.0 |
| nature-* (trees, bushes, grass, rocks, stump, log) | Ultimate Nature Pack | https://quaternius.com/packs/ultimatenature.html | CC0 1.0 |

## Photo-scanned scenery (Poly Haven, CC0)

Added Dec 10, 2026 for the realistic look. Downloaded from Poly Haven (https://polyhaven.com, all assets CC0 1.0),
then simplified and Meshopt/WebP-compressed with glTF-Transform. The `-far` files are lighter copies for distant trees.

| Files | Poly Haven model | Page |
|---|---|---|
| ph-rock-a | Rock 07 | https://polyhaven.com/a/rock_07 |
| ph-rock-b | Moon Rock 05 | https://polyhaven.com/a/moon_rock_05 |
| ph-tree-a, ph-tree-a-far | Dead Quiver Trunk | https://polyhaven.com/a/dead_quiver_trunk |
| ph-tree-b, ph-tree-b-far | Quiver Tree 02 | https://polyhaven.com/a/quiver_tree_02 |
| ph-tree-c, ph-tree-c-far | Dead Tree Trunk | https://polyhaven.com/a/dead_tree_trunk |
| ph-tree-d, ph-tree-d-far | Quiver Tree 01 | https://polyhaven.com/a/quiver_tree_01 |
| ph-tree-e, ph-tree-e-far | Dead Tree Trunk 02 | https://polyhaven.com/a/dead_tree_trunk_02 |
| ph-shrub | Shrub 03 | https://polyhaven.com/a/shrub_03 |
| ph-fern, ph-fern-lite | Fern 02 | https://polyhaven.com/a/fern_02 |
| ph-stump | Tree Stump 01 | https://polyhaven.com/a/tree_stump_01 |
| ph-branches | Dry Branches Medium 01 | https://polyhaven.com/a/dry_branches_medium_01 |

## Surface textures (public/textures, ambientCG, CC0)

- armor-detail.webp: ambientCG MetalPlates013 (https://ambientcg.com/a/MetalPlates013), normal + roughness, CC0 1.0.
- ground-detail.webp: ambientCG Ground054 (https://ambientcg.com/a/Ground054), normal, CC0 1.0.

CC0 needs no attribution, but we credit Quaternius, Poly Haven and ambientCG anyway.

The packed subdirectory contains Meshopt-compressed derivatives of the credited CC0 models. The Sporekin family uses enemy-swarmer.

## Sounds (public/sounds)

All CC0 (public domain). Late Dec 10 the gunshots, blast, armor, body-hit, death, casing and ricochet files were rebuilt from real firearm and impact recordings; that list is in CREDITS.md under Sounds. Earlier in Dec 10 the gunshots, blast and armor sounds were layered mixes made from these Freesound recordings (each checked as CC0 on its Freesound page):
- Real rifle shot: felix.blume, freesound.org/s/709873
- Sci-Fi LMG Concept: Heretic4522, freesound.org/s/850829
- Ultra-Heavy Cannon C and T-25 Energy Pistol B: Snoops_Audio1, freesound.org/s/807666 and /s/807663
- Sci-Fi Bass Blast: magnuswaker, freesound.org/s/528816
- Railgun Shot and Ion Cannon Blast: Qvantor, freesound.org/s/881261 and /s/881260
- RailGun_Fire1: BaggoNotes, freesound.org/s/785380
- 20 gauge shotgun: michorvath, freesound.org/s/427595
- Void Energy Blast Punch: The_Elementus, freesound.org/s/873746
- Heavy blaster shot 05: xkeril, freesound.org/s/702000
- Experimental Explosion 6: SignatureSoundsOrg, freesound.org/s/869466
- Impact SFX PS 035 and 045: AudioPapkin, freesound.org/s/812701 and /s/812711
- Sci-fi metal damage: saangosu, freesound.org/s/781093
- Small bullet hit: BlondPanda, freesound.org/s/778028
Older and still used: fusion-charge, laser-tick from Kenney "Sci-Fi Sounds" (kenney.nl), CC0.
The mix recipe (layers, trims, gains) is in the Baton task folder, not in the app.

## Code (rendering)

- three.js and its loaders, geometry and shadow helpers use the MIT license (https://github.com/mrdoob/three.js).
- Post-processing uses the Zlib-licensed pmndrs/postprocessing library (https://github.com/pmndrs/postprocessing).

Everything else (game design, wave plans, grenades, tripwire, enemies' behavior, names, UI and code) is original to Project Eclipse.
