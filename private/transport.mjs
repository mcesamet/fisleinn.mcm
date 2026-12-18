import {route} from './route.mjs'
import {createHash} from 'node:crypto'
export async function packet(value,access,server=process.env.FISLEINN_PACKET_ORIGIN??'https://fisleinn-packets.mcesimx.workers.dev'){
 const url=new URL(server)
 if(url.protocol!=='https:'||url.origin!==server||!access||access.length<40)throw Error('Check origin and access')
 const sending=typeof value!=='string'
 const body=sending?Buffer.concat([Buffer.of(value.type),Buffer.from(value.body,'base64')]):undefined
 if(sending) validate(body)
 const id=sending?createHash('sha256').update(body).digest('hex'):value
 if(!/^[a-f0-9]{64}$/.test(id))throw Error('Bad id')
 const r=await route(server+'/'+id,{method:sending?'PUT':'GET',body,headers:{authorization:'Bearer '+access},redirect:'error',signal:AbortSignal.timeout(15000)})
 if(r.status!==(sending?204:200))throw Error('Delivery HTTP '+r.status)
 if(sending)return id
 const b=Buffer.from(await r.arrayBuffer())
 validate(b)
 if(createHash('sha256').update(b).digest('hex')!==id)throw Error('Packet mismatch')
 return {type:b[0],body:b.subarray(1).toString('base64')}
}

function validate(bytes) {
 if(bytes.length < 32 || bytes.length > 65536 || ![2,3].includes(bytes[0])) throw Error('Invalid packet')
}
