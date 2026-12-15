import https from 'node:https'
import {SocksProxyAgent} from 'socks-proxy-agent'
export function route(url,options,mode=process.env.FISLEINN_TOR){
 if(!mode && !new URL(url).hostname.replace(/\.+$/, '').endsWith('.onion'))return direct(url,options)
 if(mode!=='1')throw Error('Tor mode requires FISLEINN_TOR=1')
 const agent=new SocksProxyAgent('socks5h://127.0.0.1:9050',{timeout:10000})
 return new Promise((resolve,reject)=>{
  const req=https.request(url,{method:options.method,headers:options.headers,agent,signal:options.signal},res=>{
    let n=0
    const chunks=[]
    res.on('error',reject)
    res.on('data',b=>{
      n+=b.length
      if(n>65536)return res.destroy(Error('Oversize packet'))
      chunks.push(b)
    })
    res.on('end',()=>resolve({status:res.statusCode,ok:res.statusCode===200||res.statusCode===204,arrayBuffer:()=>Buffer.concat(chunks)}))
  })
  req.on('error',reject)
  req.end(options.body)
 })
}
async function direct(url, options) {
  const response = await fetch(url, {...options, redirect: 'error'})
  const chunks = []
  let size = 0
  if (response.body) {
    for await (const chunk of response.body) {
      size += chunk.length
      if (size > 65536) throw Error('Oversize packet')
      chunks.push(chunk)
    }
  }
  return {status: response.status, ok: response.ok, arrayBuffer: () => Buffer.concat(chunks)}
}
