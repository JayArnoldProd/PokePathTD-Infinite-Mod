// Deterministic combat tests against the exact bundles used by the Worker.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const client=await readFile(new URL('../windows/mods/patches/League.js',import.meta.url),'utf8');
assert.ok(!client.includes("post('finish'")&&!client.includes("post('submit'"));
assert.ok(client.includes("action==='battle'?{route,units:layout,repeat,speed}"));
for(const mode of ['Vanilla','INFINITE']){
 const {simulate}=await import('./site/app/api/league/runtime/'+mode+'.mjs');
 const scenario={map:0,wave:1,health:14,stars:0,units:[[0,1,1,0]],seed:17};
 const a=simulate(scenario);
 assert.deepEqual(a,simulate(scenario));
 assert.deepEqual([a.win,a.health,a.kills,a.ticks],[true,11,0,2564]);
 const loss=simulate({...scenario,health:1});
 assert.equal(loss.health,0);
 assert.equal(loss.win,false);
 assert.throws(()=>simulate({...scenario,units:[[0,100,0,0]]}),/placement/);
 assert.throws(()=>simulate({...scenario,units:[[0,1,1,0],[1,1,1,0]]}),/placement/);
 const strong=simulate({...scenario,wave:30,units:[[0,100,1,0]]});
 assert.ok(strong.win&&strong.kills>0&&strong.gold>0);
 if(mode==='INFINITE')assert.ok(simulate({...scenario,wave:101,units:[[0,150,1,0]]}).ticks>0);
 console.log('PASS',mode,'movement, damage, loss, placement, kills, gold and deterministic replay');
}
