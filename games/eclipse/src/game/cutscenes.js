/*
 * Cutscenes for Project Eclipse. Original story, original names.
 *
 * Each cutscene plays once per device. If a video exists at /cutscenes/<id>.mp4 it plays
 * (made by Astra or a video tool later); otherwise the panels below play as captioned
 * stills over the story art, with a slow push-in. Each film has independent audio controls.
 *
 * Canon in one paragraph: at 12:04 the sun went black and stayed black. The disc in front
 * of it is the Umbra. Rifts open under it and the Umbra's forces come through: Raiders,
 * Stalkers, Lancers, Sentinels, Ravagers, and one Warden per world, each one an anchor that
 * keeps the eclipse locked over that land. The Corona Watch began as a weather station on
 * the valley ridge and is now the last post with power. Its operators (you, with Rill and
 * Tovan) break the anchors one world at a time, so the light can come back.
 */

const ART = {
  valley: '/story/corona-watch.webp',
  ashfall: '/story/ashfall.webp',
  frost: '/story/frostline.webp',
  mire: '/story/mire.webp',
  dunes: '/story/dunes.webp',
};

export const CUTSCENES = {
  intro: {
    captions: '/cutscenes/corona-watch-origin.vtt',
    title: 'Noon, Forever',
    art: ART.valley,
    tint: '#ffb86b',
    panels: [
      { speaker: 'Corona Watch log', text: 'Day zero. 12:04. The sun did not set. It went out, and a black disc took its place.' },
      { speaker: 'Corona Watch log', text: 'We called it the Umbra. Under it, the air tore open. The rifts came first. Then the things that walk out of them.' },
      { speaker: 'Rill', text: 'Every world under the Umbra has an anchor. A Warden. Break the anchor and the light comes back there. That is the whole plan.' },
      { speaker: 'Tovan', text: 'The Watch is the last post with power. You are the last operator who can still hold a rifle. Gear up.' },
    ],
  },

  'enter-ashfall': {
    title: 'Ashfall Basin',
    art: ART.ashfall,
    tint: '#ff6a2a',
    panels: [
      { speaker: 'Rill', text: 'The basin was a foundry town. When the light went, the furnaces kept burning and nobody could put them out.' },
      { speaker: 'Tovan', text: 'Ash falls hot here. Watch the rings. The Cinder Warden feeds the fires from somewhere under the slag.' },
      { speaker: 'Corona Watch', text: 'Dropship away. Second anchor in range.' },
    ],
  },

  'enter-frost': {
    title: 'Frostline Ridge',
    art: ART.frost,
    tint: '#9fd8ff',
    panels: [
      { speaker: 'Rill', text: 'No sun, no heat. The ridge froze in a single night and the relay crews froze with it.' },
      { speaker: 'Tovan', text: 'The Glacier Warden sleeps in the pass. It wakes when the ice cracks. You will crack it.' },
      { speaker: 'Corona Watch', text: 'Thermal suit online. Third anchor in range.' },
    ],
  },

  'enter-mire': {
    title: 'Violet Mire',
    art: ART.mire,
    tint: '#7dffb0',
    panels: [
      { speaker: 'Rill', text: 'Something in the rift light makes the swamp grow. The spores glow, and they remember where you walked.' },
      { speaker: 'Tovan', text: 'Keep moving. The Mire Warden is rooted in the old pumping station. Burn the roots, then burn it.' },
      { speaker: 'Corona Watch', text: 'Air filters at full. Fourth anchor in range.' },
    ],
  },

  'enter-dunes': {
    title: 'Gilded Dunes',
    art: ART.dunes,
    tint: '#ffe08a',
    panels: [
      { speaker: 'Rill', text: 'This is the last anchor. The Umbra sits lowest here, and the sand turns to glass where its edge burns through.' },
      { speaker: 'Tovan', text: 'The Sun Warden wears what is left of the light like armor. Take the armor off.' },
      { speaker: 'Corona Watch', text: 'All power to your drop. Final anchor in range.' },
    ],
  },

  'fall-valley': {
    title: 'First Light',
    art: ART.valley,
    tint: '#ffd9a0',
    panels: [
      { speaker: 'Corona Watch log', text: 'The Eclipse Warden is down. For eleven seconds, a ring of real sunlight touched the valley.' },
      { speaker: 'Rill', text: 'Eleven seconds is proof. The anchors can break. Four more worlds.' },
    ],
  },

  'fall-ashfall': {
    title: 'The Furnaces Go Quiet',
    art: ART.ashfall,
    tint: '#ff8a4a',
    panels: [
      { speaker: 'Tovan', text: 'The Cinder Warden is down and the furnaces finally went out. First quiet night the basin has had.' },
      { speaker: 'Rill', text: 'The Umbra flinched. Its edge thinned on the scopes. Keep pushing.' },
    ],
  },

  'fall-frost': {
    title: 'Thaw',
    art: ART.frost,
    tint: '#bfe6ff',
    panels: [
      { speaker: 'Rill', text: 'The Glacier Warden broke and the pass is dripping. The relay crews are under that ice. We can reach them now.' },
      { speaker: 'Tovan', text: 'Two anchors left. The rifts are opening faster. It knows we are coming.' },
    ],
  },

  'ninth-carriage': {
    title: 'The Ninth Carriage',
    art: ART.ashfall,
    tint: '#e1ab70',
    captions: '/cutscenes/ninth-carriage.vtt',
    panels: [
      { speaker: 'Ashfall manifest', text: 'Eight cars on record. Tovan coupled nine.' },
      { speaker: 'Tovan', text: 'That last axle’s carrying people.' },
      { speaker: 'GlyphBot Prime', text: 'Channel one repeats her breath.' },
      { speaker: 'Rill', text: 'Three knocks. My boys know three knocks.' },
    ],
  },

  'fall-mire': {
    title: 'Roots Burned',
    art: ART.mire,
    tint: '#9dffc8',
    panels: [
      { speaker: 'Tovan', text: 'The Mire Warden is ash and the glow is going out of the water.' },
      { speaker: 'Rill', text: 'One anchor holds the whole eclipse now. Everything it has left will be waiting in the dunes.' },
    ],
  },

  'fall-dunes': {
    title: 'Noon Ends',
    art: ART.dunes,
    tint: '#fff2c0',
    panels: [
      { speaker: 'Corona Watch log', text: 'Day seven. The Sun Warden is down. The Umbra cracked across the middle.' },
      { speaker: 'Rill', text: 'Light. Real light, on every scope we have. It is moving again. The sun is moving again.' },
      { speaker: 'Tovan', text: 'The rifts are still open, and something on the far side is still counting down. The Watch stays on.' },
      { speaker: 'Corona Watch', text: 'Campaign complete. The cycle continues, and every world is harder now.' },
    ],
  },
};

