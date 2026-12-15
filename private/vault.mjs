import {DatabaseSync} from 'node:sqlite'
import {scryptSync,randomBytes,createCipheriv,createDecipheriv} from 'node:crypto'
import {create} from './signal.mjs'
export async function vault(file,password,action){
 if(!password||password.length<16)throw Error('Set a long unique FISLEINN_PASSWORD')
 const db=new DatabaseSync(file)
 let key
 try{
  db.exec('CREATE TABLE IF NOT EXISTS vault (id INTEGER PRIMARY KEY CHECK(id=1),salt BLOB,nonce BLOB,tag BLOB,data BLOB);BEGIN IMMEDIATE')
  const row=db.prepare('SELECT * FROM vault').get()
  const salt=row?.salt??randomBytes(32)
  key=scryptSync(password,salt,32,{N:131072,r:8,p:1,maxmem:256*1024*1024})
  let state
  if(row){
    const d=createDecipheriv('aes-256-gcm',key,row.nonce)
    d.setAuthTag(row.tag)
    state=JSON.parse(Buffer.concat([d.update(row.data),d.final()]).toString())
  }else state=create()
  const output=await action(state)
  const nonce=randomBytes(12),c=createCipheriv('aes-256-gcm',key,nonce)
  const data=Buffer.concat([c.update(JSON.stringify(state)),c.final()])
  db.prepare('INSERT OR REPLACE INTO vault VALUES(1,?,?,?,?)').run(salt,nonce,c.getAuthTag(),data)
  db.exec('COMMIT')
  return output
 }finally{key?.fill(0);db.close()}
}
