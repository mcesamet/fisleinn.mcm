import {readFileSync} from 'node:fs'
import {createHash,randomBytes} from 'node:crypto'
import {vault} from './vault.mjs'
import {packet} from './transport.mjs'
import {send,receive} from './signal.mjs'

const hash=card=>createHash('sha256').update(JSON.stringify(card)).digest('hex')
async function request({action,password,access,tor,peer,fingerprint,message,id,profile,email,body,context,viewer,key}){
 process.env.FISLEINN_TOR=tor===true?'1':''
 if(action==='file'){
   if(body)return packet({type:3,body},access)
   return (await packet(id,access)).body
 }
 if(!/^[a-z0-9-]{1,40}$/.test(profile))throw Error()
 const run=fn=>vault(profile+'.vault',password,fn)
 process.env.FISLEINN_TOR=tor===true?'1':''
 if(['createRoom','unlockRoom','shareRoom','acceptRoom'].includes(action)){
   if(!/^[a-f0-9]{64}$/.test(viewer)||typeof context!=='string'||context.length>4096||!context.startsWith('["fisleinn-room-1",'))throw Error()
   const index=hash([context,viewer])
   const marker='\u0000fisleinn-room-1\u0000'
   const valid=k=>typeof k==='string'&&Buffer.from(k,'base64').length===32
   const incoming=action==='acceptRoom'?await packet(id,access):null
   const reply=await run(async s=>{
     s.rooms??={}
     const current=s.rooms[index]
     if(action==='createRoom'){
       if(current)throw Error()
       s.rooms[index]=randomBytes(32).toString('base64')
     }
     if(action==='acceptRoom'){
       if(!s.peer||current)throw Error()
       const plain=await receive(s,s.peer,incoming)
       if(!plain.startsWith(marker))throw Error()
       const invitation=JSON.parse(plain.slice(marker.length))
       if(invitation.context!==context||!valid(invitation.key))throw Error()
       s.rooms[index]=invitation.key
     }
     if(action==='shareRoom'){
       if(!s.peer||!valid(key)||(current&&current!==key)||!access||access.length<40)throw Error()
       s.rooms[index]=key
       s.last=await send(s,s.peer,marker+JSON.stringify({context,key}))
       return {packet:s.last}
     }
     if(!valid(s.rooms[index]))throw Error()
     return {key:s.rooms[index]}
   })
   return reply.packet?{id:await packet(reply.packet,access)}:reply
 }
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
     if(text.startsWith('\u0000fisleinn-room-1\u0000'))throw Error()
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
