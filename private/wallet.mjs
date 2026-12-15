import {readFileSync} from 'node:fs'
import {stagenet} from './stagenet.mjs'
if(process.env.FISLEINN_STAGENET!=='1')throw Error('Stagenet disabled')
const app=stagenet('stagenet.db')
try{
 const {action,claim,tx,address}=JSON.parse(readFileSync(0,'utf8'))
 if(action==='issue')console.log(JSON.stringify(await app.issue()))
 else if(action==='confirm')console.log(JSON.stringify({tx:await app.confirm(claim,tx,address)}))
 else throw Error('Invalid action')
}finally{app.close()}
