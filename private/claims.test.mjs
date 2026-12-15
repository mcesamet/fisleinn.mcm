import {ledger} from './claims.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
test('locked deposits, duplicate funding, recipient checks, race and timeout',async()=>{
 let n=0,locked=true
 const l=ledger(':memory:',{
 lookup:async()=>({type:'in',locked,double_spend_seen:false,confirmations:10,amount:'9007199254740993'}),
 validAddress:async a=>a==='test',
 transfer:async(_,amount)=>{assert.equal(amount,9007199254740993n);if(++n>1)throw Error('timeout');return 'f'.repeat(64)}
 })
 const fund=()=>l.fund('a'.repeat(64),'bob')
 await assert.rejects(fund())
 locked=false
 const id=await fund()
 await assert.rejects(fund())
 await assert.rejects(l.confirm(id,'eve','test'))
 const claim=()=>l.confirm(id,'bob','test')
 assert.equal((await Promise.allSettled([claim(),claim()])).filter(x=>x.status==='fulfilled').length,1)
 const other=await l.fund('b'.repeat(64),'bob')
 await assert.rejects(l.confirm(other,'bob','test'),/timeout/)
 await assert.rejects(l.confirm(other,'bob','test'),/Unavailable/)
 assert.equal(n,2)
 l.close()
})
