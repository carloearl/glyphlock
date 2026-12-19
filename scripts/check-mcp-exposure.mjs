import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Native App MCP exposes omitted entities and agents by default. Keep the
// connector limited to reviewed domain handlers, including as inventory grows.
export const MCP_HANDLERS = Object.freeze({
  glyphlock_glyphbot: 'glyphlockMcpGlyphBot',
  glyphlock_glyphcard_search: 'glyphlockMcpCardSearch',
  glyphlock_agent_brain: 'glyphlockMcpBrainSearch',
  glyphlock_brain_sessions: 'glyphlockMcpBrainSessions',
  glyphlock_forge_image: 'glyphlockMcpForgeImage',
  glyphlock_site_draft: 'glyphlockMcpSiteDraft',
  glyphlock_bitcoin_lookup: 'glyphlockMcpBitcoinLookup',
  glyphlock_verify_proof: 'glyphlockMcpVerifyProof',
  glyphlock_dce_report: 'glyphlockMcpDceReport',
  glyphlock_usedaw_loop: 'glyphlockMcpUseDawLoop',
  glyphlock_connection_status: 'glyphlockMcpStatus',
  glyphlock_verify_connection: 'glyphlockMcpVerifyConnection',
  glyphlock_upload_artwork: 'glyphlockMcpUploadArtwork',
  glyphlock_list_images: 'glyphlockMcpListImages',
  glyphlock_create_interactive_image: 'glyphlockMcpCreateInteractiveImage',
  glyphlock_generate_qr: 'glyphlockMcpGenerateQr',
  glyphlock_encode_stego: 'glyphlockMcpEncodeStego',
  glyphlock_decode_stego: 'glyphlockMcpDecodeStego',
});

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const resourceName = /^[A-Za-z0-9_-]+$/;

function ensure(condition, message) {
  if (!condition) throw new Error(message);
}

// Support Base44's JSONC schemas without evaluating code or depending on npm
// installation. Preserve strings, including URLs and escaped quote characters.
function parseJsonc(text) {
  let cleaned = '';
  let quoted = false;
  let escaped = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      cleaned += char;
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') quoted = false;
    } else if (char === '"') {
      quoted = true;
      cleaned += char;
    } else if (char === '/' && text[i + 1] === '/') {
      while (i + 1 < text.length && text[i + 1] !== '\n') i += 1;
      cleaned += ' ';
    } else if (char === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      ensure(end !== -1, 'Unterminated JSONC comment');
      cleaned += ' ';
      i = end + 1;
    } else {
      cleaned += char;
    }
  }
  let result = '';
  quoted = false;
  escaped = false;
  for (let i = 0; i < cleaned.length; i += 1) {
    const char = cleaned[i];
    if (quoted) {
      result += char;
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') quoted = false;
    } else if (char === '"') {
      quoted = true;
      result += char;
    } else if (char !== ',' || !/^\s*[}\]]/.test(cleaned.slice(i + 1))) {
      result += char;
    }
  }
  return JSON.parse(result);
}

function readJson(root, relativePath) {
  try {
    const location = path.join(root, relativePath);
    ensure(lstatSync(location).isFile(), 'Expected a regular file');
    const text = readFileSync(location, 'utf8');
    return relativePath.endsWith('.jsonc') ? parseJsonc(text) : JSON.parse(text);
  } catch (error) {
    throw new Error(`Cannot read inventory/config ${relativePath}: ${error.message}`);
  }
}

function inventoryDirectory(root, relativePath, required) {
  const names = new Set();
  let fileCount = 0;
  function visit(directory) {
    ensure(lstatSync(path.join(root, directory)).isDirectory(), `${directory} must be a directory`);
    for (const entry of readdirSync(path.join(root, directory), { withFileTypes: true })) {
      const relative = path.join(directory, entry.name);
      ensure(!entry.isSymbolicLink(), `Inventory must not contain a symlink: ${relative}`);
      if (entry.isDirectory()) visit(relative);
      else if (/\.jsonc?$/.test(entry.name)) {
        ensure(entry.isFile(), `Inventory entry must be a file: ${relative}`);
        const resource = readJson(root, relative);
        ensure(isObject(resource), `${relative} must contain a resource object`);
        const filename = entry.name.replace(/\.jsonc?$/, '');
        ensure(resourceName.test(filename), `Invalid resource filename: ${relative}`);
        names.add(filename);
        if (Object.hasOwn(resource, 'name')) {
          ensure(typeof resource.name === 'string' && resourceName.test(resource.name), `Invalid resource name in ${relative}`);
          names.add(resource.name);
        }
        fileCount += 1;
      }
    }
  }
  try {
    visit(relativePath);
  } catch (error) {
    if (!required && error.code === 'ENOENT' && error.path === path.join(root, relativePath)) return names;
    throw new Error(`Cannot inventory ${relativePath}: ${error.message}`);
  }
  ensure(!required || fileCount > 0, `${relativePath} inventory is empty`);
  return names;
}

export function collectMcpInventory(root) {
  const entities = new Set(['User']);
  const agents = new Set();
  const registry = readJson(root, 'config/base44-entities.json');
  ensure(Array.isArray(registry?.entities) && registry.entities.length > 0, 'Entity registry must contain a nonempty entities array');
  for (const name of registry.entities) {
    ensure(typeof name === 'string' && resourceName.test(name), 'Entity registry contains an invalid name');
    entities.add(name);
  }
  for (const [directory, required] of [['base44/entities', true], ['src/entities', false]]) {
    for (const name of inventoryDirectory(root, directory, required)) entities.add(name);
  }
  for (const [directory, required] of [['base44/agents', true], ['src/agents', false]]) {
    for (const name of inventoryDirectory(root, directory, required)) agents.add(name);
  }
  return { entities: [...entities].sort(), agents: [...agents].sort() };
}

