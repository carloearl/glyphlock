// Which AI models GlyphBot uses, who answers first, and how long it waits.
// The code that calls them is in ownKeyBrain.js.

export const OWN_KEY_BRAIN = {
  // Who answers first, before GlyphBot has any test results of its own. Claude leads: on GlyphLock's
  // own Anthropic key when it has credit, otherwise through Perplexity at the same prices.
  PREFERRED: ['anthropic', 'perplexity', 'openai', 'gemini'],
  MODELS: {
    MAIN: { anthropic: 'claude-sonnet-5-6', perplexity: 'anthropic/claude-sonnet-5-6', openai: 'gpt-6.2-sol', gemini: 'gemini-3.8-flash' },
    FAST: { anthropic: 'claude-haiku-5-5', perplexity: 'anthropic/claude-haiku-5-5', openai: 'gpt-6-luna', gemini: 'gemini-3.8-flash' },
    STAFF: { anthropic: 'claude-opus-5-6', perplexity: 'anthropic/claude-opus-5-6', openai: 'gpt-6.2-sol', gemini: 'gemini-3.8-flash' },
  },
  // Perplexity tries these in turn if it doesn't offer the first one.
  PERPLEXITY_BACKUPS: ['anthropic/claude-sonnet-5-5', 'anthropic/claude-haiku-5-5'],
  // Whose AI it really is, so a second opinion comes from a different one.
  FAMILY: { anthropic: 'claude', perplexity: 'claude', openai: 'gpt', gemini: 'gemini' },
  ONE_AT_A_TIME: ['perplexity'], // its starter plan allows one request a second
  MAX_PROMPT_CHARS: 60000,
  LIMITS: {
    MAIN: { effort: 'low', outputTokens: 4000, providerMs: 25000, totalMs: 55000 },
    FAST: { effort: 'low', outputTokens: 3000, providerMs: 12000, totalMs: 40000 },
    STAFF: { effort: 'medium', outputTokens: 6000, providerMs: 85000, totalMs: 140000 },
  },
  SEARCHES_PER_REPLY: 3,
  // What Perplexity finds is billed as model input, so each search stays small and quick.
  PERPLEXITY_SEARCH: { search_type: 'fast', max_tokens: 5000, max_tokens_per_page: 1000 },
  REST_MS: 10 * 60 * 1000, // how long a refused, unpaid or silent provider goes to the back of the line
};
