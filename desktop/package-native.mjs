import './stage-private.mjs'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const targets={win32:'nsis',darwin:'dmg',linux:'deb,appimage'}
const bundles=targets[process.platform]
if(!bundles)throw Error('Unsupported packaging host')
const cwd=fileURLToPath(new URL('.',import.meta.url))
const result=spawnSync('pnpm',['tauri','build','--ci','--no-sign','--bundles',bundles,'--config','src-tauri/fisleinn.json','--','--locked'],{cwd,shell:process.platform==='win32',stdio:'inherit'})
if(result.error)throw result.error
process.exitCode=result.status??1
