// Dedicated, isolated stagenet wallet only. Never expose wallet RPC to a network.
import {createHash,randomBytes} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {ledger} from './claims.mjs'
const digest=s=>createHash('sha256').update(s).digest('hex')
export async function rpc(method,params){
 const r=await fetch('http://127.0.0.1:38083/json_rpc',{
 method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
 headers:{'content-type':'application/json'},
 body:JSON.stringify({jsonrpc:'2.0',id:'fisleinn',method,params})})
 if(!r.ok)throw Error('RPC refused')
 const reply=JSON.parse(await r.text(),(key,v,ctx)=>key==='amount'&&typeof v==='number'?ctx.source:v)
 if(reply.error||!reply.result)throw Error('Wallet RPC failed')
 return reply.result
}
export function stagenet(file,call=rpc){
 const db=new DatabaseSync(file)
 db.exec('CREATE TABLE IF NOT EXISTS invoices(secret TEXT PRIMARY KEY,address TEXT UNIQUE,idx INTEGER UNIQUE,hold TEXT UNIQUE)')
 async function validAddress(address){
   if(typeof address!=='string'||address.length!==95)return false
   const result=await call('validate_address',{address,any_net_type:false,allow_openalias:false})
   return result.valid===true&&result.nettype==='stagenet'
 }
 async function check(){
   const {address}=await call('get_address',{account_index:0,address_index:[0]})
   if(!await validAddress(address))throw Error('Stagenet wallet required')
 }
 const holds=ledger(file,{
   validAddress,
   async lookup(tx){
     const {transfer,transfers}=await call('get_transfer_by_txid',{txid:tx,account_index:0})
     if(!transfer||transfer.txid!==tx||transfers?.length>1||!Number.isSafeInteger(Number(transfer.amount)))throw Error('Ambiguous deposit')
     return transfer
   },
   async transfer(address,amount){
     await check()
     if(!await validAddress(address))throw Error('Invalid network')
     const result=await call('transfer',{account_index:0,destinations:[{address,amount:Number(amount)}],priority:0})
     return result.tx_hash
   }
 })
 return {
   async issue(){
     await check()
     const {address,address_index}=await call('create_address',{account_index:0})
     if(!await validAddress(address)||!Number.isSafeInteger(address_index)||address_index<=0)throw Error('Bad subaddress')
     const claim=randomBytes(32).toString('hex')
     db.prepare('INSERT INTO invoices VALUES(?,?,?,NULL)').run(digest(claim),address,address_index)
     return {address,claim}
   },
   async confirm(claim,tx,address){
     if(!/^[a-f0-9]{64}$/.test(claim)||!/^[a-f0-9]{64}$/.test(tx))throw Error('Invalid claim')
     const key=digest(claim)
     const invoice=db.prepare('SELECT * FROM invoices WHERE secret=?').get(key)
     if(!invoice)throw Error('Unknown invoice')
     await check()
     if(!await validAddress(address))throw Error('Bad recipient')
     const {transfer:t}=await call('get_transfer_by_txid',{txid:tx,account_index:0})
     if(t?.subaddr_index?.major!==0||t.subaddr_index.minor!==invoice.idx||t.address!==invoice.address||t.txid!==tx)throw Error('Wrong invoice')
     let id=invoice.hold
     if(!id){
       id=await holds.fund(tx,key)
       if(!db.prepare('UPDATE invoices SET hold=? WHERE secret=? AND hold IS NULL').run(id,key).changes)throw Error('Already funded')
     }
     if(!db.prepare('SELECT 1 FROM holds WHERE id=? AND deposit=?').get(id,tx))throw Error('Wrong deposit')
     return holds.confirm(id,key,address)
   },
   close(){db.close();holds.close()}
 }
}
