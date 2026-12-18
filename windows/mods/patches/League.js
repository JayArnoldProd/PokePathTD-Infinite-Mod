import {vault} from './ranked.js';
// Public standings and private ranked commands. Local save data stays on the device.
const endpoint='https://path-td-league.jayarnold.chatgpt.site/api/league';
const validRoute = r => typeof r==='string' && /^(?:[1-9]|1[0-2])-[1-4]$/.test(r);
const validName = n => typeof n==='string' && /^[A-Za-z]{2,20}-[A-F0-9]{7}$/.test(n);
const routes = Array.from({length:48},(_,i)=>Math.floor(i/4+1)+'-'+(i%4+1));
const token = ()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');

async function request(query,body) {
    const timeout = new AbortController();
    const timer=setTimeout(()=>timeout.abort(),22000);
    try {
        const r=await fetch(endpoint+query,{method:body?'POST':'GET',redirect:'error',credentials:'omit',
            referrerPolicy:'no-referrer',cache:'no-store',signal:timeout.signal,
            body:body?JSON.stringify(body):undefined});
        const reply=await r.json();
        if(!r.ok) throw Object.assign(Error(reply.error),{status:r.status,next:reply.next});
        return reply;
    } finally {clearTimeout(timer)}
}

export function createLeague(edition,main) {
    if(!/^(infinite|vanilla)-(rp|win)-182$/.test(edition)) throw Error('Unsupported build');
    const mode=edition.split('-')[0],label=mode==='vanilla'?'Vanilla':'INFINITE';
    const storage='path.verified.'+edition, previous='path.ranked.v2.account';
    let key=localStorage.getItem(storage),profile,build,chosen=0,route='1-1',filter='all',screen='board';
    let render=()=>{}, open=false, message='',busy=false,rows=[],loading=false,sequence=0,confirm='';
    let speed=1,season='live',trialOptions=[0,0,0,0,0,0,0],itemData,itemRules,panel="",detail,query="",teamQuery="",offset=0,teamOffset=0;
    let mapData,enemyData,monData,layout=[],target=0,repeat=false,auto=false,playback,until=0,frame=0,last='',zoom=1,amount=1;
    const num=n=>n.toLocaleString('en-US'),delay=()=>Math.max(0,until-performance.now());
    const icons=new Map();
    const tileCache=new Map();
    const square=r=>tileCache.get(r);
    const shortName=s=>s[0].toUpperCase()+s.slice(1);
    const inactive=()=>busy||delay()>0;
    const localPath=p=>new URL('./src/js/game/data/'+p+'Data.js',document.baseURI).href;
    async function loadMaps(){
      if(mapData)return;
      const [a,b,c,d,e]=await Promise.all([...['route','enemy','pokemon','item'].map(k=>import(localPath(k))),
        import(new URL('./src/js/game/controller/ItemController.js',document.baseURI).href)]);
      itemRules=new e.ItemController({});
      enemyData=Object.fromEntries(Object.values(b.enemyData).map(e=>[e.id,e]));
      monData=c.pokemonData;itemData=d.itemData;
      mapData={};
      for(const m of Object.values(a.routeData)){
        const id=m.isSecret?"event-"+m.id:m.name?.[0]?.match(/^Route (\d+-\d+)$/)?.[1];
        if(!id)continue;
        mapData[id]=m;
        const cols=m.xl?60:m.xlh?90:30,tiles=[];
        m.placementTile.forEach((land,i)=>{if(land)tiles.push({land,x:i%cols*24+12,y:Math.floor(i/cols)*24+12})});
        tileCache.set(id,tiles);
      }
    }
    function feedback(e){
      return ({build:'Install the current verified edition to compete.',session:'Start a new server campaign from Online.',
        running:'Reopen the live battle to continue.',secret:'The server could not confirm that discovery.',gift:'Invalid or previously redeemed gift.',challenge:'Check the challenge requirements.',limit:'Order limit reached for this wave.',locked:'Earn more stars to open this route.',layout:'Choose valid, separate tiles for your team.',
        funds:'Earn more gold first.',item:'This item is unavailable or incompatible with that teammate.',form:'Check the selected form and remove any Mega Stone first.',stale:'Your campaign changed. Refreshed from the server.',
        simulation:'Battle could not be verified. No score was posted.',slow:'Please wait a minute before retrying.'})[e.message]||
        'Connection interrupted. Reopen Online to recover the latest server progress.';
    }
    async function read(){
      const id=++sequence;
      loading=true;rows=[];render();
      try{
        const data=await request('?mode='+mode+'&route='+filter+'&season='+season);
        if(id!==sequence||data.mode!==mode||data.route!==filter)return;
        rows=data.rows.filter(r=>validName(r.alias)&&validRoute(r.route)&&['Windows','Retroid'].includes(r.platform)&&
          Number.isSafeInteger(r.ms)&&Number.isSafeInteger(r.wave)).slice(0,100);
      }catch{if(id===sequence)message='Standings are offline. Local play still works.'}
      finally{if(id===sequence){loading=false;render()}}
    }
    async function post(action,extra={}){
      build??=await vault.fingerprint();
      return request('',{key,edition,build,action,...extra});
    }
    function restore(p){
      if(!validName(p.alias)||p.mode!==mode||!Array.isArray(p.roster))throw Error('session');
      profile=p;until=performance.now()+p.delay;
    }
    function selectRoute(id){
      route=id;chosen=0;teamQuery=query=panel='';teamOffset=offset=0;auto=false;layout=profile.routes[id]?.layout.map(t=>t.slice())||[];
      target=layout.find(t=>t[0]===chosen)?.[2]||0;
      last='';zoom=1;tidy();
    }
    const order=(command,value,aim=0)=>act('order',{command,unit:chosen,value,target:aim});
    function stream(p){
      const b=p.stream;
      route=b.route;speed=b.speed;repeat=b.repeat;
      layout=b.layout;
      target=layout.find(t=>t[0]===chosen)?.[2]??target;
      playback={...b,started:performance.now(),duration:b.ticks*1000/(60*speed)};
      last='';
    }
    async function act(action,extra={}){
      if(busy)return;
      busy=true;message='';confirm='';render();
      try{
        if(action==='erase'){
          if(!(await post('erase')).erased)throw Error('erase');
          localStorage.removeItem(storage);key=null;profile=null;last='';read();return;
        }
        if(action==='join'||action==='profile'){
          await loadMaps();
          if(!key){
            let old;
            try{old=JSON.parse(localStorage.getItem(previous))}catch{}
            key=old?.edition===edition&&/^[a-f0-9]{64}$/.test(old.key)?old.key:token();
            localStorage.setItem(storage,key);
          }
          restore(await post('join'));
          if(!open)return;
          selectRoute(profile.live||profile.trial?.route||route);
          screen=profile.roster.length?'plan':'starter';
          playback=null;
          if(profile.live){
            const p=await post('sync',{revision:profile.revision});
            restore(p);
            if(p.stream)stream(p);
            else if(p.battle){selectRoute(p.battle.route);last=p.battle.win?'Wave '+p.battle.wave+' cleared.':'Defeat. Route reset.'}
          }
        }else{
          const before=profile;
          const opts=action==='battle'?{route,units:layout,repeat,speed}:extra;
          const p=await post(action,{...opts,revision:profile.revision});
          restore(p);
          if(!open||screen==='board')return;
          if(p.stream){stream(p);return}
          if(p.battle){
            playback=null;
            const b=p.battle;
            layout=b.layout;
            const earned=[...p.roster.slice(before.roster.length).map(v=>titleOf(v.name)),...p.bag.filter(id=>!before.bag.includes(id)).map(itemTitle)];
            last=(b.win?'Wave '+b.wave+' cleared in '+(b.ms/1000).toFixed(3)+'s.':'Defeat. Route reset.')+' +'+num(b.prize)+' gold.';
            if(earned.length)last+=' New · '+earned.join(', ');
            if(!b.win||profile.specials[route]||b.wave===100&&!repeat&&(!p.trial||mode==='vanilla'))auto=false;
            tidy();
            if(auto)setTimeout(()=>{if(auto&&open&&screen==='plan'&&!inactive()&&!playback)act('battle')},250);
            return;
          }
          if(action==='starter'){screen='plan';selectRoute('1-1')}
          if(action==='challenge'||action==='quit'){repeat=false;selectRoute(route);panel=profile.trial?.offers.length?'guide':''}
          if(action==='pick'&&!profile.trial.offers.length){chosen=profile.trial.picked[0];panel=''}
          if(action==='egg'&&profile.roster.length>before.roster.length){
            chosen=before.roster.length;target=0;teamQuery='';teamOffset=1e6;
            message=titleOf(profile.roster[chosen].name)+' joined the team!';
          }
          if(action==='purchase'){panel='bag';offset=0;detail=extra.item;query='';message=itemTitle(detail)+' added to the bag.'}
          if(action==='equip')message=extra.item?itemTitle(extra.item)+' equipped.':'Item removed.';
          if(['gift','discover'].includes(action))message='Discovery confirmed by the server.';
          if(action==='selectWave'){message='Wave selected.';panel=''}
          tidy();
        }
      }catch(e){
        auto=false;message=feedback(e);
        if(profile&&action!=='erase'&&e.message==='stale'){
          playback=null;screen='board';
        }else if(playback&&action==='sync')playback.offline=true;
      }finally{busy=false;render()}
    }
    const options=(value,locked=false)=>(locked?[...routes,...Object.keys(profile.specials)]:routes).map(id=>{
      const cost=profile?.specials?.[id]?.stars||mapData?.[id]?.unlock||0, lock=locked&&(cost>profile.stars||profile.specials?.[id]?.locked);
      return `<option ${value===id?'selected':''} ${lock?'disabled':''} value="${id}">${id.startsWith('event-')?clean(mapData[id].name[0]):id}${lock?(cost?' · '+cost+' ★':' · Hidden'):''}</option>`;
    }).join('');
    function board(){
      const table=rows.map((r,i)=>`<tr><td>${i+1}</td><td>${r.alias}</td><td>${r.platform}</td><td>${r.route}</td><td>${num(r.wave)}</td><td>${(r.ms/1000).toFixed(3)} s</td></tr>`).join('');
      return `<div class="tools"><strong>${label} · Verified</strong><select id="season" aria-label="Season"><option value="live">Live season</option><option value="previous" ${season==='previous'?'selected':''}>Previous season</option></select>
      <select id="track" aria-label="Standings route"><option value="all">All routes</option>${options(filter)}</select><button id="sync">Refresh</button></div>
      <div class="tools" style="margin-top:12px"><p style="margin:0">${confirm==='erase'?'Erase your ranked campaigns and scores for both seasons?':confirm==='join'?'Start a ranked campaign? Results are public. Your local save stays here.':profile?.alias||'Live server campaign. Choose one starter. Local play is unchanged.'}</p>
      ${confirm?'<button id="cancel">Cancel</button>':''}
      ${key&&!confirm?'<button id="erase">Erase</button>':''}
      <button id="join" style="background:#187361;white-space:nowrap" ${busy?'disabled':''}>${busy?'Connecting…':confirm==='erase'?'Confirm erase':confirm==='join'?'Start ranked':key?'Play ranked':'Join'}</button></div>
      <div class="list" style="min-height:210px;max-height:285px"><table><thead><tr><th>Rank</th><th>Player</th><th>Device</th><th>Route</th><th>Wave</th><th>Battle time</th></tr></thead><tbody>${table}</tbody></table>
      ${table?'':'<p class="empty">'+(loading?'Loading…':'First place is open. Clear a ranked wave to compete.')+'</p>'}</div>
      <p>${message||'The server simulates every battle. Highest wave wins. Simulated time breaks ties.'}</p>`;
    }
    const targets=['First','Last','High HP','Low HP'];
    const clean=s=>String(s||'').replace(/\[\/?[A-Z_]+\]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const titleOf=n=>clean(shortName(monData[n]?.name?.[0]||n));
    const itemTitle=id=>clean(itemData[id]?.name?.[0]||shortName(id));
    function tidy(){
      layout=layout.filter(([id,index])=>profile.roster[id]?.tiles.includes(square(route)[index]?.land));
    }
    function fits(item,u){
      const d=monData[u.base||u.name];
      return item.isEquipable&&(!item.megaStone||!!d.mega?.[item.megaPos])&&itemRules.canEquip(item,{...d,specie:d,lvl:u.level});
    }
    function collection(){
      const owned=new Set(profile.bag),unit=profile.roster[chosen],dex=panel==='dex';
      const list=dex?profile.unlocks.map(u=>({id:u.name,tag:u.hint})):
        profile.catalog.filter(x=>panel==='bag'?owned.has(x.id):!owned.has(x.id)).sort((a,b)=>Number(!!b.price)-Number(!!a.price)).map(x=>{
          const holder=profile.roster.find(u=>u.held===x.id);
          return {...x,tag:holder?titleOf(holder.name):owned.has(x.id)?(itemData[x.id].isEquipable?'Available':'Collectible'):x.price?num(x.price)+' G':x.hint};
        });
      const pick=list.find(x=>x.id===detail)||list[0];
      detail=pick?.id;
      const data=pick&&(dex?monData:itemData)[detail];
      const cards=list.map(x=>{
        const title=dex?titleOf(x.id):itemTitle(x.id),image=dex?monData[x.id].sprite.base:itemData[x.id].sprite;
        return `<button class="entry ${x.id===detail?'picked':''}" data-key="${x.id}" data-search="${title.toLowerCase()} ${x.id.toLowerCase()} ${x.tag.toLowerCase()}" ${busy?'disabled':''}><img src="${image}" loading="lazy" width="35" height="35" alt=""><span>${title}<small>${x.tag}</small></span></button>`;
      }).join('');
      let action='',desc='';
      if(pick){
        if(dex){
          desc=(pick.tag==='Egg'?'Hatch an egg for a random new teammate.':'Source · '+pick.tag)+' · '+clean(data.ability?.name?.[0]||data.ability?.id);
        }else{
          desc=clean(data.description?.[0]||'');
          const matches=profile.roster.filter(u=>fits(data,u));
          if(data.isEquipable)desc+=' · Fits '+(matches.length?matches.slice(0,3).map(v=>titleOf(v.name)).join(', ')+(matches.length>3?' +'+(matches.length-3):''):'none of your current team');
          if(panel==='shop'){
            if(pick.price)action=`<button id="purchase" ${busy||profile.gold<pick.price?'disabled':''}>Buy · ${num(pick.price)} G</button>`;
            else desc=pick.tag+'. '+desc;
          }else if(data.isEquipable){
            const old=profile.roster.find(u=>u.held===detail);
            const valid=unit.held===detail||fits(data,unit);
            action=`<button id="equip" ${busy||!valid?'disabled':''}>${!valid?'Incompatible':unit.held===detail?'Remove':(old?'Move to ':'Give to ')+titleOf(unit.name)}</button>`;
            if(data.megaStone)desc='One Mega Stone per team. '+desc;
          }else desc='Collection item. '+desc;
        }
      }
      return `<div class="locker"><div class="tools">${[['bag','Bag · '+owned.size],['shop','Shop'],['dex','Missing · '+profile.unlocks.length],['','Map']].map(([key,title])=>`<button class="${panel===key?'picked':''}" data-panel="${key}">${title}</button>`).join('')}</div>
        <input id="lookup" type="search" aria-label="Search collection" placeholder="Search by name or reward" value="${clean(query)}">
        <div class="shelf">${cards||'<p>'+(panel==='bag'?'Buy items or earn stars to fill your bag.':'Collection complete!')+'</p>'}</div>
        <div class="description"><div class="tools"><b>${pick?(dex?titleOf(detail):itemTitle(detail)):'Collection'}</b>${action}</div><div>${desc}</div></div></div>`;
    }
    function showPanel(key){
      panel=key;query='';detail=null;offset=0;message=last='';auto=false;render();
    }
    function find(input,list,key){
      const apply=()=>{for(const el of list)el.hidden=!el.dataset.search.includes(input.value.toLowerCase().trim())};
      input.oninput=()=>{if(key==='query')query=input.value;else teamQuery=input.value;apply()};
      input.onkeydown=e=>e.stopPropagation();
      apply();
    }
    function starter(){
      return `<div style="text-align:center"><h2>Choose your starter</h2>
      <p>Your live campaign starts with 50 gold. Hatch eggs and clear routes to grow your team.</p>
      <div style="display:flex;gap:14px;justify-content:center">${['charmander','treecko','froaki'].map((n,i)=>`<button data-start="${i}" style="width:225px;min-height:174px" ${busy?'disabled':''}><img width="88" height="88" style="image-rendering:pixelated" src="${monData[n].sprite.base}" alt=""><br>${titleOf(n)}<br><small>${clean(monData[n].ability?.name?.[0])}</small></button>`).join('')}</div>
      <p>${message||'The previous season stays separate. This choice starts your new team.'}</p><button id="back">Standings</button></div>`;
    }
    const trialLabels=['Level limit','Team slots','Tough enemies','Draft','No items','Permadeath','Mirror'];
    const choices=[['Off','75','50'],['Off','8','6'],['Off','+25%','+50%'],...Array(4).fill(['Off','On'])];
    function guide(){
      const trial=profile.trial,record=profile.routes[route],ribbons=record?.ribbons||[],map=mapData[route];
      const count=ribbons.reduce((n,x)=>n+x,0);
      const ready=!map.isSecret&&profile.stars>=540&&record?.best>=100&&profile.roster.length>30;
      const draft=trial?.offers.length;
      const rewards=(map.challengeReward||[]).map((k,i)=>`${[2,3,5,1][i]} ◆ ${itemData[k]?itemTitle(k):titleOf(k)}`).join(' · ');
      return `<div class="locker guide"><div class="tools"><strong>Route ${clean(route)} · ${count}/10 ribbons</strong><button id="return">Map</button></div>
      ${draft?`<div class="tools">${trial.offers.map(i=>`<button data-pick="${i}">${titleOf(profile.roster[i].name)}</button>`).join('')}<button data-pick="-1" ${trial.rerolled?'disabled':''}>Reroll</button></div>`:''}
      ${!map.isSecret?`<div>${rewards}</div>
      ${trial||ready?`<div class="mods">${trialLabels.map((t,i)=>`<label>${t} <select data-rule="${i}" ${trial?'disabled':''}>${choices[i].map((v,j)=>`<option ${(trial?.rules||trialOptions)[i]===j?'selected':''}>${v}</option>`).join('')}</select></label>`).join('')}</div><button id="challenge">${trial?'Surrender challenge':'Start at wave 1 · Unequip team'}</button>`:'<div>Challenges require 540 stars, 31 Pokémon and a wave 100 clear on this route.</div>'}`:''}
      ${trial?'':`<div class="tools"><input id="jump" type="number" min="1" max="${1+(record?.best||0)}" value="${record?.wave||1}"><button id="choose">Select wave</button><button id="explore">Check islands</button></div>
      <div class="tools"><select id="find" aria-label="Discovery">${(profile.discoveries[route]||[]).map(k=>`<option value="${k}">${k.startsWith('map')?'Hidden passage':shortName(k)}</option>`).join('')}<option value="tyrunt">Guide picture</option><option value="luvdisc">Achievement</option><option value="chatot">Sound puzzle</option><option value="unown">Unown quiz</option></select>
      <input id="answer" placeholder="Answer, if needed"><button id="discover">Discover</button></div>
      <small id="clue"></small>
      <div class="tools"><input id="code" placeholder="Game gift code"><button id="gift">Redeem</button></div>`}
      </div>`;
    }
    function planner(){
      const row=profile.routes[route]||{wave:1,best:0,hp:14}, unit=profile.roster[chosen];
      const busyAttr=inactive()?'disabled':'';
      const contents=panel==='guide'?guide():panel?collection():'';
      const frozen=playback||busy?'disabled':'';
      const inspecting=panel&&panel!=='guide'&&panel!=='dex'&&itemData[detail]?.isEquipable;
      const team=profile.roster.map((u,i)=>`<button class="member ${chosen===i?'picked':''}" data-i="${i}" data-search="${titleOf(u.name).toLowerCase()} ${u.family.toLowerCase()} ${u.ability.toLowerCase()}" ${busyAttr||(!u.eligible?'disabled':'')}><img src="${monData[u.name].sprite.base}" width="33" height="33" alt=""><span>${titleOf(u.name)}<small>Lv. ${num(u.level)} ${layout.some(x=>x[0]===i)?'· IN':''}${u.held?' ◆':''}${inspecting&&fits(itemData[detail],u)?' ✓':''}</small></span></button>`).join('');
      return `<style>
        section:has(.arena){width:1216px;height:650px;padding:12px 17px;overflow:hidden}section:has(.arena) header{margin-bottom:9px;height:44px}
        .arena{display:grid;grid-template-columns:646px 1fr;gap:17px;color:#f5f8ff;text-align:left}
        .map{width:646px;height:560px;background:#091325;border-radius:10px;image-rendering:pixelated;touch-action:none;cursor:crosshair}
        .side{display:flex;flex-direction:column;gap:9px;min-width:0;height:560px}
        .side .tools{gap:7px}.side button,.side select{padding:8px 11px;font-size:16px}
        .team{display:grid;grid-template-columns:1fr 1fr 1fr;gap:7px;overflow:auto;align-content:start;padding-bottom:6px;min-height:140px;flex:1}
        button.member{display:flex;gap:5px;align-items:center;text-align:left;min-width:0;padding:5px;line-height:1.15;font-size:15px}
        .member span{overflow:hidden;text-overflow:ellipsis}.member img{object-fit:contain;image-rendering:pixelated}.member small{display:block;font-size:13px;color:#cad7e6;margin-top:4px}
        .member.picked,.side .on{border-color:#91ffe2;background:#196453}
        .strip{display:flex;justify-content:space-between;align-items:center;color:#ffcf6c;background:#0f192a;padding:9px 12px;border-radius:8px}
        .arena .msg{color:#9feadf;min-height:46px;margin:0;font-size:16px}
        #fight{background:#197360;padding:12px 18px;flex:1;font-size:19px}
        #fight:disabled{background:#263851}.side strong{font-size:17px}.side button:disabled{cursor:default}
        .arena input{min-width:0;padding:8px 12px;border:1px solid #607ca2;background:#101d31;color:#fff;font:16px system-ui;border-radius:7px}
        .arena input::placeholder{color:#a7bbd7}.arena [hidden]{display:none!important}
        .guide{font:16px/1.4 system-ui;overflow:auto}.guide input{flex:1;width:100px}.guide small{color:#c4d3e8;font-size:15px}.guide .tools{gap:7px}
        .guide select{font-size:15px;padding:7px}.mods{display:grid;grid-template-columns:repeat(2,1fr);gap:6px 14px}.mods label{display:flex;align-items:center;justify-content:space-between}
        .arena .side #speed{padding:8px 6px;max-width:84px}.arena .side #fight{padding:10px;font-size:16px}
        .locker{height:560px;display:flex;flex-direction:column;background:#0d182b;border-radius:12px;padding:14px;gap:10px}
        .locker button{font-size:16px;padding:8px 14px}.locker .picked{border-color:#91ffe2;background:#196453}
        .shelf{flex:1;overflow:auto;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;align-content:start}
        .locker .entry{display:flex;gap:6px;align-items:center;text-align:left;font-size:15px;padding:6px;min-height:60px}
        .entry img{image-rendering:pixelated;object-fit:contain}.entry small{display:block;font-size:13px;color:#ffd67f;margin-top:3px}
        .description{height:128px;overflow:auto;background:#172840;border-radius:9px;color:#e4edff;font:16px/1.32 system-ui;padding:10px 14px}
        .description .tools{margin-bottom:6px;font-size:18px}.description button,#hatch{background:#196453}
        #teamSearch{flex:1;width:80px}.side #course{max-width:170px}.side .tools strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .side .team{min-height:85px}.side .tools button{white-space:nowrap}.side #copy{max-width:135px}
        .side .msg{max-height:46px;overflow:auto}.side .held{color:#ffcc76}
      </style><div class="arena">${panel?contents:'<canvas class="map" width="1292" height="1120" aria-label="Tap a highlighted tile to place or move a tower"></canvas>'}
      <div class="side"><div class="tools"><select aria-label="Battle route" id="course" ${profile.trial?'disabled':frozen}>${options(route,true)}</select><strong id="vitals">Wave ${num(playback?.wave||row.wave)} · ♥ ${row.hp}</strong><button id="back">Standings</button></div>
      <div class="strip"><b>★ ${num(profile.stars)}</b><b id="gold">${num(profile.gold)} gold</b><b>${layout.length}/${profile.slots} towers</b><b>Best ${num(row.best)}</b></div>
      <div class="tools"><input type="search" id="teamSearch" aria-label="Search teammates" value="${clean(teamQuery)}" placeholder="Find · ${profile.roster.length}/286"><button id="guide" ${frozen}>Routes</button><button id="pack" ${frozen}>${panel?'Map':'Bag & shop'}</button>
      <button id="hatch" ${frozen||profile.trial&&"disabled"||(!profile.eggPrice||profile.gold<profile.eggPrice?'disabled':'')}>${profile.eggPrice?'Egg · '+num(profile.eggPrice)+' G':'All hatched'}</button></div>
      <div class="team">${team}</div>
      <div class="tools"><strong class="held">${unit.held?itemTitle(unit.held):'No item'} · ${clean(monData[unit.name].ability?.name?.[0]||unit.ability)}</strong>
      ${unit.switchable?`<button id="form" ${frozen|| (itemData[unit.held]?.megaStone?'disabled':'')}>Change form</button>`:''}
      ${unit.name==='ditto'?`<select id="copy" aria-label="Copy teammate" ${frozen}>${profile.roster.map((u,i)=>i===chosen?'':`<option value="${i}" ${i===profile.copy?'selected':''}>${titleOf(u.name)}</option>`).join('')}</select>`:''}</div>
      <div class="tools"><strong>${titleOf(unit.name)}</strong><select id="focus" aria-label="Target" ${busyAttr}>${targets.map((t,i)=>`<option ${i===target?'selected':''}>${t}</option>`).join('')}</select>
      <button id="remove" ${busyAttr}>Recall</button></div>
      <div class="tools"><button id="buy" ${busyAttr||(!unit.cost||!playback&&profile.gold<unit.cost?'disabled':'')}>${unit.cost?'Level up · '+num(unit.cost)+' gold':'Max level'}</button><select id="quantity" aria-label="Buy up to" ${busyAttr}>${[1,10,100,1000].map(n=>`<option ${n===amount?'selected':''} value="${n}">Up to ${n}</option>`).join('')}</select></div>
      <p class="msg">${message||last||(playback?'Live battle · Tap to place or move. Recall, retarget or level up at any time.':busy?'Checking with the server…':panel?'Choose a teammate, then select an item. Check Routes for challenges, secrets and gifts.':profile.specials[route]?'Secret encounter. Defeat the boss to recruit it. No public score.':'Tap a highlighted tile to deploy. Earn stars and hatch eggs to grow your team.')}</p>
      <div class="tools"><button id="loop" ${panel||playback||profile.trial?'disabled':''} class="${repeat?'on':''}">Repeat</button><button id="auto" ${panel?'disabled':''} class="${auto?'on':''}">Auto</button>
      <select id="speed" aria-label="Battle speed" ${busyAttr}>${[1,1.5,2,3,5,...(mode==='infinite'?[10]:[])].map(n=>`<option value="${n}" ${n===speed?'selected':''}>${n}×</option>`).join('')}</select>
      <button id="fight" ${busyAttr||((panel||profile.trial?.offers.length)?'disabled':'')}>${playback?(busy?'Updating…':playback.offline?'Reconnect':'Sync wave'):busy?'Simulating…':delay()>0?'Waiting…':'Start wave'}</button></div></div></div>`;
    }
    function picture(url){
      if(!url)return null;
      if(!icons.has(url)){const img=new Image();img.src=url;icons.set(url,img)}
      const img=icons.get(url);return img.complete&&img.naturalWidth?img:null;
    }
    function renderMap(canvas){
      cancelAnimationFrame(frame);
      const ctx=canvas.getContext('2d'),m=mapData[route],w=m.xlh?2160:m.xl?1440:720,h=m.xlv?1872:624;
      const scale=Math.min(canvas.width/w,canvas.height/h),ox=(canvas.width-scale*w)/2,oy=(canvas.height-scale*h)/2;
      const tiles=square(route), unit=profile.roster[chosen];
      const circle=(x,y,r,c)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()};
      canvas.onclick=e=>{
        if(inactive())return;
        const box=canvas.getBoundingClientRect();
        const x=((e.clientX-box.left)*canvas.width/box.width-ox)/scale, y=((e.clientY-box.top)*canvas.height/box.height-oy)/scale;
        const idx=tiles.findIndex(t=>Math.abs(x-t.x)<=12&&Math.abs(y-t.y)<=12);
        const there=layout.find(t=>t[1]===idx);
        if(there){chosen=there[0];target=there[2];message='';last=''}
        else if(idx<0||!unit.tiles.includes(tiles[idx].land))message='Choose a highlighted tile for this teammate.';
        else if(layout.length>=profile.slots&&!layout.some(t=>t[0]===chosen))message='Recall a tower before placing another.';
        else if(playback){order('place',idx,target);return}
        else{layout=layout.filter(t=>t[0]!==chosen);layout.push([chosen,idx,target]);message='';last=''}
        render();
      };
      const vitals=canvas.parentElement.querySelector('#vitals');
      let lastPaint=0,waiting=delay()>0;
      function draw(now){
        if(!canvas.isConnected||!open)return;
        frame=requestAnimationFrame(draw);
        if(now-lastPaint<(playback?30:110))return;
        lastPaint=now;
        if(!playback&&waiting&&delay()<=0){waiting=false;render();return}
        ctx.resetTransform();ctx.fillStyle='#091325';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.translate(ox,oy);ctx.scale(scale,scale);ctx.imageSmoothingEnabled=false;
        const bg=picture(m.background);if(bg)ctx.drawImage(bg,0,0,w,h);
        for(const t of tiles){
          if(!unit.tiles.includes(t.land))continue;
          ctx.fillStyle='#5fffd94a';ctx.fillRect(t.x-12,t.y-12,24,24);ctx.strokeStyle='#abffe2';ctx.lineWidth=1.5;
          ctx.strokeRect(t.x-11,t.y-11,22,22);
        }
        for(const [id,index] of layout){
          const t=tiles[index],u=profile.roster[id],img=picture(monData[u.name].sprite.base);
          if(chosen===id)circle(t.x,t.y,u.range,'#fbda473d');
          circle(t.x,t.y,12,chosen===id?'#f8db68':'#204a62');
          if(img)ctx.drawImage(img,t.x-18,t.y-23,36,36);
        }
        if(!playback)return;
        const b=playback,pct=Math.max(0,Math.min(1,b.position/b.ticks+(now-b.started)/b.duration)),tick=pct*b.ticks;
        let i=b.cursor||0;while(i+1<b.frames.length&&b.frames[i+1][0]<=tick)i++;
        b.cursor=i;
        const [ts,hp,enemies,shots]=b.frames[i],next=b.frames[i+1],frac=next?(tick-ts)/(next[0]-ts):0;
        const wallet=profile.gold+b.frames[i][4];
        canvas.parentElement.querySelector('#gold').textContent=num(wallet)+' gold';
        canvas.parentElement.querySelector('#buy').disabled=busy||!unit.cost||unit.cost>wallet;
        vitals.textContent='Wave '+b.wave+' · ♥ '+hp+' · '+Math.round(pct*100)+'%';
        for(let j=0;j<enemies.length;j+=4){
          let x=enemies[j+1],y=enemies[j+2];
          if(next&&next[2].length===enemies.length&&next[2][j]===enemies[j]){
            x+=(next[2][j+1]-x)*frac;y+=(next[2][j+2]-y)*frac;
          }
          const img=picture(enemyData[b.ids[enemies[j]]]?.sprite.base);
          if(img)ctx.drawImage(img,x-16,y-18,32,32);else circle(x,y,8,'#f88368');
          ctx.fillStyle='#55212b';ctx.fillRect(x-11,y-20,22,3);
          ctx.fillStyle='#92ea74';ctx.fillRect(x-11,y-20,enemies[j+3]*.22,3);
        }
        for(let j=0;j<shots.length;j+=2)circle(shots[j],shots[j+1],3.8,'#ffed79');
        if(pct>=1&&!busy&&!playback.offline)act('sync');
      }
      frame=requestAnimationFrame(draw);
    }
    return {
      open(fn){open=true;screen='board';render=fn;confirm='';message='';read()},
      close(){open=false;auto=false;playback=null;cancelAnimationFrame(frame);sequence++;render=()=>{}},
      html(){return screen==='plan'?planner():screen==='starter'?starter():board()},
      bind(root){
        const get=id=>root.querySelector('#'+id);
        if(screen==='starter'){
          get('back').onclick=()=>{screen='board';read()};
          root.querySelectorAll('[data-start]').forEach(el=>el.onclick=()=>act('starter',{unit:Number(el.dataset.start)}));
          return;
        }
        if(screen==='board'){
          get('season').onchange=e=>{season=e.target.value;read()};
          get('track').onchange=e=>{filter=e.target.value;read()};
          get('sync').onclick=()=>{message='';read()};
          get('join').onclick=()=>{if(confirm)act(confirm);else if(key)act('profile');else{confirm='join';render()}};
          if(get('cancel'))get('cancel').onclick=()=>{confirm='';render()};
          if(get('erase'))get('erase').onclick=()=>{confirm='erase';render()};
          return;
        }
        get('heading').textContent=label+' · '+profile.alias;
        get('back').onclick=()=>{auto=false;playback=null;screen='board';message='';read()};
        get('course').onchange=e=>{selectRoute(e.target.value);message='';render()};
        root.querySelectorAll('.member').forEach(el=>el.onclick=()=>{chosen=Number(el.dataset.i);target=layout.find(t=>t[0]===chosen)?.[2]||0;message=last='';render()});
        get('focus').onchange=e=>{target=e.target.selectedIndex;const t=layout.find(x=>x[0]===chosen);if(t){if(playback)order('aim',target);else t[2]=target}};
        get('quantity').onchange=e=>{amount=Number(e.target.value)};
        get('remove').onclick=()=>{if(playback){order('recall',0);return}layout=layout.filter(t=>t[0]!==chosen);message=last='';render()};
        get('buy').onclick=()=>playback?order('level',amount):act('upgrade',{unit:chosen,amount});
        get('hatch').onclick=()=>act('egg');
        get('speed').onchange=e=>{const value=Number(e.target.value);if(playback)act('pace',{speed:value});else speed=value};
        get('guide').onclick=()=>showPanel(panel==='guide'?'':'guide');
        get('pack').onclick=()=>showPanel(panel?'':'bag');
        if(get('form'))get('form').onclick=()=>act('switchForm',{unit:chosen});
        if(get('copy'))get('copy').onchange=e=>act('transform',{unit:chosen,source:Number(e.target.value)});
        const team=root.querySelector('.team');
        find(get('teamSearch'),team.children,'team');
        team.scrollTop=teamOffset;team.onscroll=()=>{teamOffset=team.scrollTop};
        if(panel==='guide'){
          get('return').onclick=()=>showPanel('');
          root.querySelectorAll('[data-rule]').forEach(el=>el.onchange=()=>{trialOptions[Number(el.dataset.rule)]=el.selectedIndex});
          root.querySelectorAll('[data-pick]').forEach(el=>el.onclick=()=>act('pick',{unit:Number(el.dataset.pick)}));
          if(get('challenge'))get('challenge').onclick=()=>profile.trial?act('quit'):act('challenge',{route,rules:trialOptions});
          if(!profile.trial){
            for(const el of root.querySelectorAll('.guide input'))el.onkeydown=e=>e.stopPropagation();
            get('explore').onclick=()=>act('maps');
            get('choose').onclick=()=>act('selectWave',{route,wave:Number(get('jump').value)});
            get('discover').onclick=()=>act('discover',{route,secret:get('find').value,answer:get('answer').value.trim()});
            get('gift').onclick=()=>act('gift',{code:get('code').value});
            const clues={unown:'Enter yes, your ranked alias, form count, letter and meaning, separated by spaces.',chatot:'Enter the four audio levels without spaces.',luvdisc:'Which achievement index hides a heart?',tyrunt:'Which guide section hides a fossil?',bronzor:'Enter the bell rhythm as one string of counts.'};
            const clue=()=>get('clue').textContent=clues[get('find').value]||'A secret is available on this route. Tap Discover.';
            get('find').onchange=clue;clue();
          }
          return;
        }
        if(panel){
          const shelf=root.querySelector('.shelf');
          find(get('lookup'),shelf.querySelectorAll('.entry'),'query');
          shelf.scrollTop=offset;shelf.onscroll=()=>{offset=shelf.scrollTop};
          root.querySelectorAll('[data-panel]').forEach(el=>el.onclick=()=>showPanel(el.dataset.panel));
          root.querySelectorAll('.entry').forEach(el=>el.onclick=()=>{detail=el.dataset.key;message=last='';render()});
          if(get('purchase'))get('purchase').onclick=()=>act('purchase',{item:detail});
          if(get('equip'))get('equip').onclick=()=>act('equip',{unit:chosen,item:profile.roster[chosen].held===detail?null:detail});
          return;
        }
        get('fight').onclick=()=>{if(!inactive())act(playback?'sync':'battle')};
        get('auto').onclick=e=>{auto=!auto;e.currentTarget.classList.toggle('on',auto)};
        get('loop').onclick=e=>{repeat=!repeat;e.currentTarget.classList.toggle('on',repeat)};
        renderMap(root.querySelector('canvas'));
      }
    };
}
