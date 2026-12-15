import {create,send,receive} from './signal.mjs'
import {packet} from './transport.mjs'
import assert from 'node:assert/strict'
const key=process.env.FISLEINN_ACCESS
const a=create(),b=create(),other=create()
const id=await packet(await send(a,b.card,'delivery test'),key)
await assert.rejects(packet(id,'0'.repeat(64)),/403/)
const m=await packet(id,key)
await assert.rejects(receive(other,a.card,m))
assert.equal(await receive(b,a.card,m),'delivery test')
console.log('Authenticated PQ delivery passed')
