// Local play is independent of the server campaign. There is no save import into ranked play.
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const ascii=new TextEncoder();
const hash=async bytes=>hex(await crypto.subtle.digest('SHA-256',bytes));
async function fingerprint(){
    const read=async name=>{
        const r=await fetch('./'+name,{cache:'no-store'});
        if(!r.ok)throw Error('build');
        return r;
    };
    const names=await (await read('rank-list.json')).json();
    if(!Array.isArray(names)||!names.includes('index.html')||!names.includes('ranked.js')||
        names.length<60||names.some(n=>typeof n!=='string'||n.includes('..')||!/^[-a-zA-Z0-9_./]+$/.test(n)))
        throw Error('build');
    const hashes=[];
    for(let i=0;i<names.length;i+=8){
        hashes.push(...await Promise.all(names.slice(i,i+8).map(async name=>
            name+':'+await hash(await (await read(name)).arrayBuffer()))));
    }
    return hash(ascii.encode(hashes.join('\n')));
}

export const vault={
    active:false,async boot(){},fingerprint,
    getItem:key=>localStorage.getItem(key),
    setItem:(key,value)=>localStorage.setItem(key,value),
    reset(){localStorage.removeItem('data');location.reload()}
};
