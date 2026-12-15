import * as s from '@signalapp/libsignal-client'
import {randomUUID,randomInt} from 'node:crypto'
const enc=x=>Buffer.from(x).toString('base64')
const dec=x=>Buffer.from(x,'base64')
const pack=k=>enc(k.serialize())
export function create(){
 const i=s.PrivateKey.generate(), p=s.PrivateKey.generate(), a=s.PrivateKey.generate(), k=s.KEMKeyPair.generate()
 const signed=s.SignedPreKeyRecord.new(1,Date.now(),a.getPublicKey(),a,i.sign(a.getPublicKey().serialize()))
 const pq=s.KyberPreKeyRecord.new(1,Date.now(),k,i.sign(k.getPublicKey().serialize()))
 return {identity:pack(i),signed:pack(signed),pq:pack(pq),pre:pack(s.PreKeyRecord.new(1,p.getPublicKey(),p)),
 card:{id:randomUUID(),reg:randomInt(1,16381),key:pack(i.getPublicKey()),pre:pack(p.getPublicKey()),signed:pack(a.getPublicKey()),sig:enc(signed.signature()),pq:pack(k.getPublicKey()),pqSig:enc(pq.signature())}}
}
function context(d,peer){
 if(d.peer && JSON.stringify(peer)!==JSON.stringify(d.peer)) throw Error('Peer changed')
 if(peer.id===d.card.id) throw Error('Self')
 const trusted=async (_,key)=>pack(key)===peer.key
 class Store extends s.IdentityKeyStore {
 async getIdentityKey(){return s.PrivateKey.deserialize(dec(d.identity))}
 async getLocalRegistrationId(){return d.card.reg}
 async getIdentity(){return s.PublicKey.deserialize(dec(peer.key))}
 async isTrustedIdentity(...args){return trusted(...args)}
 async saveIdentity(...args){if(!await trusted(...args)) throw Error('Identity changed');return 0}
 async saveSession(_,session){d.session=pack(session)}
 async getSession(){return d.session?s.SessionRecord.deserialize(dec(d.session)):null}
 async getPreKey(){return s.PreKeyRecord.deserialize(dec(d.pre))}
 async removePreKey(){delete d.pre}
 async getSignedPreKey(){return s.SignedPreKeyRecord.deserialize(dec(d.signed))}
 async getKyberPreKey(){return s.KyberPreKeyRecord.deserialize(dec(d.pq))}
 async markKyberPreKeyUsed(){delete d.pq}
 }
 const db=new Store()
 return [s.ProtocolAddress.new(peer.id,1),s.ProtocolAddress.new(d.card.id,1),db,db]
}
export async function send(d,p,text){
 const args=context(d,p)
 const pub=x=>s.PublicKey.deserialize(dec(x))
 if(!d.session) await s.processPreKeyBundle(s.PreKeyBundle.new(p.reg,1,1,pub(p.pre),1,pub(p.signed),dec(p.sig),pub(p.key),1,s.KEMPublicKey.deserialize(dec(p.pq)),dec(p.pqSig)),...args)
 const m=await s.signalEncrypt(Buffer.from(text),...args)
 d.peer=p
 return {type:m.type(),body:pack(m)}
}
export async function receive(d,p,m){
 const args=context(d,p), db=args[2], b=dec(m.body)
 if(![2,3].includes(m.type)) throw Error('Invalid packet')
 const out=m.type===3?await s.signalDecryptPreKey(s.PreKeySignalMessage.deserialize(b),...args,db,db,db):await s.signalDecrypt(s.SignalMessage.deserialize(b),...args)
 d.peer=p
 return Buffer.from(out).toString()
}
