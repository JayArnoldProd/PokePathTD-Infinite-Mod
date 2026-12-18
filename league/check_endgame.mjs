// A late-game fixture against the real handler and SQL, only in a disposable in-memory database.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL,fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../context/online-boards-182/',import.meta.url));
const esbuild=createRequire(root+'package.json')('esbuild');
const out=fileURLToPath(new URL('../context/forecast_182/test-late.mjs',import.meta.url));
const sql=new DatabaseSync(':memory:');
for(const f of readdirSync(root+'drizzle').filter(x=>x.endsWith('.sql')).sort())sql.exec(readFileSync(root+'drizzle/'+f,'utf8'));
globalThis.testDB={
 prepare(q){
  const stmt=sql.prepare(q);
  let values=[];
  return {bind(...v){values=v;return this},first(key){const r=stmt.get(...values);return key?r?.[key]:r},
    all(){return {results:stmt.all(...values)}},run(){return {meta:stmt.run(...values)}}};
 },
 batch(ops){sql.exec('BEGIN');try{const result=ops.map(o=>o.run());sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}
};
await esbuild.build({entryPoints:[root+'app/api/league/route.ts'],bundle:true,format:'esm',platform:'node',outfile:out,
 plugins:[{name:'test',setup(b){
  b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'db',namespace:'memory'}));
  b.onLoad({filter:/.*/,namespace:'memory'},()=>({contents:'export const env={DB:globalThis.testDB}'}));
 }}]});
let now=1720000000000;Date.now=()=>now;
const {POST}=await import(pathToFileURL(out));
const runtime=root+'app/api/league/runtime/';
const builds=JSON.parse(readFileSync(root+'app/api/league/builds.json'));
for(const mode of ['Vanilla','INFINITE']){
 const {families,gear}=await import(pathToFileURL(runtime+mode+'.mjs'));
 const edition=mode.toLowerCase()+'-rp-182',build=builds[edition][0],key=randomBytes(32).toString('hex');
 let p={};
 async function action(action,data={},expect=200){
   const r=await POST(new Request('http://localhost/api/league',{method:'POST',body:JSON.stringify({action,key,edition,build,...(action==='join'||action==='profile'||action==='erase'?{}:{revision:p.revision}),...data})}));
   const body=await r.json();
   assert.equal(r.status,expect,action+' '+JSON.stringify(data)+' '+body.error);
   if(expect===200)p=body;return body;
 }
 await action('join');
 assert.equal(p.roster.length,0);
 await action('starter',{unit:1});
 assert.equal(p.roster[0].name,'treecko');
 await action('starter',{unit:0},403);
 await action('battle',{route:'1-1',repeat:false,speed:1,units:[]});
 const empty=p.stream.ticks;
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM scores').get().n,0);
 now+=400;await action('order',{command:'place',unit:0,value:1,target:0});
 assert.deepEqual(p.stream.layout,[[0,1,0]]);
 await action('order',{command:'level',unit:0,value:1,target:0,tick:0},400);
 await action('order',{command:'level',unit:0,value:1,target:0});
 assert.equal(p.roster[0].level,2);
 await action('order',{command:'level',unit:0,value:1,target:0},403);
 now+=100;await action('order',{command:'aim',unit:0,value:2,target:0});
 await action('order',{command:'place',unit:0,value:2,target:1});
 assert.deepEqual(p.stream.layout,[[0,2,1]]);
 await action('order',{command:'recall',unit:0,value:0,target:0});
 assert.deepEqual(p.stream.layout,[]);
 await action('pace',{speed:5});await action('sync');assert.ok(p.stream);
 await action('purchase',{item:'protein'},403);
 now+=60000;await action('sync');assert.ok(p.battle.win);
 assert.equal(p.roster[0].level,2);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM scores').get().n,1);
 await action('sync',{},403);
 assert.equal(p.stars,1);
 console.log('PASS',mode,'mid-wave place/upgrade/move/target/recall and server clock');
 const state={party:families.map((_,i)=>i),levels:families.map(()=>100),routes:{},gold:1e12,bag:Object.keys(gear),held:[],alt:[],inverted:true,copy:0,eggPrice:50000};
 for(let n=0;n<48;n++)state.routes[(1+Math.floor(n/4))+'-'+(n%4+1)]={wave:1,hp:14,best:100,layout:[]};
 sql.prepare('UPDATE campaigns SET state=?').run(JSON.stringify(state));
 await action('profile');
 assert.equal(p.roster.length,286);assert.equal(p.bag.length,207);assert.equal(p.eggPrice,null);assert.equal(p.stars,4800);
 const gallade=families.indexOf('ralts'),ditto=families.indexOf('ditto');
 await action('switchForm',{unit:gallade});assert.equal(p.roster[gallade].name,'gallade');
 await action('equip',{unit:gallade,item:'galladite'});assert.equal(p.roster[gallade].name,'megaGallade');
 await action('switchForm',{unit:gallade},403);
 await action('equip',{unit:0,item:'galladite'},403);
 await action('transform',{unit:ditto,source:gallade});assert.equal(p.copy,gallade);
 await action('equip',{unit:0,item:'protein'});await action('equip',{unit:1,item:'protein'});assert.equal(p.roster[0].held,null);
 await action('egg',{},403);
 const {routeData}=await import('../context/forecast_182/referee/'+mode+'-engine/data/routeData.js');
 const layout=(map,ids)=>{
    const tiles=routeData[map].placementTile.filter(Boolean),used=new Set();
    return ids.map(i=>{const pos=tiles.findIndex((t,j)=>p.roster[i].tiles.includes(t)&&!used.has(j));assert.ok(pos>=0);used.add(pos);return [i,pos,0]});
 };
 await action('battle',{route:'1-1',speed:5,repeat:false,units:layout(0,[gallade,ditto,0,1,2,3,4,5,6,7])});
 now+=1000000;await action('sync');assert.ok(p.battle.win);
 const surface=Object.keys(p.discoveries).find(k=>p.discoveries[k].includes('map20'));
 await action('discover',{route:surface,secret:'map20',answer:''});
 await action('battle',{route:'event-20',speed:5,repeat:false,units:layout(20,[0])});
 now+=1000000;await action('sync');
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM scores').get().n,1);
 assert.equal(p.stars,4800);assert.equal(p.routes['event-20'].wave,1);
 await action('challenge',{route:'1-1',rules:[2,2,1,0,1,0,1]});
 assert.equal(p.slots,6);
 await action('battle',{route:'1-1',speed:5,repeat:false,units:layout(0,[0,1,2])});
 now+=1000000;await action('sync');
 await action('quit');assert.ok(!p.trial);
 await action('erase');
 console.log('PASS',mode,'full inventory, form, Mega, Ditto, 10 towers, challenge and isolated encounter');
}
sql.close();
