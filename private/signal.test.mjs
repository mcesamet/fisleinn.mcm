import {create,send,receive} from './signal.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
test('PQ handshake, tamper, replay, reply and identity pin',async()=>{
 const a=create(),b=create()
 await assert.rejects(send(a,{...b.card,pq:create().card.pq},'invalid'))
 const m=await send(a,b.card,'hello')
 const bytes=Buffer.from(m.body,'base64')
 bytes[bytes.length-1]^=1
 await assert.rejects(receive(b,a.card,{...m,body:bytes.toString('base64')}))
 assert.equal(await receive(b,a.card,m),'hello')
 await assert.rejects(receive(b,a.card,m))
 assert.equal(await receive(a,b.card,await send(b,a.card,'reply')),'reply')
 await assert.rejects(send(a,create().card,'wrong peer'))
})
