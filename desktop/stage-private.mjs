import {copyFileSync,mkdirSync,chmodSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const source=fileURLToPath(new URL('../private/',import.meta.url))
const dir=fileURLToPath(new URL('src-tauri/resources/fisleinn/',import.meta.url))
mkdirSync(dir,{recursive:true})
for(const file of ['package.json','package-lock.json','bridge.mjs','binding.mjs','route.mjs','vault.mjs','transport.mjs','signal.mjs'])
 copyFileSync(join(source,file),join(dir,file))
const win=process.platform==='win32'
const binary=join(dir,win?'node.exe':'node')
copyFileSync(process.execPath,binary)
chmodSync(binary,0o755)
execFileSync('npm',['ci','--ignore-scripts','--omit=dev','--no-audit','--no-fund'],{cwd:dir,shell:win,stdio:'inherit'})
