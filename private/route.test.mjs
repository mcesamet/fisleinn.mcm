import {route} from './route.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
test('block direct onion and invalid proxy mode',()=>{
 assert.throws(()=>route('https://example.onion',{},''),/Tor mode/)
 assert.throws(()=>route('https://example.com',{},'true'),/Tor mode/)
})
import {packet} from './transport.mjs'
import {createHash} from 'node:crypto'

test('direct delivery cancels oversized streams even without a length header', async t => {
  let cancelled = false
  t.mock.method(globalThis, 'fetch', () => new Response(new ReadableStream({
    pull(controller) {controller.enqueue(new Uint8Array(32769))},
    cancel() {cancelled = true}
  })))
  await assert.rejects(route('https://example.org', {}, ''), /Oversize/)
  assert.equal(cancelled, true)
})

test('validate packet size, type, digest and response status', async t => {
  const key = 'a'.repeat(40)
  const id = bytes => createHash('sha256').update(bytes).digest('hex')
  let bytes = Buffer.alloc(65536, 3)
  let status = 200
  t.mock.method(globalThis, 'fetch', (_, options) => {
    assert.equal(options.redirect, 'error')
    return new Response(bytes, {status})
  })
  assert.equal((await packet(id(bytes), key)).type, 3)
  await assert.rejects(packet('0'.repeat(64), key), /mismatch/)
  status = 206
  await assert.rejects(packet(id(bytes), key), /HTTP/)
  status = 200
  for (bytes of [Buffer.alloc(31, 2), Buffer.alloc(100, 4)]) {
    await assert.rejects(packet(id(bytes), key), /Invalid packet/)
  }
  await assert.rejects(packet({type:3,body:Buffer.alloc(65536).toString('base64')}, key), /Invalid packet/)
})

test('direct transport rejects onion names with a terminal DNS dot', () => {
  assert.throws(() => route('https://example.onion.', {}, ''), /Tor mode/)
})

import worker from './worker.mjs'

test('custom packet host never falls back to the project host', async t => {
 const old=process.env.FISLEINN_PACKET_ORIGIN
 t.after(()=>{if(old===undefined)delete process.env.FISLEINN_PACKET_ORIGIN;else process.env.FISLEINN_PACKET_ORIGIN=old})
 const calls=[]
 t.mock.method(globalThis,'fetch',async url=>{calls.push(String(url));return new Response(null,{status:403})})
 for(const bad of ['','http://wrong.example','https://host.example/path']){
  process.env.FISLEINN_PACKET_ORIGIN=bad
  await assert.rejects(packet('a'.repeat(64),'k'.repeat(40)))
 }
 process.env.FISLEINN_PACKET_ORIGIN='https://chat.example'
 await assert.rejects(packet('a'.repeat(64),'k'.repeat(40)),/403/)
 assert.deepEqual(calls,['https://chat.example/'+'a'.repeat(64)])
})

test('separate packet groups cannot read known IDs across namespaces',async ()=>{
 const hash=b=>createHash('sha256').update(b).digest('hex')
 const a='a'.repeat(48), b='b'.repeat(48), kv=new Map()
 const body=Buffer.alloc(40,3)
 const env={ACCESS:a,ACCESS_SHA256:[a,b].map(hash).join(','),PACKETS:{get:k=>kv.get(k),put:(k,v)=>kv.set(k,v)}}
 const request=async(key,write=false)=>(await worker.fetch(new Request('https://chat.example/'+hash(body),{
 method:write?'PUT':'GET',headers:{authorization:'Bearer '+key,'content-length':String(body.length)},body:write?body:undefined
 }),env)).status
 assert.equal(await request(a,true),204)
 assert.equal(await request(a),200)
 assert.equal(await request(b),404)
 assert.equal(await request('z'.repeat(48)),403)
 env.ACCESS_SHA256=''
 assert.equal(await request(a),503)
})
