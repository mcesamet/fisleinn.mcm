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