/** The ids to play before a deploy into this world, in order. */
export function cutscenesBefore(worldId) {
  const ids = ['intro'];
  if (worldId && worldId !== 'valley') ids.push(`enter-${worldId}`);
  return ids.filter((id) => CUTSCENES[id] && !seen(id));
}

/** The id to play after the Warden of this world falls. */
export function cutsceneAfter(worldId) {
  const id = `fall-${worldId}`;
  const films = worldId === 'mire' ? [id, 'ninth-carriage'] : [id];
  return films.filter(film => CUTSCENES[film] && !seen(film));
}

const KEY = 'eclipse-cutscenes-seen';

function seenSet() {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) || '[]'));
  } catch {
    return new Set();
  }
}

export function seen(id) {
  return seenSet().has(id);
}

export function markSeen(id) {
  const s = seenSet();
  s.add(id);
  try {
    localStorage.setItem(KEY, JSON.stringify([...s]));
  } catch {
    /* storage full or blocked: the scene plays again next time, which is harmless */
  }
}

/** Lets the codex replay every scene. */
export function resetSeen() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** A real video for this scene, if one has been added to public/cutscenes. */
export async function videoFor(id, signal) {
  const url = id === 'intro' ? '/cutscenes/corona-watch-origin.mp4' : `/cutscenes/${id}.mp4`;
  try {
    const res = await fetch(url, { method: 'HEAD', signal });
    const type = res.headers.get('content-type') || '';
    return res.ok && type.startsWith('video/') ? url : null;
  } catch {
    return null;
  }
}
