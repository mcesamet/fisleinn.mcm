import {route} from './route.mjs'
import {createHash} from 'node:crypto'
export async function packet(value,access,server='https://fisleinn-packets.mcesimx.workers.dev'){
 const url=new URL(server)
 if(url.protocol!=='https:'||url.origin!==server||!access||access.length<40)throw Error('Check origin and access')
 const sending=typeof value!=='string'
 const body=sending?Buffer.concat([Buffer.of(value.type),Buffer.from(value.body,'base64')]):undefined
 const id=sending?createHash('sha256').update(body).digest('hex'):value
 if(!/^[a-f0-9]{64}$/.test(id))throw Error('Bad id')
 const r=await route(server+'/'+id,{method:sending?'PUT':'GET',body,headers:{authorization:'Bearer '+access},redirect:'error',signal:AbortSignal.timeout(15000)})
 if(!r.ok)throw Error('Delivery HTTP '+r.status)
 if(sending)return id
 const b=Buffer.from(await r.arrayBuffer())
 if(createHash('sha256').update(b).digest('hex')!==id)throw Error('Packet mismatch')
 return {type:b[0],body:b.subarray(1).toString('base64')}
}

