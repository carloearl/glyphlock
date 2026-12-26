// Project Eclipse landing page: links, pictures and copy.
// Names, days, lines, hazards, Wardens and Titan figures come from the game itself
// (game app: src/game/story/chapters.mjs, src/game/titans.js, src/game/campaign.js).

// Pictures live in this site's Base44 media library. Each stored name starts with the library's own id.
const LIBRARY = 'https://media.base44.com/images/public/697a087fb354faebb72df54b/';
const STORED = {
  'rim.webp': 'c7265a40ab289904c6377f974f32a892',
  'rays.webp': '966f15035c2ebc3c3c6d44e1e790da24',
  'plumes.webp': 'e10834c75cd35c12f90f8c4337b89df7',
  'valley.webp': '51c4eefc81178a2b3fd22bb9ac4f4318',
  'valley-phone.webp': '0b061dc6ad2935ebb8d447d16b4a2e15',
  'ashfall.webp': '0e0832b2491644ab7a134252e95305ef',
  'ashfall-phone.webp': 'b11fdbcecf27d817718194e2a68c1977',
  'frost.webp': '90a267c4693db4b3f186c9c1c93ee044',
  'frost-phone.webp': '35606cae274fc55f58ff042ef99be2ba',
  'mire.webp': 'f6534145fc2dcd8f95248ee8890aa5b1',
  'mire-phone.webp': 'cb3ecc6189e10fa96defab74507e2a87',
  'dunes.webp': '0fc53dfa29391281a0b53984afea9cd3',
  'dunes-phone.webp': '85f3c3ab2ac01bebf9fc9603abdcea51',
  'titan-silt.webp': 'ba798e9fb883a0ac27015b1e943add48',
  'titan-kiln.webp': '65665a732ef7bf9e7097439d25525f49',
  'titan-vesper.webp': 'eb8dd49d6531842abd359f0a9d130431',
  'titan-cairn.webp': '9ba9e27c1b7f7eb962202057cc225ebd',
  'game-warden.webp': '0e6610dc16de775f4cfd60883d720c37',
  'game-reach.webp': '6103f3bcee88fe2106ff0481591e87b3',
  'game-sprint.webp': '68a8062a25b04333a1efeea03612fb79',
  'game-squad.webp': '840937827e1d76890bbded08b1ce2337',
  'game-dash.webp': '658b8bdf2001ebe30f6a35f799824107',
  'game-deck.webp': '90c9c27ea03855a149cd02b289b29909',
  'dawn.webp': 'b06c8099a13a9dbbe362de15c5ad5741',
  'dawn-phone.webp': '43ec30ac3cf1b0db4c12a85fe3951190',
  'poster.webp': '0b3551ef3835e2f05e705597c4675ba2',
  'poster-phone.webp': 'e23d80b29e04c28e19ed319d453930ce',
  'share.png': '57af1a68c3a2345e0ccf33f768d9b893',
};
const picture = (name) => `${LIBRARY}${STORED[name]}_eclipse-${name}`;

// The studio intro and the trailer are the same files the game plays, from the game's library.
const GAME_LIBRARY = 'https://media.base44.com';
const GAME_APP = 'public/6aeca65b2cdb00db9e79bd99';

export const GAME_URL = 'https://project-eclipse-9e79bd99.base44.app';

/** Straight into the campaign. Someone who watched the intro here is not shown it again. */
export const playUrl = (sawIntro = false) => `${GAME_URL}/play?station=party${sawIntro ? '&opening=skip' : ''}`;

export const IDENT = Object.freeze({
  logo: `${GAME_LIBRARY}/images/${GAME_APP}/97349050cebb5fb02ab5a5a8e3f87ec5_16676.png`,
  lightMap: `${GAME_LIBRARY}/images/${GAME_APP}/2d1f75ecab7b6f25f4da3c70009883d1_GL-Games-emblem-light-map.webp`,
  sound: `${GAME_LIBRARY}/files/${GAME_APP}/ad3742a69e87fe7eab5c9bbe7f9a643b_GL-Games-ident.mp3`,
  sessionKey: 'glyphlock.eclipse.intro.20261226',
});

export const SUN = Object.freeze({
  rim: picture('rim.webp'),
  rays: picture('rays.webp'),
  plumes: picture('plumes.webp'),
});

export const TRAILER = Object.freeze({
  desktop: `${GAME_LIBRARY}/videos/${GAME_APP}/f5979f80a4e1ac3c58e9f51bfbf8276e_Project-Eclipse-Scored-Reel-Web.mp4`,
  mobile: `${GAME_LIBRARY}/videos/${GAME_APP}/e5b997c42e3f4a0c82fe7819b13bb2cf_Project-Eclipse-Scored-Reel-Mobile.mp4`,
  poster: picture('poster.webp'),
  posterPhone: picture('poster-phone.webp'),
});

