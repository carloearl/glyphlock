import { CONTENT_ID } from './release';

/*
 * Art slots: Astra's own models and textures replace the free stand-ins once she adds them.
 *
 * 1. Drop the file in public/models/<name>.glb (or public/textures/<name>_basecolor.<ext> and
 *    friends for a ground set).
 * 2. List its name in public/models/art.json, e.g.
 *      { "models": ["lancer", "rifle"], "textures": { "ground_concrete": "jpg" } }
 *
 * A name that is not listed keeps its stand-in, so a half-finished set never breaks the game.
 * The manifest is used instead of probing for files because the host answers every unknown
 * path with the app page, which would look like a file that exists.
 * Full spec (scale, axes, budgets): docs/TEAM_NOTES.md, section "Art slots".
 */

/** Slot name -> the model keys it replaces and how it is sized on load. */
export const ART_MODELS = {
  titan: { keys: ['titan'], height: 9 },
  lancer: { keys: ['lancer'] },
  ravager: { keys: ['brute'] },
  wisp: { keys: ['drone'] },
  underboss: { keys: ['sentinel'] },
  warden: { keys: ['warden'] },
  // Guns: length-normalised like the stand-ins; muzzle points +Z in the file.
  rifle: { keys: ['gun-rifle-1', 'gun-rifle-2', 'gun-rifle-3'], gun: true },
  cannon: { keys: ['gun-heavy-1', 'gun-heavy-2'], gun: true },
  sidearm: { keys: ['gun-sidearm'], gun: true, length: 0.3 },
  // Buildings and props keep the scale they were modelled at (1 unit = 1 m).
  bld_wall: { keys: ['bld_wall'], native: true },
  bld_tower: { keys: ['bld_tower'], native: true },
  bld_bunker: { keys: ['bld_bunker'], native: true },
  bld_bridge: { keys: ['bld_bridge'], native: true },
  bld_spire: { keys: ['bld_spire'], native: true },
  bld_corner: { keys: ['bld_corner'], native: true },
  bld_gate: { keys: ['bld_gate'], native: true },
  prop_rock: { keys: ['rock1', 'rock2'] },
  prop_cover: { keys: ['prop_cover'], native: true },
  prop_crate: { keys: ['prop_crate'], native: true },
  prop_wreckage: { keys: ['prop_wreckage'], native: true },
};

/** Ground sets: Astra's name -> the scanned finish it replaces (see story/materials.js). */
export const ART_TEXTURES = {
  ground_concrete: 'concrete',
  ground_deck: 'deck',
  ground_ash: 'worn',
};

const state = { models: new Set(), textures: new Map() };

/** Reads public/models/art.json once. Missing or broken manifest = no slots filled. */
export async function loadArtManifest() {
  try {
    const res = await fetch('/models/art.json?v=' + CONTENT_ID, { cache: 'no-cache' });
    if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) return state;
    const data = await res.json();
    for (const name of Array.isArray(data?.models) ? data.models : []) {
      if (ART_MODELS[name]) state.models.add(name);
    }
    const tex = data?.textures && typeof data.textures === 'object' ? data.textures : {};
    for (const [name, ext] of Object.entries(tex)) {
      if (ART_TEXTURES[name] && /^(jpg|jpeg|png|webp)$/.test(String(ext))) state.textures.set(name, String(ext));
    }
  } catch {
    // No manifest yet: every slot keeps its stand-in.
  }
  return state;
}

export function artModelFilled(name) {
  return state.models.has(name);
}

/** For a scanned finish name ('concrete', 'deck', 'worn'): Astra's texture set, or null. */
export function artTextureFor(finish) {
  for (const [name, ext] of state.textures) {
    if (ART_TEXTURES[name] === finish) return { base: '/textures/' + name, ext };
  }
  return null;
}
