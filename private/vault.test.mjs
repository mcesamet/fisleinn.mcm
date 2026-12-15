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
