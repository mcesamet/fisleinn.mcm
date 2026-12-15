// Exercise the actual runtime and native libsignal binding staged for Tauri.
import {execFileSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {mkdtempSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const dir = process.argv[2] || fileURLToPath(new URL('./src-tauri/resources/fisleinn/', import.meta.url))
const cwd = mkdtempSync(join(tmpdir(), 'fisleinn-check-'))
const win = process.platform === 'win32'
const password = randomBytes(32).toString('hex')
function card(secret) {
  return JSON.parse(execFileSync(join(dir, win ? 'node.exe' : 'node'), [join(dir, 'bridge.mjs')], {
    cwd, env: win ? {SystemRoot: process.env.SystemRoot} : {},
    input: JSON.stringify({action:'card', profile:'check', password:secret}),
    timeout:35000, encoding:'utf8', stdio:'pipe'
  }))
}
try {
  const first = card(password)
  assert.match(first.fingerprint, /^[0-9a-f]{64}$/)
  assert.ok(JSON.parse(first.card).pq)
  assert.equal(card(password).fingerprint, first.fingerprint)
  assert.throws(() => card(password + 'x'), err => err.status === 1 && !err.stdout)
  console.log('Native helper created and reopened a vault and rejected a wrong password.')
} finally {
  rmSync(cwd, {recursive:true, force:true})
}
