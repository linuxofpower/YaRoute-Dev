const { test } = require('node:test');
const assert = require('node:assert/strict');
const { GithubWriteConnector } = require('../dist/connectors/github-writes');

const sha = 'a'.repeat(40);
function promote(source, destination, paths = ['src/example.ts']) {
  const connector = new GithubWriteConnector({}, {});
  let reached = false;
  connector.call = async () => { reached = true; throw new Error('PREFLIGHT_REACHED'); };
  return { promise: connector.stageTesterFromDev('owner', 'source', 'destination',
    source, destination, 'main', sha, sha, 'nyx/test-promotion', paths),
    reached: () => reached };
}
test('supported project pairs reach owner-scoped preflight', async () => {
  for (const name of ['YaRoute','MyWeb','IdeaClient','IdeaServer','FloraClient','FloraServer']) {
    const p = promote('linuxofpower/'+name+'-Dev', 'yaMorozYaroslav/'+name);
    await assert.rejects(p.promise, /PREFLIGHT_REACHED/);
    assert.equal(p.reached(), true);
  }
});
test('unmatched projects and unauthorized owner pairs fail before API access', async () => {
  for (const [source,destination] of [
    ['linuxofpower/MyWeb-Dev','yaMorozYaroslav/IdeaClient'],
    ['linuxofpower/Other-Dev','yaMorozYaroslav/Other'],
    ['other/MyWeb-Dev','yaMorozYaroslav/MyWeb'],
    ['linuxofpower/MyWeb-Dev','linuxofpower/MyWeb'],
  ]) {
    const p = promote(source,destination);
    await assert.rejects(p.promise, /GITHUB_TESTER_REPOSITORY_PAIR_INVALID/);
    assert.equal(p.reached(), false);
  }
});
test('workflow files remain blocked before provider access', async () => {
  const p = promote('linuxofpower/MyWeb-Dev','yaMorozYaroslav/MyWeb',['.github/workflows/test.yml']);
  await assert.rejects(p.promise, /GITHUB_INFRASTRUCTURE_WRITE_FORBIDDEN/);
  assert.equal(p.reached(), false);
});
