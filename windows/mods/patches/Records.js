// Local bests remain separate from opt-in competition. Never send a profile or save.
const labels = {classic:'Vanilla · Board only', infinite:'INFINITE · Windows', pocket:'INFINITE · Pocket 5'};
const fmt = n => n.toLocaleString('en-US');
const rank = (a,b) => b.wave-a.wave || a.ms-b.ms || b.at-a.at;
export function addRecord(rows, result) {
    const same = r => r.route===result.route && r.wave===result.wave;
    if (rows.some(r=>same(r) && r.ms<=result.ms)) return rows;
    const sorted = [...rows.filter(r=>!same(r)),result].sort(rank);
    // Keep a top ten per route so that shorter routes stay represented.
    const count = new Map();
    return sorted.filter(r => {
        const n = (count.get(r.route)||0)+1;
        count.set(r.route,n);
        return n<=10;
    });
}

export function mountRecords(main, category, camp = null) {
    if (!Object.hasOwn(labels,category)) throw Error('Unknown local board');
    const area = main.area, key = 'path.records.v1.'+category;
    const league = main.league;
    let rows = [], active = null, route = -1;
    try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (Array.isArray(saved)) rows = saved.filter(r=>r && ['route','wave','ms','at'].every(k=>Number.isSafeInteger(r[k]) && r[k]>=0));
    } catch {}
    const begin = area.newWave, end = area.endWave;
    const eligible = () => !area.isCustom && !area.inChallenge && !document.hidden &&
        Number.isInteger(area.routeNumber) && area.routeNumber>=0 && area.waveNumber>0 &&
        (category!=='classic' || area.waveNumber<=100);
    area.newWave = function(...args) {
        if(this.waveActive)return begin.apply(this,args);
        const run=eligible()?{route:this.routeNumber,wave:this.waveNumber,
            standard:!this.map?.isSecret && this.map?.name?.[0]?.match(/^Route (\d+-\d+)$/)?.[1]}:null;
        const start=()=>{
            active=run;
            if(run)run.start=performance.now();
            const result=begin.apply(this,args);
            if(!this.waveActive)active=null;
            else if(run?.spawned && this.enemies.length!==run.spawned)active=null;
            return result;
        };
        return start();
    };
    area.endWave = function(...args) {
        const run = active;
        active = null;
        const valid = run && eligible() && run.route===this.routeNumber && run.wave===this.waveNumber &&
            main.player.health[run.route]>0;
        const ms = valid ? Math.round(performance.now()-run.start) : 0;
        // Auto-wave may already start the next wave inside endWave.
        const result = end.apply(this,args);
        if (valid && ms>0) {
            const entry = {route:run.route,wave:run.wave,ms,at:Date.now()};
            const next = addRecord(rows,entry);
            if (next!==rows) {
                rows = next;
                try { localStorage.setItem(key,JSON.stringify(rows)); } catch {}
            }
        }
        mark();
        return result;
    };
    document.addEventListener('visibilitychange',()=>{ if (document.hidden){active=null} });
    window.addEventListener('pocketpause',()=>{ active=null; });

    const host = document.createElement('div');
    host.style.cssText='position:absolute;inset:0;z-index:999999;pointer-events:none';
    document.querySelector('#screen').append(host);
    const root = host.attachShadow({mode:'open'});
    const badgeHost = document.createElement('div');
    badgeHost.style.cssText='position:absolute;left:5px;top:68px;width:82px;height:33px;z-index:3';
    main.UI.playerPanel.append(badgeHost);
    const badge = badgeHost.attachShadow({mode:'open'});
    badge.innerHTML=`<style>
    button{width:100%;height:100%;font:900 13px system-ui;color:#fff8d7;cursor:pointer;border:2px solid #151529;
    background:#384467;box-shadow:inset 0 -3px #21293f,inset 0 2px #61749a;border-radius:6px;touch-action:manipulation}
    button.ready{color:#372411;background:#ffd269;box-shadow:inset 0 -3px #c5823d,inset 0 2px #fff3a4}
    </style><button id="open">${camp?'CAMP':'RECORDS'}</button>`;
    const open = badge.querySelector('button');
    let visible = false, paused = false, tab = camp ? 'camp' : 'records';
    const title = () => tab==='camp'?'Trail camp':tab==='online'?'Path TD League':'Local leaderboard';
    function mark(){
        const ready = !!camp?.ready();
        open.classList.toggle('ready',ready);
        open.textContent = camp ? (ready ? 'CAMP •' : 'CAMP') : 'RECORDS';
    }
    const routeName = id => id<9 ? Math.floor(id/3)+1+'-'+(id%3+1) :
        id<12 ? (id-8)+'-4' : area.getRouteTag(id,1).replace(/ W1$/,'').replace(/^R/,'');
    function renderRows(){
        const routes = [...new Set(rows.map(r=>r.route))].sort((a,b)=>a-b);
        const visible = rows.filter(r=>route===-1 || r.route===route).slice(0,10);
        return `<div class="tools"><strong>${labels[category]}</strong><select id="route" aria-label="Filter routes"><option value="-1">All routes</option>
        ${routes.map(id=>`<option value="${id}" ${id===route?'selected':''}>Route ${routeName(id)}</option>`).join('')}</select></div>
        <p>Highest wave first. Ties go to the fastest real time for that wave. Backgrounded runs, challenges and custom maps are excluded.</p>
        <div class="list"><table><thead><tr><th>Rank</th><th>Route</th><th>Wave</th><th>Wave time</th><th>Date</th></tr></thead><tbody>
        ${visible.map((r,i)=>`<tr><td>${i+1}</td><td>${routeName(r.route)}</td><td>${fmt(r.wave)}</td><td>${(r.ms/1000).toFixed(2)} s</td><td>${new Date(r.at).toLocaleDateString()}</td></tr>`).join('')}
        </tbody></table>${visible.length?'':'<p class="empty">Finish a standard wave to set your first record.</p>'}</div>
        <p>Personal bests stay on this device. ${league?'Open Online for ranked play.':''}</p>`;
    }
    function draw(){
        if (!visible) return;
        root.innerHTML=`<style>
        *{box-sizing:border-box} .shade{position:absolute;inset:0;display:grid;place-items:center;background:#0c1128b8;pointer-events:auto;font:18px/1.3 system-ui,sans-serif;color:#f3f6ff}
        section{width:920px;padding:20px 24px 22px;background:#151f35;border:3px solid #526583;box-shadow:0 6px 0 #0c1122,0 0 0 3px #080c16;border-radius:16px}
        header,.tools{display:flex;align-items:center;gap:12px}header{margin-bottom:16px}h1{margin:0 auto 0 0;font-size:30px;letter-spacing:-.6px}
        button,select{font:bold 17px system-ui;background:#324464;border:1px solid #5b7192;border-radius:9px;padding:11px 18px;color:#f1f6ff;box-shadow:0 3px #0e1524;cursor:pointer;touch-action:manipulation}
        button:active{transform:translateY(2px)}button:disabled{color:#9daec6;background:#27334d;border-color:#40526f;cursor:default}
        button:focus-visible,select:focus-visible{outline:3px solid #a1fce0}
        #close{font-size:24px;padding:5px 16px}.tools{justify-content:space-between;color:#ffcf6c}
        p{color:#b9c9e0;font-size:16px;margin:12px 0 0}.empty{padding:86px 0;text-align:center;font-size:20px}
        .list{margin-top:14px;max-height:335px;overflow:auto;min-height:275px;background:#0e182c;border-radius:10px}
        table{width:100%;border-collapse:collapse;text-align:left;font-variant-numeric:tabular-nums}
        td,th{border-bottom:1px solid #324464;padding:9px 18px}th{position:sticky;top:0;background:#283857;color:#bbd0ec}tr:first-child td{color:#ffcf6c;font-weight:bold}
        ${camp?.css||''}</style><div class="shade"><section role="dialog" aria-modal="true" aria-labelledby="heading">
        <header><h1 id="heading">${title()}</h1>${camp?`<button id="switch">${tab==='camp'?'Leaderboard':'Trail camp'}</button>`:''}
        ${league&&tab!=='camp'?`<button id="online">${tab==='online'?'Local records':'Online'}</button>`:''}
        <button aria-label="Close" id="close">×</button></header>
        ${tab==='camp'?camp.html():tab==='online'?league.html():renderRows()}</section></div>`;
        root.querySelector('#close').onclick = close;
        if (camp) root.querySelector('#switch').onclick=()=>{league?.close();tab=tab==='camp'?'records':'camp';draw()};
        const online=root.querySelector('#online');
        if (online) online.onclick=()=>{
            if(tab==='online'){league.close();tab='records';draw()}
            else {tab='online';league.open(draw)}
        };
        if (tab==='camp') camp.bind(root,draw);
        else if (tab==='online') league.bind(root);
        else root.querySelector('#route').onchange=e=>{route=+e.target.value;draw()};
        mark();
    }
    function close(){
        if (!visible) return;
        league?.close();
        root.innerHTML='';
        visible=false;
        if (paused) main.game.resume();
        paused=false;
        mark();
    }
    function show(){
        if (visible || main.newGameScene?.isOpen || main.tutorialScene?.isOpen) return;
        paused=!main.game.stopped;
        if (paused) main.game.stop();
        visible=true;
        tab=camp?'camp':'records';
        draw();
    }
    window.addEventListener('keydown',e=>{
        if (!visible) return;
        e.stopImmediatePropagation();
        if (e.key==='Escape') close();
    },true);
    open.onclick=show;
    mark();
    if (camp) camp.refresh = ()=>{mark();draw()};
}
