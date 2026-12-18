import * as engine from './runtime/Vanilla.mjs';
import thresholds from './rules.json';
export type Order=[number,string,number,number,number];
export type Live={route:string,initial:number[][],orders:Order[],since:number,anchor:number,speed:number,repeat:boolean,seed:number,end:number};
export type Track={best:number,wave:number,hp:number,layout:number[][],ribbons?:number[],claims?:string[]};
export type Trial={route:string,rules:number[],picked:number[],offers:number[],rerolled:boolean};
export type Campaign={
 gold:number,levels:number[],routes:Record<string,Track>,badges:number[],maps:number[],redeemed:string[],
 party:number[],bag:string[],held:(string|null)[],alt:boolean[],inverted:boolean,copy:number,eggPrice:number,
 stock:(string|null)[],live?:Live,trial?:Trial,mirage?:boolean
};
export const empty=():Campaign=>({gold:50,levels:[],routes:{},party:[],bag:[],held:[],alt:[],inverted:false,copy:0,eggPrice:10,badges:[],maps:[],redeemed:[],stock:[]});
export const encounters:Record<number,string>={20:'manaphy',30:'mew',31:'victini',32:'marshadow',33:'farfetchdGalar',35:'calyrex',46:'spectrier',55:'glastrier'};
export const specials:Record<string,{stars:number,id:number}>=Object.fromEntries(Object.keys(encounters).map(id=>['event-'+id,{id:Number(id),stars:0}]));
export const stars=(s:Campaign)=>Object.entries(s.routes).reduce((n,[key,r])=>n+(Object.hasOwn(specials,key)?0:Math.min(100,r.best)),0);
const names:Record<number,string>=Object.fromEntries(Object.entries(thresholds).map(([k,v])=>[v.id,k]));
const families=engine.families;
export const gear=engine.gear;
export const sources:Record<string,{route:string,price:number}>={};
for(const [id,keys] of Object.entries(engine.challenges)){
 keys.forEach((key,i)=>{sources[key]={route:names[+id],price:[2,3,5,1][i]}});
}
export const normalSlots=[0,0,1,1,0,0,2,2,0,0];
export function restock(s:Campaign){
 for(const [i,pool] of normalSlots.entries())if(!s.stock[i]){
   s.stock[i]=engine.shops[pool].find(id=>!s.bag.includes(id)&&!s.stock.includes(id))??null;
 }
}
export function add(s:Campaign,id:number){
 if(id<0||id>=families.length||s.party.includes(id))return;
 s.party.push(id);s.levels.push(1);
}
export function grant(s:Campaign,key:string){
 const id=families.indexOf(key);
 if(id>=0)add(s,id);
 else if(Object.hasOwn(gear,key)&&!s.bag.includes(key))s.bag.push(key);
}
export function unlockMap(s:Campaign,id:number){if(!s.maps.includes(id))s.maps.push(id)}
export function reconcile(s:Campaign){
 s.badges??=[];s.maps??=[];s.redeemed??=[];s.stock??=[];
 restock(s);
}
export function catalog(s:Campaign){
 return engine.inventory.map(id=>({id,price:s.stock.includes(id)?gear[id].price:0,
   hint:sources[id]?sources[id].route+' · '+sources[id].price+' ribbons':engine.shops.some(x=>x.includes(id))?'Shop queue':'Hidden on '+names[id==='beedrillite'?39:6]}));
}
export function unlocks(s:Campaign){
 const known=new Set(s.party);
 return families.flatMap((name,id)=>{
   if(known.has(id))return [];
   const boss=Object.keys(engine.bosses).find(k=>engine.bosses[+k]===({diancie:'carbink',latios:'latias'} as Record<string,string>)[name]||engine.bosses[+k]===name);
   const hint=engine.eggs.includes(id)?'Egg':sources[name]?sources[name].route+' · 3 ribbons':boss?names[+boss]+' boss':Object.values(encounters).includes(name)?'Secret map':Object.values(engine.codes).some(c=>c.reward.key===name)?'Gift code':'Secret';
   return [{name,hint}];
 });
}
export const discoveries:Record<number,string[]>={2:['greavard'],4:['cacnea'],11:['dhelmise','map20'],13:['ducklett'],16:['sandygast'],26:['map31'],15:['map32'],29:['map33'],34:['map35'],27:['bronzor'],28:['spiritomb'],39:['beedrillite'],6:['gengarite']};
export const available=(s:Campaign,route:string)=>{
 const m=thresholds[route as keyof typeof thresholds];
 if(!m||s.trial||m.stars>stars(s))return [];
 return (discoveries[m.id]||[]).filter(k=>k.startsWith('map')?!s.maps.includes(+k.slice(3))&&(k!=='map33'||s.maps.includes(-1)):
    !s.party.includes(families.indexOf(k))&&!s.bag.includes(k)&&(k!=='bronzor'||s.routes[route]?.wave===50));
};
export const levels=[[0,75,50],[0,8,6],[0,25,50],[0,1],[0,1],[0,1],[0,1]];
export const flags=['lvlCap','slotLimit','toughEnemies','draft','noItems','permadeath','mirror'];
export function rules(t?:Trial):false|Record<string,number|boolean>{
 if(!t)return false;
 return Object.fromEntries(t.rules.map((n,i)=>[flags[i],levels[i][n]||false]));
}
export function draft(s:Campaign){
 const t=s.trial!;
 t.offers=[];
 if(!t.rules[3]||t.picked.length>=(levels[1][t.rules[1]]||10))return;
 const pool=s.party.map((_,i)=>i).filter(i=>!t.picked.includes(i));
 for(let j=0;j<3&&pool.length;j++)t.offers.push(pool.splice(crypto.getRandomValues(new Uint32Array(1))[0]%pool.length,1)[0]);
}
export function challengeReady(s:Campaign,route:string){
 return stars(s)>=540&&s.party.length>30&&s.routes[route]?.best>=100&&Object.hasOwn(thresholds,route);
}
export function eggLine(s:Campaign,slot:number){
 if(family(s,slot)==='nincada'&&s.levels[slot]>=20)grant(s,'shedinja');
 recheck(s,slot);
}
export function pool(s:Campaign):number[]{
 for(const ids of engine.pools as number[][]){
  const left=ids.filter(id=>id>=0&&!s.party.includes(id));
  if(left.length)return left;
 }
 return [];
}
export const validUnit=(s:Campaign,i:number)=>Number.isSafeInteger(i)&&i>=0&&i<s.party.length;
export const family=(s:Campaign,i:number)=>families[s.party[i]];
export function copyName(s:Campaign,i:number){
 if(family(s,i)!=='ditto')return null;
 const n=s.copy;
 return engine.species(s.party[n],s.levels[n],null,!!s.alt[n],s.inverted).base;
}
export function equip(s:Campaign,i:number,key:unknown){
 if(!validUnit(s,i))return false;
 if(key===null){s.held[i]=null;return true}
 if(typeof key!=='string'||!s.bag.includes(key)||!Object.hasOwn(gear,key)||
    !engine.canHold(s.party[i],s.levels[i],key,!!s.alt[i],s.inverted))return false;
 const current=engine.species(s.party[i],s.levels[i],null,!!s.alt[i],s.inverted);
 const secret:Record<string,string>={'strangeIdol/corsola':'corsolaGalar','poisonBarb/weavile':'sneaselHisui','icyRock/sandslash':'sandshrewAlola','ancientSword/samurott':'samurottHisui'};
 if(secret[key+'/'+current.name])grant(s,secret[key+'/'+current.name]);
 if(key==='inverter'&&family(s,i)==='inkay'&&s.levels[i]>=30)s.inverted=true;
 for(let j=0;j<s.held.length;j++){
   const old=s.held[j];
   if(old===key||(old&&gear[key].megaStone&&gear[old].megaStone))s.held[j]=null;
 }
 s.held[i]=key;
 return true;
}
export function recheck(s:Campaign,i:number){
 if(family(s,i)==='inkay'&&s.held[i]==='inverter'&&s.levels[i]>=30)s.inverted=true;
 const id=s.held[i];
 if(id&&!engine.canHold(s.party[i],s.levels[i],id,!!s.alt[i],s.inverted))s.held[i]=null;
}
