import {vault} from './vault.mjs'
import {send,receive} from './signal.mjs'
import {packet} from './transport.mjs'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const [file,command,arg]=process.argv.slice(2)
const {FISLEINN_PASSWORD:password,FISLEINN_ACCESS:key,FISLEINN_SERVER:server}=process.env
if(!file?.endsWith('.vault'))throw Error('Choose a .vault path')
const run=fn=>vault(file,password,fn)
const hash=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex')
switch(command){
 case 'card':{
  const card=await run(s=>s.card)
  console.error(hash(card))
  console.log(JSON.stringify(card))
  break
 }
 case 'pair':{
  const card=JSON.parse(readFileSync(arg,'utf8').replace(/^\uFEFF/,''))
  if(hash(card)!==process.argv[5])throw Error('Confirm card fingerprint independently')
  await run(s=>{if(s.peer||s.card.id===card.id)throw Error('Cannot pair');s.peer=card})
  break
 }
 case 'send':
 case 'retry':{
  const m=await run(async s=>{
   if(!s.peer)throw Error('Pair first')
   if(command==='send'){
    const message=readFileSync(0,'utf8')
    if(!message||Buffer.byteLength(message)>48000)throw Error('Invalid size')
    s.last=await send(s,s.peer,message)
   }
   if(!s.last)throw Error('Nothing queued')
   return s.last
  })
  console.log(await packet(m,key,server))
  break
 }
 case 'read':{
  const m=await packet(arg,key,server)
  const message=await run(s=>receive(s,s.peer,m))
  console.log(JSON.stringify(message))
  break
 }
 default: throw Error('Expected card, pair, send, retry or read')
}
