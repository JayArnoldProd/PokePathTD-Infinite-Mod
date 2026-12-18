// Loopback only. Direct API tests never publish synthetic scores.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
const base='http://127.0.0.1:18735/api/league';
const builds=JSON.parse(readFileSync(process.argv[2]||new URL('./site/app/api/league/builds.json',import.meta.url)));
async function test(edition){
 const mode=edition.split('-')[0],build=builds[edition][0],key=randomBytes(32).toString('hex');
 async function api(action,data={},expect=200){
    const r=await fetch(base,{method:'POST',body:JSON.stringify({action,edition,key,build,...data})});
    const raw=await r.text();assert.equal(r.status,expect,action+' '+r.status+' '+raw.slice(0,150));
    return JSON.parse(raw);
 }
 const scores=async m=>(await (await fetch(base+'?mode='+m)).json()).rows;
 try{
   const fresh=await api('join');
   assert.equal(fresh.roster.length,0);
   await api('starter',{unit:9,revision:fresh.revision},403);
   const p=await api('starter',{unit:0,revision:fresh.revision}),rev=p.revision;
   assert.equal(p.roster.length,1);
   assert.equal(p.unlocks.length,285);assert.equal(p.catalog.length,207);assert.equal(p.stock.filter(Boolean).length,10);
   const plan={revision:rev,route:'1-1',units:[[0,1,0]],repeat:false,speed:5};
   await api('starter',{unit:1,revision:rev},403);
   await api('submit',{wave:100},400);
   await api('finish',{win:true},400);
   await api('purchase',{item:'__proto__',revision:rev},403);
   await api('discover',{secret:'map20',answer:'',route:'1-1',revision:rev},403);
   await api('challenge',{route:'1-1',rules:[1,1,1,0,0,0,0],revision:rev},403);
   for(const extra of [{tick:900},{speed:100},{gold:123},{win:true},{levels:[100]},{units:[[0,1,0,2]]}])await api('battle',{...plan,...extra},400);
   for(const extra of [{units:[[4,1,0]]},{route:'event-20'},{units:[[0,0,0]]},{units:[[0,1,0],[0,2,0]]}])await api('battle',{...plan,...extra},403);
   const a=await api('battle',plan);
   const mine=async()=>(await scores(mode)).find(x=>x.alias===a.alias);
   assert.ok(a.stream);assert.equal(await mine(),undefined);
   await api('battle',plan,409);
   await api('order',{revision:a.revision,unit:0,command:'level',value:1,target:0,tick:0},400);
   const up=await api('order',{revision:a.revision,unit:0,command:'level',value:1,target:0});
   assert.equal(up.roster[0].level,2);
   await api('order',{revision:up.revision,unit:0,command:'level',value:1,target:0},403);
   let b=await api('sync',{revision:up.revision});
   while(b.stream){
     await wait(Math.ceil((b.stream.ticks-b.stream.position)*1000/(60*b.stream.speed))+35);
     b=await api('sync',{revision:b.revision});
   }
   assert.ok(b.battle.win);assert.equal(b.roster[0].level,2);
   const record=await mine();assert.equal(record.wave,1);assert.equal(record.ms,b.battle.ms);
   await api('sync',{revision:b.revision},403);
   const q=await api('egg',{revision:b.revision});
   assert.equal(q.roster.length,2);assert.equal(q.gold,b.gold-10);
   await api('egg',{revision:b.revision},409);
   console.log('PASS live orders, server time, starter, egg and score integrity',edition);
 }finally{await api('erase')}
}
await Promise.all(Object.keys(builds).map(test));
