import {spawnSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
const cwd=mkdtempSync(join(tmpdir(),'fisleinn-'))
const dir=resolve('../desktop/src-tauri/resources/fisleinn')
const password=randomBytes(32).toString('hex')
function call(profile,action,data={}){
 const r=spawnSync(join(dir,process.platform==='win32'?'node.exe':'node'),[join(dir,'bridge.mjs')],{
 cwd,env:{SystemRoot:process.env.SystemRoot},encoding:'utf8',
 input:JSON.stringify({profile,action,password,access:process.env.FISLEINN_ACCESS,...data})})
 if(r.status!==0)throw Error('failed '+action)
 return JSON.parse(r.stdout)
}
const a=call('a','card'),b=call('b','card')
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
const context=JSON.stringify(['fisleinn-room-1','https://relay.example','chat'])
const alice={context,viewer:'a'.repeat(64)},bob={context,viewer:'b'.repeat(64)}
const {key}=call('a','createRoom',alice)
const {id}=call('a','shareRoom',{...alice,key})
assert.throws(()=>call('b','read',{id}))
assert.throws(()=>call('b','acceptRoom',{...bob,id,context:context+'!'}))
assert.equal(call('b','acceptRoom',{...bob,id}).key,key)
assert.equal(call('b','unlockRoom',bob).key,key)
assert.throws(()=>call('b','unlockRoom',alice))
assert.throws(()=>call('b','createRoom',bob))
const c=call('c','card'),d=call('d','card')
call('c','pair',{peer:d.card,fingerprint:d.fingerprint})
call('d','pair',{peer:c.card,fingerprint:c.fingerprint})
const second=call('c','shareRoom',{...alice,key})
assert.equal(call('d','acceptRoom',{context,viewer:'d'.repeat(64),id:second.id}).key,key)
const body=randomBytes(60104).toString('base64')
const fileId=call('a','file',{body})
assert.equal(call('b','file',{id:fileId}),body)
console.log('Packaged helper round trip, invitation and attachment transport passed')
