// Derive numeric eligibility checks from the user's clean 1.8.2 extraction.
// Only minimum stars and per-wave counts go to the ranking service.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const file=name=>readFileSync(join(process.argv[2],'src/js/game/data',name+'.js'),'utf8');
const routes=file('routeData').split(/\n\t\d+: \{/);
const waves=runInNewContext(file('waveData').replace(/^import.*$/gm,'').replace('export const waveData =','(').trim().replace(/;$/,'')+')',
    {e:new Proxy({},{get:()=>true})},{timeout:2000});
const result={};
for(const r of routes){
    const code=r.match(/name: \['Route (\d+-\d+)'/)?.[1];
    if(!code) continue;
    const id=Number(r.match(/waves: waveData\[(\d+)\]/)[1]);
    const stars=Number(r.match(/unlock: (\d+)/)[1]);
    const counts=Array.from({length:100},(_,j)=>waves[id][j+1].wave.filter(Boolean).length);
    assert.ok(counts.every(n=>n>0&&n<=1000));
    result[code]={id,stars,counts};
}
assert.equal(Object.keys(result).length,48);
assert.equal(result['1-1'].counts[0],3);
writeFileSync(process.argv[3],JSON.stringify(result)+'\n');
console.log('PASS 48 route thresholds and 4,800 Vanilla wave counts');