export function checkMcpExposure(root = process.cwd()) {
  const inventory = collectMcpInventory(root);
  const config = readJson(root, 'base44/mcp/config.json');
  ensure(config.auth === 'oauth', 'MCP auth must be oauth; anonymous app access is not permitted');
  ensure(config.login_path === '/login', 'MCP login_path must be /login');
  ensure(config.consent_path === '/OAuthConsent', 'MCP consent_path must be /OAuthConsent');
  ensure(isObject(config.tools), 'MCP tools must be explicitly configured');
  const tools = config.tools;
  const allowedKeys = new Set(['entity_overrides', 'excluded_agents', 'functions']);
  ensure(Object.keys(tools).every((key) => allowedKeys.has(key)), 'MCP tools contains an unreviewed configuration key');
  ensure(isObject(tools.entity_overrides), 'MCP entity_overrides must be an object');
  for (const name of inventory.entities) {
    ensure(Object.hasOwn(tools.entity_overrides, name), `Entity is exposed by default: ${name}. Add an empty operations exclusion.`);
  }
  for (const [name, rule] of Object.entries(tools.entity_overrides)) {
    ensure(isObject(rule) && Array.isArray(rule.operations) && rule.operations.length === 0,
      `Direct entity access is forbidden: ${name}. Only reviewed custom tools may act on app data.`);
  }
  ensure(Array.isArray(tools.excluded_agents) && tools.excluded_agents.every((name) => typeof name === 'string'),
    'MCP excluded_agents must be a string array');
  ensure(new Set(tools.excluded_agents).size === tools.excluded_agents.length, 'MCP excluded_agents contains duplicate names');
  for (const name of inventory.agents) {
    ensure(tools.excluded_agents.includes(name), `Agent is exposed by default: ${name}. Add it to excluded_agents.`);
  }
  ensure(Array.isArray(tools.functions), 'MCP custom functions must be an array');
  const seen = new Set();
  for (const tool of tools.functions) {
    ensure(isObject(tool) && Object.hasOwn(MCP_HANDLERS, tool.name), `Unreviewed MCP tool: ${tool?.name ?? '(unnamed)'}`);
    ensure(!seen.has(tool.name), `Duplicate MCP tool: ${tool.name}`);
    seen.add(tool.name);
    ensure(tool.handler === MCP_HANDLERS[tool.name], `Unexpected handler for ${tool.name}`);
    ensure(!Object.hasOwn(tool, 'method'), `Backend function tool ${tool.name} must not set a route method`);
    ensure(typeof tool.description === 'string' && tool.description.trim(), `Missing description for ${tool.name}`);
    const schema = tool.input_schema;
    ensure(isObject(schema) && schema.type === 'object' && schema.additionalProperties === false && isObject(schema.properties),
      `${tool.name} must have a closed object input_schema`);
    ensure(!Object.hasOwn(schema, 'required') || (Array.isArray(schema.required)
      && schema.required.every((name) => typeof name === 'string' && Object.hasOwn(schema.properties, name))),
    `${tool.name} required fields do not match its properties`);
    if (tool.name === 'glyphlock_verify_connection') {
      const expected = {
        challenge_id: { minLength: 1, maxLength: 160, pattern: '^[A-Za-z0-9_-]{1,160}$' },
        challenge_code: { minLength: 64, maxLength: 64, pattern: '^[a-f0-9]{64}$' },
      };
      ensure(Object.keys(schema.properties).length === 2
        && Object.keys(expected).every((name) => Object.hasOwn(schema.properties, name))
        && Array.isArray(schema.required) && schema.required.length === 2
        && Object.keys(expected).every((name) => schema.required.includes(name)),
      'Connection verification must require only challenge_id and challenge_code; permission management is never an MCP tool');
      for (const [name, bounds] of Object.entries(expected)) {
        const field = schema.properties[name];
        ensure(isObject(field) && field.type === 'string'
          && Object.entries(bounds).every(([key, value]) => field[key] === value),
        `Connection verification ${name} must retain its strict bounded format`);
      }
    }
    const entries = ['entry.ts', 'entry.js'].filter((filename) => {
      try {
        const stat = lstatSync(path.join(root, 'base44/functions', tool.handler, filename));
        return stat.isFile() && stat.size > 0;
      } catch (error) {
        if (error.code === 'ENOENT') return false;
        throw error;
      }
    });
    ensure(entries.length === 1, `Expected one nonempty backend handler for ${tool.name}: ${tool.handler}`);
  }
  ensure(Object.keys(MCP_HANDLERS).every((name) => seen.has(name)), 'MCP custom tool inventory is incomplete');
  return { entityCount: inventory.entities.length, agentCount: inventory.agents.length, toolCount: seen.size };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const report = checkMcpExposure();
    console.log(`[check:mcp-exposure] PASS — OAuth, ${report.toolCount} reviewed tools; ${report.entityCount} entities and ${report.agentCount} agents excluded.`);
  } catch (error) {
    console.error(`[check:mcp-exposure] FAIL — ${error.message}`);
    process.exitCode = 1;
  }
}
