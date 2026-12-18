import * as baseGame from './runtime/Vanilla.mjs';
import * as infiniteGame from './runtime/INFINITE.mjs';
import {type Campaign,type Live,type Order,type Track,empty,stars as countStars,specials,gear,catalog,add,reconcile,validUnit,family,pool,unlocks,copyName,equip,recheck,levels,grant,unlockMap,encounters,available,eggLine,challengeReady,rules,draft,restock} from './campaign';
const routeState=():Track=>({wave:1,hp:14,best:0,layout:[] as number[][]});
function price(scale:string,lvl:number){
  const l=Math.min(lvl,100);
  let cost=Math.min(scale==='veryHigh'?150000:100000,scale==='low'?Math.ceil(27*1.12**l)-11:
    scale==='mid'?Math.ceil(35*1.12**l)+(l-1)*5:Math.ceil(51*1.12**l)+l*3-1);
  for(let i=99;i<lvl&&cost<1e9;i++)cost=Math.floor(cost*1.02)+8000;
  return Math.min(cost,1e9);
}
import builds from './builds.json';
import thresholds from './rules.json';
import { env } from 'cloudflare:workers';

export const dynamic = 'force-dynamic';
const editions = {
  'vanilla-win-182': ['vanilla','Windows'],
  'vanilla-rp-182': ['vanilla','Retroid'],
  'infinite-win-182': ['infinite','Windows'],
  'infinite-rp-182': ['infinite','Retroid'],
} as const;
const allowedRoute = (v: unknown) => typeof v==='string' && /^(?:[1-9]|1[0-2])-[1-4]$/.test(v);
const headers = {
  'Access-Control-Allow-Origin':'*',
  'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers':'Content-Type',
  'Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff',
};
const send = (data:unknown,status=200) => Response.json(data,{status,headers});
const invalid = () => send({error:'Invalid league request'},400);
const digest = async (key:string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))),b=>b.toString(16).padStart(2,'0')).join('');
const first=['Lunar','Iron','Solar','Coral','Frost','Amber','Vivid','Sage','Swift','Icy','Jade','Dusk','Nova','Indigo','Wild','Storm'];
const last=['Fox','Owl','Bear','Lynx','Moth','Finch','Wolf','Ibis','Panda','Hawk','Wren','Crow','Mink','Orca','Toad','Hare'];
const handle=(owner:string) => first[parseInt(owner[0],16)]+last[parseInt(owner[1],16)]+'-'+owner.slice(2,9).toUpperCase();
export function OPTIONS(){return new Response(null,{status:204,headers})}

export async function GET(request:Request) {
  const params=new URL(request.url).searchParams;
  const mode=params.get('mode'), route=params.get('route')||'all';
  if ((mode!=='vanilla' && mode!=='infinite') || (route!=='all' && !allowedRoute(route))) return invalid();
  const sql=`WITH ranked AS (
      SELECT alias,platform,wave,ms,route,recorded,
        ROW_NUMBER() OVER(PARTITION BY owner ORDER BY wave DESC,ms ASC,recorded ASC,route) AS best
      FROM scores WHERE checked=${params.get("season")==="previous"?2:3} AND mode=?1 AND (?2='all' OR route=?2)
    ) SELECT alias,platform,wave,ms,route,recorded,COUNT(*) OVER() AS total FROM ranked
      WHERE best=1 ORDER BY wave DESC,ms ASC,recorded ASC,alias LIMIT 100`;
  const {results}=await env.DB!.prepare(sql).bind(mode,route).all();
  return send({mode,route,total:results[0]?.total||0,rows:results});
}

