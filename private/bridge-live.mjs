import {spawnSync} from 'node:child_process'
import {schnorr} from '@noble/curves/secp256k1.js'
import {createHash,randomBytes} from 'node:crypto'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
const cwd=mkdtempSync(join(tmpdir(),'fisleinn-'))
const dir=resolve('../desktop/src-tauri/resources/fisleinn')
const password=randomBytes(32).toString('hex')
const offline=process.argv.includes('--offline')
const mock=`import fs from 'node:fs'
globalThis.fetch=async (url,{method,body})=>{
 const id=new URL(url).pathname.slice(1)
 if(!/^[a-f0-9]{64}$/.test(id))throw Error()
 if(method==='PUT'){fs.writeFileSync(id,body);return new Response(null,{status:204})}
 return new Response(fs.readFileSync(id))
}`
function call(profile,action,data={}){
 const r=spawnSync(join(dir,process.platform==='win32'?'node.exe':'node'),[...(offline?['--import','data:text/javascript,'+encodeURIComponent(mock)]:[]),join(dir,'bridge.mjs')],{
 cwd,env:{SystemRoot:process.env.SystemRoot},encoding:'utf8',
 input:JSON.stringify({profile,action,password,access:offline?'k'.repeat(48):process.env.FISLEINN_ACCESS,...data})})
 if(r.status!==0)throw Error('failed '+action)
 return JSON.parse(r.stdout)
}
function signed(profile,key=randomBytes(32)){
 const raw=call(profile,'card')
 const viewer=Buffer.from(schnorr.getPublicKey(key)).toString('hex')
 const digest=createHash('sha256').update('fisleinn-card-v1:'+viewer+':'+raw.fingerprint).digest()
 const signature=Buffer.from(schnorr.sign(digest,key)).toString('hex')
 return {viewer,card:JSON.stringify({card:raw.card,viewer,signature}),fingerprint:digest.toString('hex')}
}
const owner=randomBytes(32)
const a=signed('a',owner),b=signed('b'),c=signed('c',owner),d=signed('d')
assert.throws(()=>call('a','pair',{peer:call('b','card').card,fingerprint:b.fingerprint}))
assert.throws(()=>call('a','pair',{peer:b.card.replace(b.viewer,a.viewer),fingerprint:b.fingerprint}))
assert.throws(()=>call('a','pair',{peer:JSON.stringify({...JSON.parse(b.card),signature:'0'.repeat(128)}),fingerprint:b.fingerprint}))
assert.equal(call('a','email',{email:'me@example.org'}).email,'me@example.org')
assert.equal(call('a','card').email,'me@example.org')
assert(!call('a','card').card.includes('me@example.org'))
assert.equal(call('a','email',{email:''}).email,'')
assert.throws(()=>call('../bad','card'))
assert.throws(()=>call('a','pair',{peer:b.card,fingerprint:a.fingerprint}))
call('a','pair',{peer:b.card,fingerprint:b.fingerprint})
call('b','pair',{peer:a.card,fingerprint:a.fingerprint})
for(const [from,to] of [['a','b'],['b','a']]){
 const {id}=call(from,'send',{message:'hello '+to})
 assert.equal(call(to,'read',{id}).text,'hello '+to)
 assert.throws(()=>call(to,'read',{id}))
 assert.equal(call(to,'last').text,'hello '+to)
}
const members=[a.viewer,b.viewer,d.viewer].sort()
const roster=createHash('sha256').update(JSON.stringify(members)).digest('base64')
const context=JSON.stringify(['fisleinn-room-1','https://relay.example','chat',roster])
const alice={context,viewer:a.viewer,members},bob={context,viewer:b.viewer,members}
const {key}=call('a','createRoom',alice)
const {id}=call('a','shareRoom',{...alice,key})
assert.throws(()=>call('b','read',{id}))
assert.throws(()=>call('b','acceptRoom',{...bob,id,context:context+'!'}))
assert.throws(()=>call('b','acceptRoom',{...bob,id,viewer:d.viewer}))
assert.equal(call('b','acceptRoom',{...bob,id}).key,key)
assert.equal(call('b','unlockRoom',bob).key,key)
assert.throws(()=>call('b','unlockRoom',alice))
assert.throws(()=>call('b','createRoom',bob))
assert.throws(()=>call('a','shareRoom',{...alice,key,members:[a.viewer,d.viewer]}))
call('c','pair',{peer:d.card,fingerprint:d.fingerprint})
call('d','pair',{peer:c.card,fingerprint:c.fingerprint})
const second=call('c','shareRoom',{...alice,key})
assert.equal(call('d','acceptRoom',{context,viewer:d.viewer,members,id:second.id}).key,key)
const body=randomBytes(60104).toString('base64')
const fileId=call('a','file',{body})
assert.equal(call('b','file',{id:fileId}),body)
console.log('Packaged helper round trip, invitation and attachment transport passed')
