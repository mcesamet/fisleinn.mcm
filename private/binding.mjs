import {createHash} from 'node:crypto'
import {schnorr} from '@noble/curves/secp256k1.js'

const digest=text=>createHash('sha256').update(text).digest('hex')
const valid=value=>typeof value==='string' && /^[a-f0-9]{64}$/.test(value)

export function verifyCard(peer,fingerprint){
 const {card,viewer,signature}=JSON.parse(peer)
 if(!valid(viewer)||typeof card!=='string'||typeof signature!=='string'||!/^[a-f0-9]{128}$/.test(signature))throw Error('Unsigned card')
 const contact=JSON.parse(card)
 const expected=digest('fisleinn-card-v1:'+viewer+':'+digest(card))
 if(expected!==fingerprint || JSON.stringify(contact)!==card ||
    !schnorr.verify(Buffer.from(signature,'hex'),Buffer.from(expected,'hex'),Buffer.from(viewer,'hex')))throw Error('Card mismatch')
 return {contact,viewer}
}

export function roomParties(context,members,viewer,member){
 if(!valid(viewer)||!valid(member)||member===viewer||!Array.isArray(members)||
    !members.every(valid)||!members.includes(viewer)||!members.includes(member))throw Error('Unverified member')
 const roster=createHash('sha256').update(JSON.stringify([...new Set(members)].sort())).digest('base64')
 const parts=JSON.parse(context)
 if(!Array.isArray(parts)||parts.length!==4||parts[0]!=='fisleinn-room-1'||parts[3]!==roster)throw Error('Roster changed')
}
