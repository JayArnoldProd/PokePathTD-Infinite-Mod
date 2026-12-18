// Encode references to the original enemy objects. Materialize only the requested wave.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const root=process.argv[2]+'/data/';
const {waveData}=await import(pathToFileURL(root+'waveData.js'));
const {enemyData}=await import(pathToFileURL(root+'enemyData.js'));
const ids=new Map(Object.values(enemyData).map((unit,i)=>[unit,i+1]));
const numbers=Object.fromEntries(Object.entries(waveData).map(([k,v])=>[k,Object.fromEntries(Object.entries(v).map(([i,row])=>[i,
  [row.preview?.[0]||null,...row.wave].map(e=>{if(e&&!ids.has(e))throw Error('Unknown wave entry');return String.fromCharCode((ids.get(e)||0)+256)}).join('')
]))]));
fs.writeFileSync(root+'waveData.js',"import {enemyData} from './enemyData.js'; const entries=[null,...Object.values(enemyData)], rows="+JSON.stringify(numbers)+";export const waveData=Object.fromEntries(Object.entries(rows).map(([id,r])=>[id,new Proxy({},{get:(_,key)=>!r[key]?undefined:({preview:[entries[r[key].charCodeAt(0)-256]],wave:Array.from(r[key].slice(1),c=>entries[c.charCodeAt(0)-256])})})]));");