export async function POST(request:Request) {
  const type=request.headers.get('Content-Type')?.split(';')[0];
  if(type!=='text/plain' && type!=='application/json') return invalid();
  if(Number(request.headers.get('Content-Length'))>1024) return invalid();
  const reader=request.body?.getReader();
  if(!reader) return invalid();
  let data;
  try{
    let size=0,raw='';
    const decoder=new TextDecoder();
    for(;;){
      const chunk=await reader.read();
      if(chunk.done) break;
      size+=chunk.value.byteLength;
      if(size>1024){await reader.cancel();return invalid()}
      raw+=decoder.decode(chunk.value,{stream:true});
    }
    data=JSON.parse(raw+decoder.decode());
  }catch{return invalid()}
  if(!data || typeof data!=='object' || typeof data.edition!=='string' || !Object.hasOwn(editions,data.edition) ||
    typeof data.key!=='string' || !/^[a-f0-9]{64}$/.test(data.key)) return invalid();
  const {key,action,build}=data;
  const edition=data.edition as keyof typeof editions;
  const [mode,platform]=editions[edition];
  const vanilla=mode==='vanilla';
  const previous=await digest('league-v2:'+key);
  const owner=await digest('league-live:'+edition+':'+key);
  const alias=handle(previous);
  const now=Date.now(), minute=Math.floor(now/60000);
  const db=env.DB!;
  const ip=request.headers.get('CF-Connecting-IP');
  const bucket=await digest(minute+':'+(ip||owner));
  const count=await db.prepare(`INSERT INTO limits(bucket,start,count) VALUES(?,?,1)
    ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count`).bind(bucket,minute).first<number>('count');
  if(!count || count>180) return send({error:'slow'},429);
  if(count===1) await db.prepare('DELETE FROM limits WHERE start<?').bind(minute-2).run();
  const deny=(error:string)=>send({error},403);
  if(action==='erase'){
    const old=await digest('path-league:'+edition+':'+key);
    await db.batch([
      db.prepare('DELETE FROM scores WHERE mode=? AND owner IN (?,?,?)').bind(mode,old,owner,previous),
      db.prepare('DELETE FROM campaigns WHERE owner IN (?,?) AND edition=?').bind(owner,previous,edition),
      db.prepare('DELETE FROM runners WHERE owner IN (?,?) AND edition=?').bind(owner,previous,edition)
    ]);
    return send({erased:true});
  }
  const fields:Record<string,string[]>={
    join:[],starter:['revision','unit'],profile:[],egg:['revision'],purchase:['revision','item'],equip:['revision','unit','item'],
    switchForm:['revision','unit'],transform:['revision','unit','source'],upgrade:['revision','unit','amount'],battle:['revision','route','units','repeat','speed'],
    order:['revision','command','unit','value','target'],sync:['revision'],pace:['revision','speed'],
    challenge:['revision','route','rules'],quit:['revision'],pick:['revision','unit'],maps:['revision'],
    discover:['revision','route','secret','answer'],gift:['revision','code'],selectWave:['revision','route','wave']
  };
  if(!Object.hasOwn(fields,action)||typeof action!=='string')return invalid();
  const allowed=['action','edition','key','build',...fields[action]];
  if(Object.keys(data).some(k=>!allowed.includes(k)))return invalid();
  if(typeof build!=='string'||!builds[edition].includes(build))return deny('build');
  const engine=vanilla?baseGame:infiniteGame;
  const cap=vanilla?100:2147483647;
  if(action==='join'){
    await db.prepare('INSERT OR IGNORE INTO campaigns(owner,edition,revision,unlock,state) VALUES(?,?,?,0,?)')
      .bind(owner,edition,crypto.randomUUID(),JSON.stringify(empty())).run();
  }
  const row=await db.prepare('SELECT revision,unlock,state FROM campaigns WHERE owner=? AND edition=?')
    .bind(owner,edition).first<{revision:string,unlock:number,state:string}>();
  if(!row)return deny('session');
  const state:Campaign=JSON.parse(row.state);
  reconcile(state);
  const stars=()=>countStars(state);
  let trial=state.trial,challenge=rules(trial);
  const slots=()=>Number(challenge&&challenge.slotLimit)||6+[40,160,320,540].filter(n=>stars()>=n).length;
  const levelOf=(i:number)=>challenge&&challenge.lvlCap||state.levels[i];
  const eligible=(i:number)=>validUnit(state,i)&&(!trial?.rules[3]||trial.picked.includes(i));
  const stats=(i:number)=>engine.species(state.party[i],state.levels[i],state.held[i],!!state.alt[i],state.inverted,copyName(state,i));
  const squad=()=>state.party.map((_,id)=>{
    const {name,base,tiles,range,cost,switchable,held,ability}=stats(id),level=state.levels[id];
    return {name,base,tiles,range,level:levelOf(id),switchable,held,ability,eligible:eligible(id),family:family(state,id),cost:(challenge&&challenge.lvlCap)||level>=cap?0:price(cost,level)};
  });
  const profile=(revision:string,unlock:number)=>({alias,mode,revision,stars:stars(),slots:slots(),gold:state.gold,
      roster:squad(),routes:state.routes,delay:Math.max(0,unlock-Date.now()),bag:state.bag,copy:state.copy,
      eggPrice:pool(state).length?state.eggPrice:null,unlocks:unlocks(state),catalog:catalog(state),trial,live:state.live?.route,stock:state.stock,
      specials:Object.fromEntries(Object.entries(specials).map(([key,m])=>[key,{...m,locked:!state.maps.includes(m.id)&&!(m.id===30&&state.mirage)}])),
      discoveries:Object.fromEntries(Object.keys(thresholds).map(k=>[k,available(state,k)]))});
  if(action==='join'||action==='profile')return send(profile(row.revision,row.unlock));
  if(data.revision!==row.revision)return send({error:'stale'},409);
  if(now<row.unlock)return send({error:'running',delay:row.unlock-now},409);
  const revision=crypto.randomUUID();
  const guard='owner=? AND edition=? AND revision=?';
  const match=[owner,edition,row.revision];
  const save=(unlock:number)=>db.prepare('UPDATE campaigns SET state=?,revision=?,unlock=? WHERE '+guard)
    .bind(JSON.stringify(state),revision,unlock,...match);
  async function commit(){
    trial=state.trial;challenge=rules(trial);
    const res=await save(now).run();
    return res.meta.changes?send({...profile(revision,now),trial:state.trial}):send({error:'stale'},409);
  }
  if(action==='starter'){
    if(state.party.length||![0,1,2].includes(data.unit))return deny('starter');
    add(state,data.unit);return commit();
  }
  if(!state.party.length)return deny('starter');
  const moving=['order','sync','pace'].includes(action);
  if(moving!==!!state.live)return deny('running');
  const route=state.live?.route??data.route;
  const standard=allowedRoute(route);
  const regular=standard?thresholds[route as keyof typeof thresholds]:null;
  if(trial&&!moving&&!['battle','quit','pick','upgrade','equip','switchForm','transform'].includes(action))return deny('challenge');
  if(action==='maps'){
    state.mirage=crypto.getRandomValues(new Uint32Array(1))[0]%100===0;return commit();
  }
  if(action==='selectWave'){
    const t=state.routes[route];
    if(!regular||!t||!Number.isInteger(data.wave)||data.wave<1||data.wave>Math.min(cap,t.best+1))return deny('progress');
    t.wave=data.wave;return commit();
  }
  if(action==='gift'){
    if(typeof data.code!=='string'||data.code.length>120)return invalid();
    const entry=engine.codes[await digest(data.code.trim().toUpperCase())];
    if(!entry||state.redeemed.includes(entry.id))return deny('gift');
    const r=entry.reward;
    if(r.kind==='pokemon'&&r.key)grant(state,r.key);
    else if(r.kind==='map'&&r.id)unlockMap(state,r.id);
    else if(r.kind==='currency'&&r.amount)state.gold=Math.min(Number.MAX_SAFE_INTEGER,state.gold+r.amount);
    else return invalid();
    state.redeemed.push(entry.id);return commit();
  }
  if(action==='discover'){
    const {secret,answer}=data;
    if(!regular||regular.stars>stars()||typeof secret!=='string'||typeof answer!=='string')return invalid();
    if(available(state,route).includes(secret)){
      if(secret==='bronzor'&&answer!=='131214241')return deny('secret');
      if(secret.startsWith('map'))unlockMap(state,Number(secret.slice(3)));
      else grant(state,secret);
    }else if(secret==='unown'){
      const [yes,name,n,letter,word,extra]=answer.toUpperCase().split(' ');
      if(yes!=='YES'||name!==alias.toUpperCase()||n!=='28'||!word||engine.words[letter]?.toUpperCase()!==word||extra!==undefined)return deny('secret');
      grant(state,secret);
    }else if((secret==='chatot'&&answer==='0441')||(secret==='luvdisc'&&answer==='19')||(secret==='tyrunt'&&answer==='secrets'))grant(state,secret);
    else return deny('secret');
    return commit();
  }
  if(action==='challenge'){
    const v=data.rules;
    if(!standard||!challengeReady(state,route)||!Array.isArray(v)||v.length!==7||!v.some(Boolean)||
       !v.every((n,i)=>Number.isInteger(n)&&n>=0&&n<levels[i].length))return deny('challenge');
    state.trial={route,rules:v,picked:[],offers:[],rerolled:false};
    Object.assign(state.routes[route],{wave:1,hp:14,layout:[]});state.held=[];draft(state);
    return commit();
  }
  if(action==='quit'){
    if(!trial)return invalid();
    Object.assign(state.routes[trial.route],{wave:1,hp:14,layout:[]});delete state.trial;
    return commit();
  }
  if(action==='pick'){
    if(!trial?.offers.length)return invalid();
    if(data.unit===-1&&!trial.rerolled)trial.rerolled=true;
    else if(trial.offers.includes(data.unit)){trial.picked.push(data.unit);trial.rerolled=false}
    else return deny('challenge');
    draft(state);return commit();
  }
  if(action==='egg'){
    const choices=pool(state);
    if(!choices.length||state.gold<state.eggPrice)return deny('funds');
    add(state,choices[crypto.getRandomValues(new Uint32Array(1))[0]%choices.length]);
    state.gold-=state.eggPrice;
    state.eggPrice=Math.min(50000,Math.ceil(state.eggPrice*1.12+35));
    return commit();
  }
  if(action==='purchase'){
    const id=data.item;
    if(typeof id!=='string'||!Object.hasOwn(gear,id)||!state.stock.includes(id)||!gear[id].price||state.bag.includes(id))return deny('item');
    if(state.gold<gear[id].price)return deny('funds');
    state.gold-=gear[id].price;state.bag.push(id);state.stock[state.stock.indexOf(id)]=null;restock(state);
    if(id==='gimmighoul')grant(state,'gholdengo');
    return commit();
  }
  if(action==='equip'){
    if((challenge&&(challenge.noItems||challenge.lvlCap===50&&data.item==='eviolite'))||!equip(state,data.unit,data.item))return deny('item');
    return commit();
  }
  if(action==='switchForm'){
    const id=data.unit;
    if(!validUnit(state,id)||!stats(id).switchable||gear[state.held[id]||'']?.megaStone)return deny('form');
    state.alt[id]=!state.alt[id];recheck(state,id);
    return commit();
  }
  if(action==='transform'){
    const {unit,source}=data;
    if(!validUnit(state,unit)||!validUnit(state,source)||unit===source||family(state,unit)!=='ditto')return deny('form');
    state.copy=source;
    return commit();
  }
  if(action==='upgrade'){
    const {unit,amount}=data;
    if((challenge&&challenge.lvlCap)||!validUnit(state,unit)||![1,10,100,1000].includes(amount))return invalid();
    let bought=0;
    for(;bought<amount&&state.levels[unit]<cap;bought++){
      const level=state.levels[unit], cost=price(stats(unit).cost,level);
      if(state.gold<cost)break;
      state.gold-=cost;state.levels[unit]++;eggLine(state,unit);
    }
    if(!bought)return deny('funds');
    return commit();
  }
  const event=typeof route==='string'&&Object.hasOwn(specials,route);
  if(!event&&!regular)return invalid();
  const spec=event?specials[route]:regular!;
  if(spec.stars>stars()||(event&&!state.maps.includes(spec.id)&&!(spec.id===30&&state.mirage)))return deny('locked');
  if(trial&&(trial.route!==route||trial.offers.length))return deny('challenge');
  const track=state.routes[route]??routeState(),wave=track.wave;
  if(wave>cap||!Number.isSafeInteger(wave)||wave<1||wave>track.best+1)return deny('progress');
  if(action==='battle'||action==='pace'){
    if(![1,1.5,2,3,5,...(vanilla?[]:[10])].includes(data.speed))return invalid();
  }
  if(action==='battle'){
    if(!Array.isArray(data.units)||data.units.length>slots()||typeof data.repeat!=='boolean'||(trial&&data.repeat))return invalid();
    const ids=new Set(),positions=new Set();
    for(const tuple of data.units){
      if(!Array.isArray(tuple)||tuple.length!==3||!tuple.every(Number.isSafeInteger))return invalid();
      const [id,pos,target]=tuple;
      if(!eligible(id)||pos<0||pos>=8000||target<0||target>3||ids.has(id)||positions.has(pos))return deny('layout');
      ids.add(id);positions.add(pos);
    }
    if(spec.id===30)unlockMap(state,30);
    state.live={route,initial:data.units,orders:[],since:now,anchor:0,speed:data.speed,repeat:data.repeat,
      seed:parseInt((await digest(mode+'|'+route+'|'+wave)).slice(0,8),16),end:0};
  }
  const live:Live=state.live!;
  const tick=live.anchor+Math.floor(Math.max(0,now-live.since)*live.speed*60/1000);
  if(action==='order'&&tick<live.end){
    const {command,unit,value,target}=data;
    if(!eligible(unit)||!Number.isSafeInteger(value)||!Number.isSafeInteger(target)||target<0||target>3)return invalid();
    if(live.orders.length>=300)return deny('limit');
    if(!(command==='place'&&value>=0&&value<8000||command==='recall'&&value===0||
      command==='aim'&&value>=0&&value<=3||command==='level'&&[1,10,100,1000].includes(value)))return invalid();
    const order:Order=[tick,command,unit,value,target];
    live.orders.push(order);
  }
  if(action==='pace'&&tick<live.end){
    live.speed=data.speed;live.anchor=tick;live.since=now;
  }
  const member=(id:number,pos:number,target:number)=>[state.party[id],state.levels[id],pos,target,state.held[id],!!state.alt[id],state.inverted,copyName(state,id),id];
  const units=live.initial.map(([id,pos,t])=>member(id,pos,t));
  const members=state.party.map((_,i)=>member(i,-1,0));
  // Reserve this revision while replaying. No submitted times, stats or outcomes enter the simulator.
  const reservation=crypto.randomUUID();
  const locked=await db.prepare('UPDATE campaigns SET revision=?,unlock=? WHERE '+guard+' AND unlock<=?')
    .bind(reservation,now+30000,...match,now).run();
  if(!locked.meta.changes)return send({error:'stale'},409);
  match[2]=reservation;
  let result;
  try{
    result=engine.simulate({map:spec.id,wave,health:track.hp,stars:stars(),units,bag:state.bag,
      seed:live.seed,trace:true,live:{orders:live.orders,members,gold:state.gold,cap,slots:slots(),badges:state.badges,
        owned:[...state.party.map((_,i)=>family(state,i)),...(state.maps.includes(-1)?['klefki']:[])],challenge}});
    if(!Number.isSafeInteger(result.ticks)||result.ticks<=0||!Number.isSafeInteger(result.gold)||
      result.gold<0||!Number.isSafeInteger(result.health)||result.health<0||result.health>14||
      result.win!==(result.health>0)||!Number.isSafeInteger(result.spent)||result.spent<0||result.spent>state.gold+result.gold)throw Error('outcome');
  }catch(e){
    await db.prepare('UPDATE campaigns SET revision=?,unlock=0 WHERE '+guard).bind(row.revision,...match).run();
    if(e instanceof Error&&['placement','gear'].includes(e.message))return deny('layout');
    if(e instanceof Error&&['level','funds'].includes(e.message))return deny('funds');
    return send({error:'simulation'},422);
  }
  const ms=Math.ceil(result.ticks*1000/60);
  const at=Date.now();
  if(action==='battle')live.since=at;
  live.end=result.ticks;
  // Rebuild a display-only projection for the current tick. Persist the immutable
  // starting balances and orders until the server clock reaches the final tick.
  if(tick<result.ticks){
    const write=await save(0).run();
    if(!write.meta.changes)return send({error:'stale'},409);
    for(const [id,lvl] of Object.entries(result.levels)){state.levels[+id]=lvl;recheck(state,+id)}
    const position=Math.min(result.ticks,live.anchor+Math.floor(Math.max(0,Date.now()-live.since)*live.speed*60/1000));
    return send({...profile(revision,0),stream:{route,wave,ms,ticks:result.ticks,position,speed:live.speed,
      frames:result.frames,ids:result.ids,layout:result.layout,repeat:live.repeat}});
  }
  if(event)result.win=result.win&&result.kills>0;
  for(const [id,lvl] of Object.entries(result.levels)){state.levels[+id]=lvl;eggLine(state,+id)}
  state.badges=result.badges;
  for(const k of result.rewards)if(k==='klefki')unlockMap(state,-1);else grant(state,k);
  const bonus=Math.floor(Math.floor((5*(spec.id+1)*wave+wave**1.4)/2)*Math.max(1,stars()/150));
  const prize=result.gold+(result.win?bonus*(wave>track.best&&stars()>50&&!event?2:1):0);
  state.gold=Math.min(Number.MAX_SAFE_INTEGER,state.gold-result.spent+prize);
  track.layout=result.layout;
  if(result.win){
    track.hp=result.health;track.best=Math.max(track.best,wave);
    if(event)grant(state,encounters[spec.id]);
    if(trial&&wave===100){
      track.ribbons=trial.rules.map((v,i)=>Math.max(v,track.ribbons?.[i]||0));
      const count=track.ribbons.reduce((sum,v)=>sum+v,0);
      const claimed=track.claims??=[];
      for(const [i,k] of engine.challenges[spec.id].entries())if(count>=[2,3,5,1][i]&&!claimed.includes(k)){
        claimed.push(k);grant(state,k);
        state.gold=Math.min(Number.MAX_SAFE_INTEGER,state.gold+(gear[k]?.amount||0));
      }
      delete state.trial;
    }
    const reset=event||wave===100&&(trial||vanilla&&!live.repeat);
    track.wave=reset?1:live.repeat?wave:Math.min(cap,wave+1);
    if(reset)track.hp=14;
  }else{
    track.hp=14;track.wave=1;
    if(trial?.rules[5])delete state.trial;
  }
  delete state.live;
  state.routes[route]=track;
  const scored=!trial;
  trial=state.trial;challenge=rules(trial);
  const writes=[save(0)];
  if(result.win&&!event&&scored){
    writes.unshift(db.prepare(`INSERT INTO scores(mode,owner,route,alias,platform,wave,ms,recorded,checked)
      SELECT ?,owner,?,?,?,?,?,?,3 FROM campaigns WHERE ${guard}
      ON CONFLICT(mode,owner,route) DO UPDATE SET wave=excluded.wave,ms=excluded.ms,recorded=excluded.recorded,
        alias=excluded.alias,platform=excluded.platform,checked=3
      WHERE scores.checked<>3 OR excluded.wave>scores.wave OR (excluded.wave=scores.wave AND excluded.ms<scores.ms)`)
      .bind(mode,route,alias,platform,wave,ms,at,...match));
  }
  const batch=await db.batch(writes);
  if(!batch.at(-1)?.meta.changes)return send({error:'stale'},409);
  return send({...profile(revision,0),trial:state.trial,battle:{route,wave,ms,prize,win:result.win,layout:result.layout}});
}
