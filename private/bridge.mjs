import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {vault} from './vault.mjs'
import {packet} from './transport.mjs'
import {send,receive} from './signal.mjs'

const hash=card=>createHash('sha256').update(JSON.stringify(card)).digest('hex')
async function request({action,password,access,tor,peer,fingerprint,message,id,profile,email}){
 if(!/^[a-z0-9-]{1,40}$/.test(profile))throw Error()
 const run=fn=>vault(profile+'.vault',password,fn)
 process.env.FISLEINN_TOR=tor===true?'1':''
 if(action==='email')return run(s=>{
   const value=email.trim()
   if(value.length>254||(value&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)))throw Error()
   if(value)s.email=value
   else delete s.email
   return {email:value}
 })
 if(action==='last')return run(s=>s.inbox??{})
 if(action==='card')return run(s=>({email:s.email,card:JSON.stringify(s.card),fingerprint:hash(s.card),paired:s.peer?hash(s.peer):null}))
 if(action==='pair')return run(s=>{
   const card=JSON.parse(peer)
   if(s.peer||s.card.id===card.id||hash(card)!==fingerprint||!card.pq||!card.key)throw Error()
   s.peer=card
   return {paired:hash(card)}
 })
 if(!access||access.length<40)throw Error()
 if(action==='read'){
   const m=await packet(id,access)
   return run(async s=>{
     const text=await receive(s,s.peer,m)
     s.inbox={id,text}
     return s.inbox
   })
 }

 if(action!=='send'&&action!=='retry')throw Error()
 const m=await run(async s=>{
   if(!s.peer)throw Error()
   if(action==='send'){
     if(!message||Buffer.byteLength(message)>48000)throw Error()
     s.last=await send(s,s.peer,message)
   }
   if(!s.last)throw Error()
   return s.last
 })
 return {id:await packet(m,access)}
}
try{
 const output=await request(JSON.parse(readFileSync(0,'utf8')))
 process.stdout.write(JSON.stringify(output))
}catch{process.exitCode=1}
