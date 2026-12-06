const test = require('node:test');
const assert = require('node:assert/strict');
const { GithubWriteConnector } = require('../dist/connectors/github-writes');

const sha = 'a'.repeat(40);
const projects = ['YaRoute','MyWeb','FloraClient','FloraServer','IdeaClient','IdeaServer'];
function connector() {
  const marker = new Error('TEST_AUTHORIZATION_BOUNDARY');
  let calls = 0;
  const registry = { requireResource: async () => { calls++; throw marker; } };
  const credentials = { tokenFor: async () => { assert.fail('Unexpected token request'); } };
  const http = async () => assert.fail('Unexpected provider request');
  return { instance: new GithubWriteConnector(registry, credentials, http), calls: () => calls };
}
function stage(instance, source, destination, review='nyx/test-promotion', paths=['src/test.ts']) {
  return instance.stageTesterFromDev('owner','source','destination',source,destination,'main',sha,sha,review,paths);
}
for (const project of projects) {
  test('promotion pair reaches authorization boundary: '+project, async () => {
    const c = connector();
    await assert.rejects(stage(c.instance,'linuxofpower/'+project+'-Dev','yaMorozYaroslav/'+project), /TEST_AUTHORIZATION_BOUNDARY/);
    assert.equal(c.calls(),1);
  });
}
for (const [source,destination] of [
  ['linuxofpower/MyWeb-Dev','yaMorozYaroslav/IdeaClient'],
  ['foreign/MyWeb-Dev','yaMorozYaroslav/MyWeb'],
  ['linuxofpower/MyWeb-Dev','foreign/MyWeb'],
  ['linuxofpower/Other-Dev','yaMorozYaroslav/Other'],
  ['yaMorozYaroslav/MyWeb','linuxofpower/MyWeb-Dev']
]) {
  test('reject unauthorized promotion pair: '+source+' -> '+destination, async () => {
    const c = connector();
    await assert.rejects(stage(c.instance,source,destination), /GITHUB_TESTER_REPOSITORY_PAIR_INVALID/);
    assert.equal(c.calls(),0);
  });
}
for (const branch of ['main','master','tester']) {
  test('reject promotion directly into '+branch, async () => {
    const c = connector();
    await assert.rejects(stage(c.instance,'linuxofpower/MyWeb-Dev','yaMorozYaroslav/MyWeb',branch), /GITHUB_(PROTECTED_OR_INVALID_BRANCH|TESTER_PROMOTION_INPUT_INVALID)/);
    assert.equal(c.calls(),0);
  });
}
test('reject workflow transfer before provider access', async () => {
  const c = connector();
  await assert.rejects(stage(c.instance,'linuxofpower/MyWeb-Dev','yaMorozYaroslav/MyWeb','nyx/review',['.github/workflows/ci.yml']), /GITHUB_INFRASTRUCTURE_WRITE_FORBIDDEN/);
  assert.equal(c.calls(),0);
});
