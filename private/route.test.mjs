import {route} from './route.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
test('block direct onion and invalid proxy mode',()=>{
 assert.throws(()=>route('https://example.onion',{},''),/Tor mode/)
 assert.throws(()=>route('https://example.com',{},'true'),/Tor mode/)
})
