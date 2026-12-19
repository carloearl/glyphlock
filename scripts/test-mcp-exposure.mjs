import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { checkMcpExposure, MCP_HANDLERS } from './check-mcp-exposure.mjs';

function fixture(run) {
  const root = mkdtempSync(path.join(tmpdir(), 'glyphlock-mcp-exposure-'));
  function write(relativePath, content) {
    const location = path.join(root, relativePath);
    mkdirSync(path.dirname(location), { recursive: true });
    writeFileSync(location, typeof content === 'string' ? content : `${JSON.stringify(content, null, 2)}\n`);
  }
  const config = {
    auth: 'oauth', login_path: '/login', consent_path: '/OAuthConsent',
    tools: {
      entity_overrides: { User: { operations: [] }, Artwork: { operations: [] } },
      excluded_agents: ['internal'],
      functions: Object.entries(MCP_HANDLERS).map(([name, handler]) => ({
        name, handler, description: 'A reviewed domain operation.',
        input_schema: name === 'glyphlock_verify_connection' ? {
          type: 'object', additionalProperties: false,
          properties: {
            challenge_id: { type: 'string', minLength: 1, maxLength: 160, pattern: '^[A-Za-z0-9_-]{1,160}$' },
            challenge_code: { type: 'string', minLength: 64, maxLength: 64, pattern: '^[a-f0-9]{64}$' },
          },
          required: ['challenge_id', 'challenge_code'],
        } : { type: 'object', properties: {}, additionalProperties: false },
      })),
    },
  };
  write('base44/mcp/config.json', config);
  write('config/base44-entities.json', { entities: ['Artwork'] });
  write('base44/entities/Artwork.jsonc', { name: 'Artwork', type: 'object' });
  write('base44/agents/internal.jsonc', { name: 'internal' });
  for (const handler of Object.values(MCP_HANDLERS)) {
    write(`base44/functions/${handler}/entry.ts`, 'export default async () => Response.json({});\n');
  }
  try {
    return run({ root, write, config, save: () => write('base44/mcp/config.json', config) });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('accepts explicit exclusions and handles JSONC strings/comments/trailing commas', () => fixture(({ root, write }) => {
  write('base44/entities/Artwork.jsonc', `{
    // URL characters and escaped quotes are data, not comments.
    "name": "Artwork", "description": "https://example.com/\\\"art\\\"/*literal*/",
    "properties": { "label": { "type": "string", }, },
  }`);
  assert.deepEqual(checkMcpExposure(root), { entityCount: 2, agentCount: 1, toolCount: 18 });
}));

test('blocks a new entity, including the alternate legacy source directory', () => {
  for (const directory of ['base44/entities', 'src/entities']) {
    fixture(({ root, write }) => {
      write(`${directory}/NewPrivateData.jsonc`, { name: 'NewPrivateData' });
      assert.throws(() => checkMcpExposure(root), /Entity is exposed by default: NewPrivateData/);
    });
  }
});

test('blocks new agents from either inventory directory', () => {
  for (const directory of ['base44/agents', 'src/agents']) {
    fixture(({ root, write }) => {
      write(`${directory}/finance.jsonc`, { name: 'finance' });
      assert.throws(() => checkMcpExposure(root), /Agent is exposed by default: finance/);
    });
  }
});

test('always excludes the built-in User entity and registry-only entity names', () => {
  fixture(({ root, config, save }) => {
    delete config.tools.entity_overrides.User;
    save();
    assert.throws(() => checkMcpExposure(root), /Entity is exposed by default: User/);
  });
  fixture(({ root, write }) => {
    write('config/base44-entities.json', { entities: ['Artwork', 'RemoteOnlySecret'] });
    assert.throws(() => checkMcpExposure(root), /RemoteOnlySecret/);
  });
});

test('rejects anonymous auth and any direct entity permission', () => {
  for (const mutation of [
    (config) => { config.auth = 'none'; },
    (config) => { config.tools.entity_overrides.Artwork.operations = ['read']; },
    (config) => { config.tools.entity_overrides.OtherSecret = { operations: ['create'] }; },
  ]) fixture(({ root, config, save }) => {
    mutation(config);
    save();
    assert.throws(() => checkMcpExposure(root), /oauth|Direct entity access/);
  });
});

test('cannot silently pass when an inventory is removed, invalid, or unreadable as JSON', () => {
  for (const location of ['base44/entities', 'base44/agents', 'config/base44-entities.json']) {
    fixture(({ root }) => {
      rmSync(path.join(root, location), { recursive: true, force: true });
      assert.throws(() => checkMcpExposure(root), /Cannot inventory|Cannot read inventory/);
    });
  }
  fixture(({ root, write }) => {
    write('base44/entities/Artwork.jsonc', '{ "name": "Artwork", /* unfinished');
    assert.throws(() => checkMcpExposure(root), /Unterminated JSONC comment/);
  });
  fixture(({ root, write }) => {
    write('config/base44-entities.json', { entities: [] });
    assert.throws(() => checkMcpExposure(root), /nonempty entities/);
  });
});

test('rejects symlink inventory entries instead of skipping them', () => fixture(({ root }) => {
  symlinkSync('Artwork.jsonc', path.join(root, 'base44/entities/Alias.jsonc'));
  assert.throws(() => checkMcpExposure(root), /symlink/);
}));

test('rejects tool substitution, duplicate tools, and open input schemas', () => {
  for (const mutation of [
    (config) => { config.tools.functions[0].handler = 'grantAdmin'; },
    (config) => { config.tools.functions.push(config.tools.functions[0]); },
    (config) => { config.tools.functions[0].input_schema.additionalProperties = true; },
    (config) => { config.tools.functions[0].name = 'run_arbitrary_function'; },
  ]) fixture(({ root, config, save }) => {
    mutation(config);
    save();
    assert.throws(() => checkMcpExposure(root), /Unexpected handler|Duplicate MCP tool|closed object|Unreviewed MCP tool/);
  });
});

test('rejects missing implementations and incorrect consent routing', () => {
  fixture(({ root }) => {
    rmSync(path.join(root, 'base44/functions/glyphlockMcpStatus/entry.ts'));
    assert.throws(() => checkMcpExposure(root), /nonempty backend handler/);
  });
  fixture(({ root, config, save }) => {
    config.consent_path = 'https://other.example/consent';
    save();
    assert.throws(() => checkMcpExposure(root), /consent_path/);
  });
});

test('keeps account controls and connection records outside native MCP access', () => {
  fixture(({ root, config, save }) => {
    config.tools.functions.push({
      name: 'glyphlock_connection_manager', handler: 'glyphlockConnectionManager',
      description: 'Change account access.',
      input_schema: { type: 'object', properties: {}, additionalProperties: false },
    });
    save();
    assert.throws(() => checkMcpExposure(root), /Unreviewed MCP tool/);
  });
  for (const name of ['AIConnectionAttempt', 'AIMediaAccessPause']) fixture(({ root, write, config, save }) => {
    write(`base44/entities/${name}.jsonc`, { name });
    assert.throws(() => checkMcpExposure(root), /Entity is exposed by default/);
    config.tools.entity_overrides[name] = { operations: ['read'] };
    save();
    assert.throws(() => checkMcpExposure(root), /Direct entity access/);
  });
});

test('connection verification cannot accept permission fields or weaken challenge requirements', () => {
  for (const mutate of [
    (schema) => { schema.properties.enabled = { type: 'boolean' }; },
    (schema) => { schema.required = ['challenge_id']; },
    (schema) => { schema.properties.challenge_code.minLength = 1; },
    (schema) => { schema.properties.challenge_code.pattern = '.*'; },
    (schema) => { schema.properties.challenge_id.maxLength = 10000; },
  ]) fixture(({ root, config, save }) => {
    mutate(config.tools.functions.find((tool) => tool.name === 'glyphlock_verify_connection').input_schema);
    save();
    assert.throws(() => checkMcpExposure(root), /Connection verification/);
  });
});

test('exposure check and regression tests are registered in the Base44 CI extension', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  const manifest = JSON.parse(readFileSync(path.join(root, '.base44/ci-checks.json'), 'utf8'));
  assert.equal(pkg.scripts['check:mcp-exposure'], 'node scripts/check-mcp-exposure.mjs');
  assert.equal(pkg.scripts['test:mcp-exposure'], 'node --test scripts/test-mcp-exposure.mjs');
  assert.ok(manifest.scripts.includes('check:mcp-exposure'));
  assert.ok(manifest.scripts.includes('test:mcp-exposure'));
});
