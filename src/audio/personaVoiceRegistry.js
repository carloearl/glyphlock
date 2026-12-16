// DACO DIRECTIVE 005 §4 V-ISO-2 — Persona Voice Registry
// Single source of truth for persona → voice config. No persona voice values
// may be hardcoded in components (MDL-23 precedent).
// voiceProfile keys map server-side to OpenAI voices in textToSpeechOpenAI.

export const PERSONA_VOICES = {
  default:       { voiceProfile: 'neutral_female',      speed: 1.0 },
  none:          { voiceProfile: 'neutral_female',      speed: 1.0 },
  glyphbot:      { voiceProfile: 'neutral_female',      speed: 1.0 },
  glyphbot_jr:   { voiceProfile: 'warm_female',         speed: 1.05 },
  alfred:        { voiceProfile: 'professional_male',   speed: 1.0 },
  siteBuilder:   { voiceProfile: 'neutral_male',        speed: 1.0 },
  sie_architect: { voiceProfile: 'professional_female', speed: 1.0 },
};

export function resolvePersonaVoice(personaId) {
  return PERSONA_VOICES[personaId] || PERSONA_VOICES.default;
}

export default PERSONA_VOICES;

export const CARD_VOICES = [
  { id:'rowan', label:'Rowan', tone:'Midnight radio', speed:0.94, pitch:0.79, color:'#63e4ff', sample:'This is Rowan. It’s the midnight shift at GlyphLock. Let’s hear what changed while the city slept.' },
  { id:'nyx', label:'Nyx', tone:'Cinematic noir', speed:0.9, pitch:0.93, color:'#cd9cff', sample:'The house lights went down. Somewhere in the crowd, a single screen came to life.' },
  { id:'pulse', label:'Pulse', tone:'Club MC', speed:1.1, pitch:1.09, color:'#ff81bf', sample:'Phoenix, you ready? Bring the lights up. Three, two, one. Let it hit.' },
  { id:'atlas', label:'Atlas', tone:'Mission control', speed:1, pitch:0.88, color:'#ffbb66', sample:'Atlas here. Flight path locked. We’re cleared to launch on your signal.' },
  { id:'halo', label:'Halo', tone:'Bright and warm', speed:1.02, pitch:1.18, color:'#7bfbcf', sample:'Welcome back. I saved you the best seat in the house. Let’s get started.' },
  { id:'cipher', label:'Cipher', tone:'Cool and precise', speed:0.98, pitch:1.01, color:'#abb9ff', sample:'The smallest change in a file gives us a different fingerprint. Let me show you.' },
];
