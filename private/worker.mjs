export default {
 async fetch(req,env){
  const reply=(status,body=null)=>new Response(body,{status,headers:{'cache-control':'no-store','content-type':'application/octet-stream','x-content-type-options':'nosniff'}})
  const url=new URL(req.url)
  if(url.pathname==='/health')return reply(200,'fisleinn-packets-v1')
  if(!env.ACCESS || env.ACCESS.length<40)return reply(503)
  const encode=x=>new TextEncoder().encode(x)
  const token=encode(req.headers.get('authorization')||'')
  const expected=encode('Bearer '+env.ACCESS)
  if(token.length!==expected.length||!crypto.subtle.timingSafeEqual(token,expected))return reply(403)
  if(!/^\/[a-f0-9]{64}$/.test(url.pathname)||url.search)return reply(400)
  const id=url.pathname.slice(1)
  if(req.method==='GET'){
   const packet=await env.PACKETS.get(id,'arrayBuffer')
   return packet?reply(200,packet):reply(404)
  }
  if(req.method!=='PUT')return reply(405)
  const n=Number(req.headers.get('content-length'))
  if(n<32||n>65536||!Number.isInteger(n))return reply(413)
  const bytes=new Uint8Array(await req.arrayBuffer())
  if(bytes.length!==n||![2,3].includes(bytes[0]))return reply(400)
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
  if(id!==digest)return reply(400)
  await env.PACKETS.put(id,bytes,{expirationTtl:86400})
  return reply(204)
 }
}
