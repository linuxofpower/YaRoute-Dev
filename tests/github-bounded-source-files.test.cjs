const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { GithubReadonlyConnector } = require('../dist/connectors/github-readonly');
const { GithubWriteConnector } = require('../dist/connectors/github-writes');
const repo='example/project';
const path='src/example.ts';
const blobHash=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
function reader(bytes, overrides={}) {
  const connector=new GithubReadonlyConnector({}, {});
  connector.request=async()=>({type:'file',path,size:bytes.length,encoding:'base64',content:bytes.toString('base64'),sha:blobHash(bytes),...overrides});
  return connector;
}
test('reads text above 64 KiB with exact Git blob identity',async()=>{
  const bytes=Buffer.from('x'.repeat(150*1024));
  const result=await reader(bytes).fileText('owner','connection',repo,path,'main');
  assert.equal(result.size,bytes.length);
  assert.equal(result.sha,blobHash(bytes));
  assert.equal(result.text,bytes.toString());
});
test('rejects oversized, corrupt and binary files',async()=>{
  for(const [bytes,overrides] of [[Buffer.alloc(160*1024+1,65),{}],[Buffer.from('hello'),{sha:'0'.repeat(40)}],[Buffer.from([0]),{}],[Buffer.from('hello'),{size:99}]]){
    await assert.rejects(reader(bytes,overrides).fileText('owner','connection',repo,path,'main'));
  }
});
test('large edits reach scoped preflight, oversized edits do not',async()=>{
  const connector=new GithubWriteConnector({}, {});
  connector.defaultBranch=async()=>{throw new Error('PREFLIGHT_REACHED')};
  await assert.rejects(connector.commitFile('owner','connection',repo,'nyx/edit',path,'x'.repeat(150*1024),'test'),/PREFLIGHT_REACHED/);
  await assert.rejects(connector.commitFile('owner','connection',repo,'nyx/edit',path,'x'.repeat(160*1024+1),'test'),/GITHUB_FILE_SIZE_OR_ENCODING_INVALID/);
  await assert.rejects(connector.commitFile('owner','connection',repo,'nyx/edit','.github/workflows/test.yml','x','test'),/GITHUB_INFRASTRUCTURE_WRITE_FORBIDDEN/);
});
