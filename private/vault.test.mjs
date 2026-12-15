import {DatabaseSync} from 'node:sqlite'
import {vault} from './vault.mjs'
import {mkdtempSync,readFileSync,unlinkSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
test('vault persistence, rollback and password rejection',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'vault-')),file=join(dir,'test.vault')
 const run=f=>vault(file,'test only passphrase',f)
 const secret=await run(s=>s.identity)
 assert(!readFileSync(file).includes(secret))
 await assert.rejects(vault(file,'incorrect test phrase',()=>{}))
 await assert.rejects(run(s=>{s.identity='changed';throw Error()}))
 assert.equal(await run(s=>s.identity),secret)
 unlinkSync(file);rmdirSync(dir)
})

test('reject altered vault authentication data without replacing the vault', async t => {
 const dir=mkdtempSync(join(tmpdir(),'tamper-')), file=join(dir,'local.vault')
 t.after(()=>{unlinkSync(file);rmdirSync(dir)})
 const run=fn=>vault(file,'local testing password',fn)
 const original=await run(s=>s.identity)
 const db=new DatabaseSync(file)
 try {
  const {tag}=db.prepare('SELECT tag FROM vault').get()
  const set=db.prepare('UPDATE vault SET tag=?')
  const changed=tag.slice()
  changed[0]^=1
  set.run(changed)
  let opened=false
  await assert.rejects(run(()=>{opened=true}))
  assert.equal(opened,false)
  assert.deepEqual(db.prepare('SELECT tag FROM vault').get().tag,changed)
  set.run(tag)
 } finally {db.close()}
 assert.equal(await run(s=>s.identity),original)
})
