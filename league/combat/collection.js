import {pokemonData as p,allPokemon,eggListData,forcedInitialPool,forcedSecondaryPool} from './data/pokemonData.js';
import {items} from './data/items.js';
import {ItemController} from './controller/ItemController.js';
import {PlacementTile} from './component/PlacementTile.js';

// The first sixteen slots keep the verified campaign's original order.
const names=['charmander','treecko','froaki','natu','spoink','murkrow','voltorb','machop','mankey','chimchar','tangela','spinarak','barboach','remoraid','psyduck','shuckle'];
export const families=[...new Set([...names,...allPokemon])];
export const eggs=eggListData.map(k=>families.indexOf(k));
export const pools=[forcedInitialPool,forcedSecondaryPool].map(a=>a.map(k=>families.indexOf(k))).concat([eggs]);
export const rewards=families.map((_,i)=>i).filter(i=>i>=names.length&&!eggs.includes(i));
export const gear=Object.fromEntries(items.map(v=>[v.id,v]));
export const inventory=items.map(v=>v.id);
const checker=new ItemController({});
const alternate={gardevoir:'gallade',lycanrocDay:'lycanrocNight',aegislash:'aegislashSword',armarouge:'ceruledge',
 frillishM:'frillishF',jellicentM:'jellicentF',flapple:'appletun',scyther:'scizor',glalie:'froslass'};
function form(i,level,alt,inverted){
 let d=p[families[i]],steps=0;
 if(!d||!Number.isSafeInteger(level)||level<1)throw Error('family');
 while(d.evolution&&level>=d.evolution.level&&(d.id!==95||inverted)&&++steps<6)d=p[d.evolution.pokemon];
 const other=alternate[d.key];
 if(alt&&!other)throw Error('form');
 return [alt?p[other]:d,other];
}
function eligible(d,level,item){
 return !!item?.isEquipable&&(!item.megaStone||!!d.mega?.[item.megaPos])&&
    checker.canEquip(item,{...d,specie:d,lvl:level});
}
export function canHold(i,level,id,alt=false,inverted=false){
 return eligible(form(i,level,alt,inverted)[0],level,gear[id]);
}
export function species(i,level,id=null,alt=false,inverted=false,copy=null){
 let [d,other]=form(i,level,alt,inverted);
 const base=d.key,item=id?gear[id]:null;
 if(id&&!eligible(d,level,item))throw Error('gear');
 if(item?.megaStone)d=p[d.mega[item.megaPos]];
 const stats=d.id===70&&copy?p[copy]:d;
 const actor={id:d.id,tiles:stats.tiles,item};
 const tiles=[1,2,3,4].filter(land=>PlacementTile.prototype.canPlacePokemonHere.call({land},actor));
 return {name:d.key,base,tiles,range:stats.range.base+stats.range.scale*Math.min(level,100),cost:d.costScale,
   switchable:!!other,ability:stats.ability.id,held:id,mega:!!item?.megaStone};
}
export {shops} from './data/items.js';
import {routeData} from './data/routeData.js';
export const challenges=Object.fromEntries(Object.values(routeData).filter(m=>!m.isSecret).map(m=>[m.id,m.challengeReward]));
export const bosses=Object.fromEntries(Object.values(routeData).filter(m=>!m.isSecret).map(m=>[m.id,m.waves[100].wave.at(-1).id]));
export {codes,words} from './data/rewards.js';
