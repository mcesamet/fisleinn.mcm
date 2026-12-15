import {stagenet} from './stagenet.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
test('reject mainnet, wrong invoice, invalid claim and repeated payout',async()=>{
 const tx='b'.repeat(64),address='a'.repeat(95)
 let network='mainnet',minor=2,count=0
 const app=stagenet(join(mkdtempSync(join(tmpdir(),'xmr-')),'test.db'),async method=>{
   if(method==='validate_address')return {valid:true,nettype:network}
   if(method==='get_address'||method==='create_address')return {address,address_index:1}
   if(method==='get_transfer_by_txid')return {transfer:{address,subaddr_index:{major:0,minor},amount:'10000',txid:tx,type:'in',locked:false,double_spend_seen:false,confirmations:20}}
   if(method==='transfer'){count++;return {tx_hash:'e'.repeat(64)}}
   throw Error()
 })
 await assert.rejects(app.issue(),/Stagenet/)
 network='stagenet'
 const {claim}=await app.issue()
 await assert.rejects(app.confirm('0'.repeat(64),tx,address))
 const payout=()=>app.confirm(claim,tx,address)
 await assert.rejects(payout(),/Wrong invoice/)
 minor=1
 await payout()
 await assert.rejects(payout())
 assert.equal(count,1)
 app.close()
})
