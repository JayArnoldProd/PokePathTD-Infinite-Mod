import assert from 'node:assert/strict';
for(const mode of ['Vanilla','INFINITE']){
 const path='../context/forecast_182/referee/'+mode+'-engine/';
 const {simulate,species,families,gear,canHold,eggs,rewards,inventory}=await import(path+'simulation.js');
 const {routeData}=await import(path+'data/routeData.js');
 const {pokemonData}=await import(path+'data/pokemonData.js');
 const errors=new Set(),forms=new Set(),tested=new Set();let runs=0;
 const trials=Object.values(routeData).map(m=>[m.id,m.placementTile.filter(Boolean),m.isSecret]);
 const check=(id,lvl,held=null,alt=false,inverted=false,map=null,wave=1)=>{
  const s=species(id,lvl,held,alt,inverted);
  const m=trials.find(([k,tiles,secret])=>(map==null?!secret:k===map)&&tiles.some(t=>s.tiles.includes(t)));
  if(!m)throw Error('No map for '+s.name);
  const pos=m[1].findIndex(t=>s.tiles.includes(t));
  try{
    const a=simulate({map:m[0],wave,health:14,stars:0,units:[[id,lvl,pos,0,held,alt,inverted]],seed:1971,trace:false});
    if(!Number.isFinite(a.gold))throw Error('gold');
    runs++;forms.add(s.name);if(held)tested.add(held);
  }catch(e){if(!errors.has(e.message))console.log(mode,m[0],s.name,held,e.message,e.stack.split('\n')[1]?.split('/').pop());errors.add(e.message)}
 };
 console.log(mode,families.length,eggs.length,rewards.length,inventory.length,inventory.filter(k=>gear[k].isEquipable).length);
 assert.equal(new Set(families.map(n=>pokemonData[n].id)).size,286);
 assert.equal(new Set([...eggs,...rewards,...Array.from({length:16},(_,i)=>i)]).size,286);
 for(let id=0;id<families.length;id++){
  const levels=new Set([1,100]);let d=pokemonData[families[id]];
  while(d.evolution){levels.add(d.evolution.level);d=pokemonData[d.evolution.pokemon]}
  for(const lvl of levels){
   const s=species(id,lvl,null,false,true);
   if(!forms.has(s.name)||lvl===100)check(id,lvl,null,false,true,null,lvl===100?30:1);
   if(s.switchable)check(id,lvl,null,true,true);
   for(const key of inventory)if(!tested.has(key)&&gear[key].isEquipable){
     for(const alt of s.switchable?[false,true]:[false])if(canHold(id,lvl,key,alt,true)){
       check(id,lvl,key,alt,true,null,lvl===100?30:1);break;
     }
   }
  }
 }
 for(const [map,,secret] of trials)if(secret)check(families.findIndex((_,i)=>trials[map][1].some(t=>species(i,100).tiles.includes(t))),100,null,false,false,map);
 console.log(mode,runs,'forms',forms.size,'held',tested.size,'errors',errors.size,
  'missing',JSON.stringify(Object.keys(pokemonData).filter(k=>!forms.has(k))),JSON.stringify(inventory.filter(k=>gear[k].isEquipable&&!tested.has(k))));
 if(errors.size||forms.size!==571||tested.size!==194)process.exitCode=1;
}
