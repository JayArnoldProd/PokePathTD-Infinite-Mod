import {loadCamp, dayKey, settle, terms, reward, transaction, EMBERS, HOURS} from './camp.js';
import {mountRecords} from './records.js';
import {saveData} from './src/js/file/data.js';

const number = n => Math.floor(n).toLocaleString('en-US');
const pct = n => (100*n).toFixed(1).replace(/\.0$/,'')+'%';
const perHour = n => n<10?n.toFixed(2):number(n);
const css = `
.grid{display:grid;grid-template-columns:1.18fr 1fr;gap:14px}
.panel{padding:16px 18px;border:1px solid #405572;border-radius:12px;background:#202f4b;position:relative;overflow:hidden}
.head{display:flex;align-items:center;justify-content:space-between;gap:8px}
h2{margin:0;font-size:19px}small{font-size:15px;color:#bccbe0}.accent{color:#ffcd70}.mint{color:#85ebcc}
.balance{font-size:31px;font-weight:800;margin:10px 0 0;color:#ffda85;letter-spacing:-1px}
.panel button{width:100%;margin-top:13px}
.track{height:8px;border-radius:8px;background:#0e192f;margin:10px 0;overflow:hidden}
.track i{display:block;height:100%;background:#77d7bd}
button.gold:enabled{background:#ffd074;color:#3b2716;border-color:#ffdc90;box-shadow:0 3px #aa6333}
button.teal:enabled{background:#83e6ca;color:#142c37;border-color:#a4f9e3;box-shadow:0 3px #287567}
.days{display:grid;grid-template-columns:repeat(7,1fr);gap:8px;margin-top:12px}
.day{text-align:center;background:#16223a;border:2px solid #394c6d;border-radius:8px;padding:8px 0;font-size:16px;color:#c3d0e3}
.day b{display:block;color:#ffce78;margin:3px 0;font-size:18px}.day.done{background:#152d37;color:#82e5cc;border-color:#30514e}.day.done b{color:#82e5cc}
.day.today{border-color:#fcd783;background:#493a30;color:#ffe8bd}
#daily{min-width:262px}.message{text-align:center;color:#8deed2;margin:12px 0 0;min-height:23px;font-size:16px}
.week{margin-top:14px}.name{display:flex;gap:10px;align-items:center}
.ember{width:16px;height:20px;vertical-align:middle;margin-right:4px}
`;
const fire=`<svg aria-hidden="true" class="ember" viewBox="0 0 8 10" shape-rendering="crispEdges"><path fill="#ff8155" d="M3 0h2v2h1v2h1V3h1v5H7v1H6v1H2V9H1V8H0V5h1V3h1v2h1z"/><path fill="#ffda75" d="M4 4h1v2h1v3H2V7h1V6h1z"/></svg>`;

