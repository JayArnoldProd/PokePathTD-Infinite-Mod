// Exercise campaign rules without accessing any player's database.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL,fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../context/online-boards-182/',import.meta.url));
const esbuild=createRequire(root+'package.json')('esbuild');
const out=fileURLToPath(new URL('../context/forecast_182/test-campaign.mjs',import.meta.url));
esbuild.buildSync({entryPoints:[root+'app/api/league/campaign.ts'],bundle:true,format:'esm',platform:'node',outfile:out});
const {empty,reconcile,add,pool,gear,equip,recheck,unlocks,stars,family,copyName,restock,challengeReady}=await import(pathToFileURL(out));
const state=empty();
reconcile(state);
assert.equal(state.party.length,0);
add(state,0);assert.equal(state.party.length,1);
assert.equal(state.stock.length,10);assert.equal(new Set(state.stock).size,10);
const old=state.stock[0];
state.bag.push(old);state.stock[0]=null;restock(state);assert.ok(!state.stock.includes(old));
const track={wave:1,hp:14,best:100,layout:[]};
for(let n=0;n<300&&pool(state).length;n++)add(state,pool(state)[0]);
assert.equal(pool(state).length,0);assert.equal(state.party.length,154);
assert.equal(challengeReady(state,'1-1'),false);
for(let i=0;i<48;i++)state.routes[(1+Math.floor(i/4))+'-'+(i%4+1)]={...track};
state.routes['event-20']={...track,best:1};
reconcile(state);
assert.equal(stars(state),4800);assert.ok(challengeReady(state,'1-1'));
assert.equal(state.party.length,154);
assert.equal(unlocks(state).length,132);
assert.equal(state.bag.length,1);
for(let i=0;i<286;i++)add(state,i);
state.levels[0]=82;
assert.deepEqual(unlocks(state),[]);
state.bag=Object.keys(gear);
const index=n=>state.party.findIndex((_,i)=>family(state,i)===n);
assert.equal(copyName(state,index('ditto')),'charizard');
const available=Object.values(gear).filter(x=>x.megaStone).map(item=>item.id);
const {species,canHold}=await import(pathToFileURL(root+'app/api/league/runtime/Vanilla.mjs'));
let stones=0;
for(const k of available){
 for(let i=0;i<state.party.length;i++){
  state.levels[i]=100;
  const id=state.party[i];
  const ready=species(id,100);
  if(!canHold(id,100,k)&&!(ready.switchable&&canHold(id,100,k,true)))continue;
  state.alt[i]=!canHold(id,100,k);
  assert.ok(equip(state,i,k));assert.equal(state.held.filter(h=>gear[h]?.megaStone).length,1);
  stones++;break;
 }
}
assert.equal(stones,44);
assert.equal(equip(state,0,'__proto__'),false);assert.equal(equip(state,0,'icyRockNotReal'),false);
assert.equal(equip(state,0,'gimmighoul'),false);
assert.ok(equip(state,0,'protein'));assert.ok(equip(state,1,'protein'));assert.equal(state.held[0],null);
const ink=index('inkay');state.levels[ink]=29;assert.ok(equip(state,ink,'inverter'));state.levels[ink]++;recheck(state,ink);
assert.equal(state.inverted,true);
assert.equal(species(state.party[ink],30,null,false,state.inverted).name,'malamar');
console.log('PASS one starter, egg pool, challenge gates, shop queue, all 286 families, 44 Mega Stones, gear transfer and Inkay');