/** The five stops, in the order the line runs. `at` is where each one starts in the trailer, in seconds. */
export const STOPS = [
  {
    id: 'valley',
    name: 'Corona Watch',
    day: 'day zero',
    line: 'The shadow crosses the valley east to west. The sun stays where it is.',
    speaker: 'Station recorder',
    hazard: 'Sunfall',
    warden: 'Eclipse Warden',
    at: 0,
    alt: 'A radio observatory above an open gate and a meadow, under a violet sky',
  },
  {
    id: 'ashfall',
    name: 'Ashfall Basin',
    day: 'day two',
    line: 'Nine passenger cars went into that furnace tunnel. I coupled them myself. The ledger only lists eight.',
    speaker: 'Tovan Reed, rail crew',
    hazard: 'Emberfall',
    warden: 'Cinder Warden',
    at: 8,
    alt: 'Three burning furnaces in a basin of black slag and rail track',
  },
  {
    id: 'frost',
    name: 'Frostline Ridge',
    day: 'day four',
    line: 'That’s my voice on the recorder. I never worked this ridge.',
    speaker: 'Ione Rill, infirmary',
    hazard: 'Icefall',
    warden: 'Glacier Warden',
    at: 16,
    alt: 'A dark tower standing over a frozen lake between snow-covered mountains',
  },
  {
    id: 'mire',
    name: 'Violet Mire',
    day: 'day six',
    line: 'I used to knock three times on their bedroom door. Listen. They still know it.',
    speaker: 'Ione Rill, infirmary',
    hazard: 'Spore Burst',
    warden: 'Mire Warden',
    at: 24,
    alt: 'A flooded pump house overgrown with glowing green vines',
  },
  {
    id: 'dunes',
    name: 'Gilded Dunes',
    day: 'day seven',
    line: 'All that glass is melted rail. Every train they stole ended here. Ours still has a way back.',
    speaker: 'Tovan Reed, rail crew',
    hazard: 'Glassfall',
    warden: 'Sun Warden',
    at: 32,
    alt: 'Armored crew beside half-buried rail track, facing a line of raiders across a desert',
  },
].map((stop) => ({ ...stop, picture: picture(`${stop.id}.webp`), phone: picture(`${stop.id}-phone.webp`) }));

/** Shortest to tallest. Heights are the game's own, in meters, and the pictures are drawn to that scale. */
export const TITANS = [
  { id: 'silt', name: 'Siltwing', role: 'Scout', system: 'Slip drive', hull: 340, height: 3.0, color: '#67f4d5', width: 595, tall: 831 },
  { id: 'kiln', name: 'Kilnback', role: 'Brawler', system: 'Furnace pulse', hull: 570, height: 3.35, color: '#ff8a6b', width: 842, tall: 928 },
  { id: 'vesper', name: 'Vesper Coil', role: 'Disruptor', system: 'Arc snare', hull: 440, height: 3.45, color: '#c9b0ff', width: 687, tall: 955 },
  { id: 'cairn', name: 'Cairn', role: 'Siege', system: 'Brace field', hull: 740, height: 3.9, color: '#ffc27a', width: 1042, tall: 1080 },
].map((titan) => ({ ...titan, picture: picture(`titan-${titan.id}.webp`) }));

export const CAPTURES = [
  { id: 'warden', name: 'First person', text: 'Search five worlds on foot, then face the Warden that holds each one.', alt: 'A Titan with GlyphLock plating stands over the pilot on a snowfield' },
  { id: 'reach', name: 'Corona Reach', text: 'Fly the Halcyon. Contracts, mining, salvage and raiders.', alt: 'The Halcyon flying into an asteroid belt with the eclipse ahead' },
  { id: 'sprint', name: 'Skyline Sprint', text: 'Three laps on a slipjack.', alt: 'Hover bikes racing through a lit arch on a canyon track' },
  { id: 'squad', name: 'Squad battles', text: 'Command Ione and Tovan, turn by turn.', alt: 'A turn-based battle on a rail bed in Ashfall Basin' },
  { id: 'dash', name: 'Lightfall Dash', text: 'A side-scrolling run with a guardian at the end.', alt: 'The pilot running through a burning foundry in a side-scrolling level' },
  { id: 'deck', name: 'Meridian Deck', text: 'Home base. Build a Titan, forge parts, pick the next job.', alt: 'Meridian Deck, a plaza around a glowing tower with a Titan dock' },
].map((shot) => ({ ...shot, picture: picture(`game-${shot.id}.webp`) }));

export const DAWN = Object.freeze({ picture: picture('dawn.webp'), phone: picture('dawn-phone.webp') });

/** 1200 x 630, shown when the page's link is shared. */
export const SHARE_CARD = picture('share.png');
