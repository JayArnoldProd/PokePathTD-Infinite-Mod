import {Game} from './Game.js';
import {Area} from './core/Area.js';
import {Tower} from './component/Tower.js';
import {Pokemon} from './component/Pokemon.js';
import {routeData} from './data/routeData.js';
import {pokemonData} from './data/pokemonData.js';
import {advance,reset,stub,noop,drawRandom} from './host.js';
import {ItemController} from './controller/ItemController.js';
import {species,gear} from './collection.js';
export * from './collection.js';
export function simulate({map,wave,health,stars,units,seed,trace=true,bag=[],live=null}){
 reset(seed);
 const gained=new Set(),badges=new Set(live?.badges||[]);
 const player={health:Array(80).fill(health),records:Array(80).fill(0),stars,extraGold:[[25,1],[100,2],[300,3],[400,4],[450,5],[800,10],[850,20],[875,20]].reduce((v,[n,b])=>v+Math.floor(stars/n)*b,badges.size*2),
    gold:0,enemyStats:{},secrets:Object.fromEntries((live?.owned||[]).map(k=>[k,true])),secretItems:{},items:[],stats:{defeatedSpecies:new Set(),defeatedEnemies:0,highestHit:0,appliedBurns:0,appliedPoisons:0,appliedStuns:0,appliedSlows:0,appliedCurses:0},
    changeGold(amount){this.gold+=amount},
    getDamaged(n){if(main.area.iceBody)main.area.iceBodyActivated=true;if(main.area.sturdy&&!main.area.sturdyUsed){main.area.sturdyUsed=true;n--}this.health[map]=Math.max(0,this.health[map]-Math.max(0,n))},
    getHealed(n){const prev=this.health[map];this.health[map]=Math.min(14,prev+n);
      if(this.health[map]>prev)for(const e of main.area.enemies)if(e.passive?.id==='vitalBond'&&e.hp>0&&!e.dying)e.stunFromVitalBond()},
    recordEnemyDamage:noop,recordEnemyEscaped:noop,recordEnemyDefeated:noop,unlockAchievement(i){if(!badges.has(i)){badges.add(i);this.extraGold+=2;this.achievementsRework[i].status=true}},updateAchievementProgress:noop,
    achievementProgress:{},achievementsRework:Array.from({length:200},(_,i)=>({status:badges.has(i)})),getItem:noop};
 player.records[map]=wave-1;
 const game=Object.assign(Object.create(Game.prototype),{ctx:stub,canvas:{},canvasBackground:{},canvasEffect:{},
   chrono:stub,speedFactor:1,stopped:false,canvasShake:{},shakeCanvas:noop,resizeCanvas(xl,xlv,xlh){
    this.canvas.width=xlh?2160:xl?1440:720;this.canvas.height=xlv?1872:624
   }});
 const main={mute:[true,true,true],player,game,team:{pokemon:[]},UI:stub,utility:stub,lang:0,box:{pokemon:[]},mapScene:{},editorScene:{},shop:{},itemController:stub,showDamage:0,particles:0,displayHealth:0};
 main.isSectionOpen=()=>false;
 main.UI=new Proxy({tilesCountNum:[0,0,0,0],getSecret:k=>gained.add(k)},{get:(o,k)=>o[k]??stub});
 game.main=main;
 main.itemController=new ItemController(main);
 player.items=Array.from(new Set([...bag,...units.map(u=>u[4]).filter(Boolean)]),key=>({...gear[key]}));
 const routeWaves=Array(80).fill(1);
 routeWaves[map]=wave;
 const area=main.area=new Area(main,{routeWaves,routeNumber:map});
 if(live?.challenge)area.loadArea(map,wave,false,live.challenge);
 if(area.waveNumber!==wave||area.map.id!==map||(area.map.isSecret&&wave!==1))throw Error('route');
 const actors=new Map(),targets=['first','last','highHP','lowHP'],spentLevels={},positions=new Map();
 let spent=0;
 const used=new Set(),holders=new Set();let mega=false;
 function create([id,level,index,target,held,alt,inverted,copy,slot]){
    const {name,tiles,base}=species(id,level,held,alt,inverted,copy),tile=area.placementTiles[index];
    const item=gear[held];
    if(held){
      if(holders.has(held)||(mega&&item.megaStone))throw Error('gear');
      holders.add(held);if(item.megaStone)mega=player.megaInTeam=true;
    }
    if(index>=0){
      if(!tile||!tiles.includes(tile.land)||used.has(index))throw Error('placement');
      used.add(index);
    }
    const actor=new Pokemon(pokemonData[name],level,targets[target],main,undefined,false,item,undefined,false,false,!!item?.megaStone);
    if(item?.megaStone)actor.baseSpecie=pokemonData[base];
    if(actor.id===70){actor.adn=pokemonData[copy||name];actor.transformADN(actor.targetMode)}
    if(live?.challenge?.lvlCap)actor.setStatsLevel(live.challenge.lvlCap);
    if(slot!==undefined)actors.set(slot,actor);
    return actor;
 }
 for(const row of units){
    main.team.pokemon.push(create(row));
    positions.set(row[8]??row[0],[row[8]??row[0],row[2],row[3]]);
 }
 function countTeam(){
 const count=ids=>main.team.pokemon.filter(a=>ids.includes(a.adn?.id??a.id)).length;
 player.fossilInTeam=count([58,59,63,64,65,66,94,140,136,151,247]);
 player.pastInTeam=count([179,239]);player.futureInTeam=count([178,238]);
 }
 countTeam();
 for(const [i,actor] of main.team.pokemon.entries()){
    const tile=area.placementTiles[units[i][2]];
    const t=new Tower(main,tile.position.x,tile.position.y,game.ctx,actor,tile);
    area.towers.push(t);tile.tower=actor;actor.isDeployed=true;actor.tilePosition=tile.id;
 }
 area.recalculateAuras();area.checkWeather();
 area.newWave();
 if(!area.waveActive||!area.enemies.length&&!area._spawnQueue?.length)throw Error('spawn');
 // Orders only carry server-selected ticks. Replay the same combat prefix before each change.
 const orders=live?.orders||[];
 let cursor=0;
 function apply([at,action,slot,value,target]){
    let actor=actors.get(slot);
    if(!actor)actor=create(live.members[slot]);
    if(action==='level'){
      if(live.challenge?.lvlCap)throw Error('level');
      let n=0;
      for(;n<value&&actor.lvl<live.cap;n++){
        const cost=actor.cost;
        if(!Number.isSafeInteger(cost)||cost<1)throw Error('level');
        if(live.gold+Math.floor(player.gold)-spent<cost)break;
        spent+=cost;
        actor.levelUp();
      }
      if(!n)throw Error('funds');
      spentLevels[slot]=actor.lvl;
      return;
    }
    if(action==='aim'){
      if(!actor.isDeployed)throw Error('placement');
      actor.changeTargetMode(targets[value]);positions.get(slot)[2]=value;
      return;
    }
    if(area.heavyMetal)throw Error('placement');
    game.deployingUnit=actor;
    if(action==='recall'){
      if(!actor.isDeployed)throw Error('placement');
      game.retireUnit();positions.delete(slot);
      main.team.pokemon=main.team.pokemon.filter(v=>v!==actor);countTeam();
      return;
    }
    const tile=area.placementTiles[value];
    if(action!=='place'||!tile||tile.tower||!tile.canPlacePokemonHere(actor))throw Error('placement');
    if(!actor.isDeployed){
      if(positions.size>=live.slots)throw Error('placement');
      main.team.pokemon.push(actor);countTeam();
    }
    actor.changeTargetMode(targets[target]);
    game.moveUnitToTile(tile,true);
    if(!actor.isDeployed||tile.tower!==actor)throw Error('placement');
    positions.set(slot,[slot,value,target]);
 }
 let ticks=0, stride=12, total=0,frames=[],ids=[],operations=0;
 function frame(){
   const data=[];
   for(const e of area.enemies){
      let index=ids.indexOf(e.enemy.id);
      if(index<0){index=ids.length;ids.push(e.enemy.id)}
      data.push(index,Math.round(e.center.x),Math.round(e.center.y),Math.max(0,Math.ceil(e.hp/e.hpMax*100)));
   }
   const shots=[];
   for(const t of area.towers){
    for(const p of t.projectiles.slice(0,10)){
        if(p.position)shots.push(Math.round(p.position.x),Math.round(p.position.y));
    }
   }
   frames.push([ticks,player.health[map],data,shots,Math.floor(player.gold)-spent]);total+=data.length+shots.length;
   if(total>60000){frames=frames.filter((_,i)=>!(i%2));stride*=2;total=frames.reduce((n,f)=>n+f[2].length+f[3].length,0)}
 }
 while(player.health[map]>0&&(area.enemies.length||area._spawnQueue?.length)){
    while(cursor<orders.length&&orders[cursor][0]===ticks)apply(orders[cursor++]);
    if(trace&&ticks%stride===0)frame();
    operations+=area.enemies.length;
    if(++ticks>36000||operations>2400000)throw Error('simulation limit');
    advance(1000/60);game.step(1000/60);
 }
 if(trace)frame();
 const hp=player.health[map];if(hp>0&&(area.enemies.length||area._spawnQueue?.length))throw Error('unfinished');
 if(!Number.isFinite(player.gold)||!Number.isFinite(hp))throw Error('invalid outcome');
 if(cursor!==orders.length)throw Error('late');
 if(hp>0){
    for(const t of area.towers)if(t.ability.id==='triage'&&drawRandom()<0.05)player.getHealed(1);
    if(area.pendingHeal>0)player.getHealed(area.pendingHeal);
 }
 if(player.secrets.klefki)gained.add('klefki');
 if(area.towers.some(t=>t.mimikyuSecretReady))gained.add('mimikyu');
 return {win:hp>0,health:player.health[map],badges:[...badges],rewards:[...gained],layout:[...positions.values()],spent,levels:spentLevels,ticks,gold:Math.floor(player.gold),kills:player.stats.defeatedEnemies,frames,ids};
}
