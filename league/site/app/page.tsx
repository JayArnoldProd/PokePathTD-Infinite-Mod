"use client";
import { useState, useEffect } from "react";
import { Trophy, RefreshCw, Monitor, Gamepad2, ChevronDown, BookOpen, X, Check, Flag, Timer, CloudOff } from "lucide-react";
type Result={alias:string,platform:string,wave:number,ms:number,route:string,recorded:number};
type Board={rows:Result[],total:number};
const routes=Array.from({length:48},(_,i)=>Math.floor(i/4+1)+'-'+(i%4+1));
const format=(ms:number)=>Math.floor(ms/60000)+':'+((ms%60000)/1000).toFixed(3).padStart(6,'0');
function Hills(){
  const towers=[202,289,318,398,448,483,531,652,738,798];
  return <svg className="art" viewBox="0 0 840 260" aria-hidden="true" preserveAspectRatio="xMaxYMax meet" shapeRendering="crispEdges">
    <defs><linearGradient id="sky" x2="0" y2="1"><stop stopColor="#262457"/><stop offset=".65" stopColor="#975981"/><stop offset="1" stopColor="#efa475"/></linearGradient>
    <linearGradient id="fog"><stop stopColor="#15192e"/><stop offset=".7" stopColor="#15192e" stopOpacity="0"/></linearGradient>
    <g id="pine"><path fill="#111d36" d="M-3 0h6v-9h16v-6h-6v-8h-5v-5h5v-5H9v-8H5v-9H2v-8h-4v8h-3v9h-4v8h-4v5h5v5h-5v8h-6v6h16z"/></g></defs>
    <path fill="url(#sky)" d="M0 0h840v260H0z"/>
    {Array.from({length:46},(_,i)=><rect key={i} x={(i*157)%839} y={(i*i*11)%119} width={i%4?2:4} height={i%4?2:4} fill="#ffe9aa" opacity={i%3?.65:1}/>)}
    <path fill="#ffd689" d="M546 41h52v6h14v7h10v10h8v12h6v13h6v38h-6v14h-8v10H514v-10h-7v-14h-6V89h6V76h6V64h8V54h10v-7h15z"/>
    <path fill="#ffcc9e" opacity=".5" d="M335 81h29V71h66v10h29v7H335zm285 11h26v-5h38V76h35v11h30v7H620zm-183 14h108v5H437z"/>
    <path fill="#565183" d="M0 170h200v-29h85v-26h43V92h22v28h34v19h36v-13h48v-19h35v20h38v21h55v-18h50v-18h27V92h34V69h29v26h36v15h31v-8h37v158H0z"/>
    <path fill="#36395e" d="M0 200h260v-35h56v-23h48v-17h31v18h31v20h37v16h69v15h86v-29h50v-28h42v-16h31v-12h60v21h39v130H0z"/>
    <path fill="#202744" d="M470 215v-36h40v-15h21v-41h-4v-9h6v4h6v-4h6v4h6v-4h6v9h-4v13h9V99h-5V88h7v5h7V79h9v14h7v-5h7v11h-5v37h10v-13h-4v-9h6v4h6v-4h6v4h6v-4h6v9h-4v41h22v18h23v37z"/>
    <path fill="#f9ac68" d="M539 132h6v12h-6zm33-24h7v12h-7zm34 24h6v12h-6zm-38 32h4v-6h9v6h5v26h-18z"/>
    <path fill="#50dfbe" d="M575 81V55h32v6h-6v5h6v5h-28v10z"/>
    <path fill="#111d36" d="M0 174h320v10h41v13h59v10h72v-12h41v-10h102v12h28v-11h62v-14h51v-14h64v102H0z"/>
    <path fill="#a27379" d="M576 185h12v8h-32v8h-39v7h58v8h54v11h24v12h-52v9h-32v12h-84v-9h36v-12h69v-10h-28v-8h-40v-6h-31v-13h20v-6h34v-6h31z"/>
    {towers.map((x,i)=><use key={x} href="#pine" transform={`translate(${x} ${i<6?205:184}) scale(${i%4*.38+.65})`}/>)}
    <path fill="url(#fog)" d="M0 0h840v260H0z"/>
  </svg>
}
export default function Home(){
 const [season,setSeason]=useState('live'),[mode,setMode]=useState("infinite"),[route,setRoute]=useState("all"),[data,setData]=useState<Board|null>(null);
 const [tick,setTick]=useState(0),[problem,setProblem]=useState(false),[rules,setRules]=useState(false);
 useEffect(()=>{
    const c=new AbortController();setData(null);setProblem(false);
    fetch('/api/league?mode='+mode+'&route='+route+'&season='+season,{cache:'no-store',signal:c.signal})
      .then(r=>r.ok?r.json():Promise.reject()).then(d=>{
        if(!d || typeof d!=='object' || !('rows' in d) || !Array.isArray(d.rows) ||
            !('total' in d) || typeof d.total!=='number')throw Error('Invalid standings');
        if(!c.signal.aborted)setData({rows:d.rows,total:d.total});
      })
      .catch(()=>{if(!c.signal.aborted)setProblem(true)});
    return ()=>c.abort();
 },[mode,route,tick,season]);
 return <main>
 <header><span><Trophy size={25}/> PATH TD <em>LEAGUE</em></span><button onClick={()=>setRules(!rules)} aria-expanded={rules}>{rules?<X/>:<BookOpen/>} Rules</button></header>
 {rules&&<aside><b>Server-verified battles</b><p>In a verified build, open Records in Vanilla or Camp → Leaderboard in INFINITE. Choose Online → Join → Start ranked. Your local save stays on your device. Choose one starter and begin with 14 hearts per route and 50 gold. Previous season standings are kept separately.</p>
 <p>Choose a teammate and tap a highlighted tile to deploy or move it, even during combat. Spend earned gold on upgrades, change targeting or recall your tower. The server timestamps each order and checks the battle before recording the score.</p>
 <p>The highest cleared wave wins. Ties use simulated battle time at normal speed. Playback speed, pauses and network delay do not change the time. Vanilla ends at wave 100. INFINITE continues. Defeat resets the route to wave 1 with 14 hearts and keeps your team, gold and best score.</p>
 <p>Each installation has a generated alias. Erase removes the campaign and its public scores. The server checks purchases, levels, form changes, gear and combat. Hatch eggs, discover hidden encounters, defeat bosses and earn challenge ribbons. The 48 standard routes count for standings. Challenges and the eight secret encounters are separate. Local saves and Camp income stay separate. The server accepts plans from players, including automated players. It never accepts a reported victory.</p></aside>}
 <div className="hero"><Hills/><div className="copy"><div className="eyebrow">VERIFIED STANDINGS &nbsp; / &nbsp; 1.8.2</div><h1>Wave records</h1><p>Windows and Retroid compete together.<br/>Highest wave wins. Battle time breaks ties.</p></div></div>
 <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginTop:16,gap:12,flexWrap:'wrap'}}><div className="tabs">{['live','previous'].map(s=><button key={s} aria-pressed={s===season} onClick={()=>setSeason(s)}>{s==='live'?'Live season':'Previous season'}</button>)}</div><a style={{color:'#a9e7ff',fontWeight:650}} href="https://github.com/JayArnoldProd/PokePathTD-Infinite-Mod/releases/latest">Get the latest release ↗</a></div>
 <nav><div className="tabs">{['infinite','vanilla'].map(m=><button key={m} aria-pressed={m===mode} onClick={()=>setMode(m)}>{m===mode&&<Check/>}{m==='infinite'?'INFINITE':'Vanilla'}</button>)}</div>
 <label><Flag/><select value={route} onChange={e=>setRoute(e.target.value)} aria-label="Route"><option value="all">All routes</option>{routes.map(r=><option key={r} value={r}>Route {r}</option>)}</select><ChevronDown/></label>
 <button className="refresh" title="Refresh standings" aria-label="Refresh standings" onClick={()=>setTick(tick+1)}><RefreshCw/></button></nav>
 <section aria-live="polite"><div className="line labels"><span>Rank</span><span>Player</span><span>Route</span><span>Wave</span><span><Timer/> Battle time</span></div>
 {problem?<div className="blank"><CloudOff/><h2>Couldn’t load records</h2><button onClick={()=>setTick(tick+1)}>Try again</button></div>:!data?<div className="blank">Loading standings…</div>:data.rows.length===0?<div className="blank"><Trophy/><h2>{season==='previous'?'No archived scores':'First place is open'}</h2><p>Start ranked play in the {mode==='infinite'?'INFINITE':'Vanilla'} game and clear {route==='all'?'a standard wave':'a wave on Route '+route}.</p></div>:
 data.rows.map((r,i)=><div className="line player" key={r.alias+i}><span className="num">{i+1}</span><span><strong>{r.alias}</strong><small>{r.platform==='Windows'?<Monitor/>:<Gamepad2/>}{r.platform}</small></span><span>{r.route}</span><b>{r.wave.toLocaleString('en-US')}</b><span>{format(r.ms)}</span></div>)}</section>
 <footer><span>{data?data.total.toLocaleString('en-US')+' ranked '+(data.total===1?'player':'players')+(data.total>100?' · Top 100 shown':''):'Path TD League'}</span><span>Unofficial · Server-verified combat</span></footer>
 </main>
}
