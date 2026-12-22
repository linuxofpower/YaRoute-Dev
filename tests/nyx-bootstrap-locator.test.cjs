const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');
const { NyxBootstrapService } = require('../dist/nyx/bootstrap.service');
const ref = path => ({ area: 'MAIN', path });
const locator = {
  schema: 'nyx.bootstrap.v1',
  cli: ref('head.zip'),
  paths: { basic: ref('paths.md') },
  canonical: { head: 'head.zip', body: 'body.zip', footer: 'footer.zip' },
};
const envKeys = ['NYX_INIT_AREA', 'NYX_BOOTSTRAP_PATH', 'NYX_NORMAL_PATHS_PATH', 'NYX_DEEP_PATHS_PATH', 'NYX_CLI_MIRROR_PATH'];
async function isolated(action) {
  const saved = Object.fromEntries(envKeys.map(key => [key, process.env[key]]));
  for (const key of envKeys) delete process.env[key];
  process.env.NYX_BOOTSTRAP_PATH = 'new/pad/nyx_bootstrap.json';
  try { await action(); }
  finally { for (const key of envKeys) { if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key]; } }
}
test('bootstrap follows configured location on every invocation and derives CLI mirror beside it', async () => isolated(async () => {
  const reads = [];
  const bootstrap = new NyxBootstrapService({ optionalRead: async (r, limit) => {
    reads.push(r); assert.equal(limit, 65536); return JSON.stringify(locator);
  } });
  assert.equal((await bootstrap.locate()).humanCli.path, 'new/pad/nyxcli.md');
  process.env.NYX_BOOTSTRAP_PATH = 'moved/pad/nyx_bootstrap.json';
  assert.equal((await bootstrap.locate()).humanCli.path, 'moved/pad/nyxcli.md');
  assert.deepEqual(reads, [ref('new/pad/nyx_bootstrap.json'), ref('moved/pad/nyx_bootstrap.json')]);
}));
test('missing configured locator fails without a legacy-path fallback', async () => isolated(async () => {
  const reads = [];
  const bootstrap = new NyxBootstrapService({ optionalRead: async r => { reads.push(r); return undefined; } });
  await assert.rejects(() => bootstrap.locate(), /BOOTSTRAP_PATH_NOT_FOUND/);
  assert.deepEqual(reads, [ref('new/pad/nyx_bootstrap.json')]);
}));
test('access or transient read failure is distinct from absence and leaks no error details', async () => isolated(async () => {
  const bootstrap = new NyxBootstrapService({ optionalRead: async () => { throw new Error('private remote failure'); } });
  await assert.rejects(() => bootstrap.locate(), { message: 'BOOTSTRAP_READ_FAILED' });
}));
test('invalid locator JSON and schema produce separate safe errors', async () => isolated(async () => {
  let text = 'not JSON';
  const bootstrap = new NyxBootstrapService({ optionalRead: async () => text });
  await assert.rejects(() => bootstrap.locate(), { message: 'BOOTSTRAP_JSON_INVALID' });
  text = '{}';
  await assert.rejects(() => bootstrap.locate(), { message: 'BOOTSTRAP_SCHEMA_INVALID' });
}));
test('invalid configuration rejected before storage access', async () => isolated(async () => {
  process.env.NYX_BOOTSTRAP_PATH = '../escape';
  const bootstrap = new NyxBootstrapService({ optionalRead: async () => assert.fail('must not read') });
  await assert.rejects(() => bootstrap.locate(), { message: 'BOOTSTRAP_CONFIG_INVALID' });
}));
test('locator-owned references take precedence over env and sibling defaults', async () => isolated(async () => {
  process.env.NYX_CLI_MIRROR_PATH = 'old/nyxcli.md';
  process.env.NYX_NORMAL_PATHS_PATH = 'old/n_paths.json';
  const explicit = { ...locator, humanCli: ref('owned/nyxcli.md'), paths: { ...locator.paths, normal: ref('owned/n_paths.json'), deep: ref('owned/d_paths.json') } };
  const bootstrap = new NyxBootstrapService({ optionalRead: async () => JSON.stringify(explicit) });
  assert.deepEqual(await bootstrap.locate(), explicit);
}));
