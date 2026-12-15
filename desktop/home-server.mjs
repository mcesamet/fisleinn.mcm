import {writeFileSync} from 'node:fs'
import {relayOrigin} from './src/features/communities/destination.ts'
const home=relayOrigin(process.argv[2]??'')
writeFileSync(new URL('./.env.local',import.meta.url),'VITE_BUZZ_COMMUNITY_ALIASES='+JSON.stringify({home})+'\n',{flag:'wx'})
