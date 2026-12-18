// Only compare fixed public game codes by digest. Never ship signing material to the referee.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const [source,dex]=JSON.parse(fs.readFileSync(0,'utf8'));
const load=async text=>import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'));
const {redeemProtocol}=await load(source);
const codes={};
for(const {id,reward,staticCode,offlineCode} of redeemProtocol.rewards){
 for(const code of [staticCode,offlineCode])if(typeof code==='string'&&code.trim()){
    const hash=createHash('sha256').update(code.trim().toUpperCase()).digest('hex');
    codes[hash]={id,reward};
 }
}
const {words}=await load('export const words='+dex.match(/const UNOWN_MEANINGS = (\{[^}]+\})/)[1]);
fs.writeFileSync(process.argv[2]+'/data/rewards.js','export const codes='+JSON.stringify(codes)+', words='+JSON.stringify(words)+';\n');