export function mountCamp(m) {
    const p = m.player;
    const s = p.camp = loadCamp(p.camp,Date.now());
    let started = !m.data.new, away = true, message = '', day = dayKey(new Date());
    const stamp = 'path.camp.last';
    const locked = () => !started || away || m.area.waveActive || m.area.inChallenge || m.area.isCustom;
    // Only update the camp in the last safe save when leaving in mid-wave.
    // Never serialize a partial battle or replace a newly imported profile.
    function checkpoint(){
        const data = JSON.parse(localStorage.getItem('data'));
        const saved = data?.save?.player;
        if (!saved || data.save.new || (saved.camp && saved.camp.id!==s.id)) return;
        saved.camp = s;
        localStorage.setItem('data',JSON.stringify(data));
    }
    function leave(){
        if (!started || away) return;
        s.seen=Math.max(s.seen,Date.now());
        away=true;
        try { checkpoint(); } catch {}
    }
    function enter(){
        if (!started || !away || document.hidden) return;
        const [id,beat] = (localStorage.getItem(stamp)||'').split('/');
        if (id===s.id && Number.isSafeInteger(+beat)) s.seen=Math.max(s.seen,+beat);
        settle(s,p,Date.now());
        away=false;
        m.game.lastTime=performance.now();
        try { checkpoint(); } catch {}
        message='';
        camp.refresh?.();
    }
    function claim(action){
        if (locked()) return;
        const change = transaction(s,p,action,new Date());
        if (!change) return;
        const old = {...s}, gold = p.gold, total = p.stats.totalGold;
        Object.assign(s,change.next);
        s.seen=Math.max(s.seen,Date.now());
        p.gold+=change.gold;
        p.stats.totalGold+=change.gold;
        try {
            saveData(p,m.team,m.box,m.area,m.shop,m.teamManager);
        } catch {
            Object.assign(s,old);
            p.gold=gold;
            p.stats.totalGold=total;
            message='Save failed. Your reward is still available.';
            return;
        }
        m.UI.updatePlayer();
        message = action==='rank' ? 'Camp upgraded to rank '+s.rank+'. Your new rate applies to future trips.' :
            '+'+number(change.gold)+' gold'+(action==='daily'?'  ·  +'+number(s.embers-old.embers)+' embers':'')+' saved';
    }
    const camp = {
        css,
        ready(){return started && (s.bank>=1 || reward(s,p,new Date()).ready || s.embers>=(s.rank===10?5:s.rank+1))},
        bind(root,draw){
            for (const b of root.querySelectorAll('[data-action]')) b.onclick=()=>{claim(b.dataset.action);draw()};
        },
        html(){
            const a=terms(p,s.rank), b=terms(p,Math.min(10,s.rank+1));
            const gift=reward(s,p,new Date()), maxed=s.rank===10;
            const disabled = enabled => !locked() && enabled ? '' : 'disabled';
            const pos = gift.ready || !s.claims ? gift.index : (s.claims-1)%7;
            const mins=Math.floor(s.hours*60);
            const next = maxed ? 'Trade 5 embers for one hour of gold' : 'Upgrade for '+(s.rank+1)+(s.rank?' embers':' ember');
            const status = locked() ? 'Collect between waves on a standard route.' : !a.wave ?
                'Clear your first wave to unlock camp gold and daily rewards.' :
                'Raise your best level and wave to improve your rate. Reach 200% at level 100,000, wave 1,000 and rank 10.';
            return `<div class="grid">
            <div class="panel"><div class="head"><h2>Offline gold</h2><small>${Math.floor(mins/60)}h ${mins%60}m / ${a.capacity}h</small></div>
            <div class="balance">${number(s.bank)}</div>
            <div class="track"><i style="width:${Math.min(100,100*s.hours/a.capacity)}%"></i></div>
            <small>${perHour(a.rate)} gold per hour away</small>
            <button class="gold" data-action="bank" ${disabled(s.bank>=1)}>Collect gold</button></div>
            <div class="panel"><div class="head"><h2>Camp rank ${s.rank} / 10</h2><strong class="accent">${fire}${number(s.embers)}</strong></div>
            <div class="balance mint">${pct(a.factor)} ${maxed?'':`→ ${pct(b.factor)}`}</div>
            <small>of ${perHour(a.reference)} base gold / h</small><br>
            <small>${maxed?'Maximum storage · 24 hours':`Next rank stores ${b.capacity} hours`}</small>
            <button class="teal" data-action="${maxed?'trade':'rank'}" ${disabled(s.embers>=(maxed?5:s.rank+1))}>${next}</button></div></div>
            <div class="panel week"><div class="head"><div><h2>Daily supplies</h2><small>Miss a day and keep your place.</small></div>
            <button class="gold" style="width:auto;margin:0" id="daily" data-action="daily" ${disabled(gift.ready)}>${gift.ready?`Claim ${number(gift.gold)} gold + ${fire}${gift.embers}`:a.wave?'Back at local midnight':'Unlock after wave 1'}</button></div>
            <div class="days">${EMBERS.map((amount,i)=>{
                const done = i<pos || (i===pos && !gift.ready && s.claims>0);
                return `<div class="day ${done?'done':i===pos?'today':''}">Day ${i+1}<b>${done?'✓':fire+'×'+amount}</b>${HOURS[i]}h gold</div>`;
            }).join('')}</div></div>
            <p>Best level ${number(a.level)} · Wave ${number(a.wave)} · Base uses your fastest gold income, capped by level.</p>
            <div role="status" class="message">${message||status}</div>`;
        }
    };
    mountRecords(m,'pocket',camp);
    m.startCamp=()=>{started=true;enter()};
    window.addEventListener('pocketimport',()=>{started=false;localStorage.removeItem(stamp)});
    window.addEventListener('pocketpause',leave);
    window.addEventListener('pocketresume',enter);
    window.addEventListener('pagehide',leave);
    window.addEventListener('pageshow',enter);
    document.addEventListener('visibilitychange',()=>document.hidden?leave():enter());
    // A tiny heartbeat limits uncredited foreground time after a process kill.
    setInterval(()=>{
        if (!started || away) return;
        s.seen=Math.max(s.seen,Date.now());
        try { localStorage.setItem(stamp,s.id+'/'+s.seen); } catch {}
        const today=dayKey(new Date());
        if (today!==day) { day=today; message=''; camp.refresh(); }
    },15000);
    if (started) enter();
}
