// Headless adapters. Randomness, timers and the clock belong to a single synchronous simulation.
let rng,now,seq,timers;
export function reset(seed){rng=seed>>>0||1;now=0;seq=0;timers=[]}
export function drawRandom(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)/4294967296}
export function uid(){return 'u'+(++seq)}
export function clockMs(){return now}
export function setTimeout(fn,delay=0){const id=++seq;timers.push({id,fn,at:now+delay});return id}
export const setInterval=setTimeout, requestAnimationFrame=()=>0;
export function clearTimeout(id){timers=timers.filter(t=>t.id!==id)}
export const clearInterval=clearTimeout;
export function advance(ms){now+=ms;if(timers.length){const todo=timers.filter(t=>t.at<=now);timers=timers.filter(t=>t.at>now);for(const t of todo)t.fn()}}
export function noop(){}
export const playSound=noop,playMusic=noop,saveData=noop;
export const stub=new Proxy(function(){},{get:(_,k)=>k===Symbol.toPrimitive?()=>0:stub,apply:()=>stub,set:()=>true});
export const text=stub,document=stub,window=stub;
export class Element {constructor(){this.element=stub}}
export class Image {constructor(){this.width=24;this.height=24;this.complete=false}}
export class Sprite {
 constructor(x,y,ctx,img,frames,rows=1,direction=0,hold=5){
  this.ctx=ctx;this.position={x,y};this.sprite=new Image();this.width=24;this.height=24;
  this.frames={max:frames,current:0,elapsed:0,hold,rows,direction};this.loaded=false;
 }
 update(){} draw(){} drawFrame(){} animate(){} updateFrames(){}
}

export class Path2D {arc(){} addPath(){} closePath(){} moveTo(){} lineTo(){}}
