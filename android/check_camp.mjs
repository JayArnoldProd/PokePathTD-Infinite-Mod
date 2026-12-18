import assert from 'node:assert/strict';
import {loadCamp, terms, dayKey, settle, transaction, reward, HOUR} from './camp.js';

const start=new Date(2026,11,18,21).getTime();
const hero={stats:{highestPokemonLevel:100000,maxGoldPerTime:[1e7]},records:[1000,0],gold:50};
const camp=loadCamp(null,start);
const beginning={...hero,records:[0]};
assert.equal(terms(beginning,0).rate,0);
assert.equal(transaction(camp,beginning,'daily',new Date(start)),null);
assert.equal(terms(hero,10).factor,2);
assert.equal(terms(hero,10).rate*24,984e9);
assert.equal(terms({...hero,stats:{highestPokemonLevel:1e5,maxGoldPerTime:[1]}},10).rate,7200);
assert.ok(terms({...hero,records:[10]},10).factor<1);
for (let rank=0;rank<=10;rank++) {
    let prev=0;
    for (const level of [1,2,10,80,99,100,101,200,400,500,1e3,1e4,1e5,1e6]) {
        const t=terms({...hero,stats:{...hero.stats,highestPokemonLevel:level}},rank);
        assert.ok(t.factor<=2 && t.rate>=prev && t.rate<=41e9);
        prev=t.rate;
    }
}
settle(camp,hero,start+2*HOUR);
const before=camp.bank;
settle(camp,hero,start+HOUR);
settle(camp,hero,start+2*HOUR);
assert.equal(camp.bank,before);
const restored=loadCamp(JSON.parse(JSON.stringify(camp)),start+3*HOUR);
settle(restored,hero,start+500*HOUR);
assert.equal(restored.hours,12);
const paid=transaction(restored,hero,'bank');
assert.equal(paid.gold,terms(hero,0).rate*12);
assert.equal(transaction(paid.next,hero,'bank'),null);
let state=paid.next;
for(let i=0;i<35;i++){
    const now=new Date(start+24*HOUR*(i+(i>2?7:0)));
    assert.equal(reward(state,hero,now).index,i%7);
    state=transaction(state,hero,'daily',now).next;
    assert.equal(state.day,dayKey(now));
    assert.equal(transaction(state,hero,'daily',now),null);
    assert.equal(transaction(state,hero,'daily',new Date(start)),null);
    if(i===6) assert.equal(state.embers,13);
}
for(let i=0;i<10;i++) state=transaction(state,hero,'rank').next;
assert.equal(state.rank,10);
assert.equal(state.embers,10);
assert.equal(transaction(state,hero,'rank'),null);
assert.equal(transaction(state,hero,'trade').gold,41e9);
console.log('PASS offline rates, 984 capped levels per day, storage, clock rollback, daily cycle, upgrades and trades');
