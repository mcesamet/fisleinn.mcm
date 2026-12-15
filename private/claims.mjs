// Simulation only. The wallet boundary must never retry an ambiguous transfer.
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
export function ledger(path,wallet){
 const db=new DatabaseSync(path)
 db.exec(`CREATE TABLE IF NOT EXISTS holds(
 id TEXT PRIMARY KEY, deposit TEXT UNIQUE, recipient TEXT, amount TEXT,
 status TEXT, txid TEXT UNIQUE)`)
 return {
 async fund(deposit,recipient){
   if(!/^[0-9a-f]{64}$/.test(deposit)||!recipient) throw Error('Invalid deposit or recipient')
   const transfer=await wallet.lookup(deposit)
   if(transfer.type!=='in'||transfer.locked!==false||transfer.double_spend_seen!==false||
      !Number.isSafeInteger(transfer.confirmations)||transfer.confirmations<10||
      !/^[1-9][0-9]{0,18}$/.test(transfer.amount)) throw Error('Unconfirmed deposit')
   const id=randomUUID()
   db.prepare("INSERT INTO holds VALUES(?,?,?,?,'held',NULL)").run(id,deposit,recipient,transfer.amount)
   return id
 },
 async confirm(id,authenticatedRecipient,address){
   if(!await wallet.validAddress(address)) throw Error('Invalid payout address')
   const row=db.prepare("UPDATE holds SET status='sending' WHERE id=? AND recipient=? AND status='held' RETURNING amount").get(id,authenticatedRecipient)
   if(!row) throw Error('Unavailable')
   // Timeout or crash leaves sending for manual reconciliation.
   const tx=await wallet.transfer(address,BigInt(row.amount),id)
   if(!/^[0-9a-f]{64}$/.test(tx)) throw Error('Unknown outcome')
   db.prepare("UPDATE holds SET status='sent',txid=? WHERE id=?").run(tx,id)
   return tx
 },
 close:()=>db.close()
 }
}
