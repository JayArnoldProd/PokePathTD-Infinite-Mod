// Run with Node 22+. Loading the patch as a data URL avoids the enclosing
// CommonJS package and needs no installed game or user profile.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source = await readFile(new URL('../patches/Records.js', import.meta.url));
const {addRecord}=await import('data:text/javascript;base64,'+source.toString('base64'));
const row=(route,wave,ms=500,at=100)=>({route,wave,ms,at});
let rows=[];
for(let i=1;i<=15;i++) rows=addRecord(rows,row(2,i));
assert.deepEqual(rows.map(r=>r.wave),[15,14,13,12,11,10,9,8,7,6]);
assert.equal(addRecord(rows,row(2,15,500)),rows);
assert.equal(addRecord(rows,row(2,15,501)),rows);
rows=addRecord(rows,row(2,15,400));
rows=addRecord(rows,row(0,15,399));
rows=addRecord(rows,row(0,1,100));
assert.equal(rows.length,12);
assert.deepEqual(rows.slice(0,2),[row(0,15,399),row(2,15,400)]);
assert.deepEqual(rows.at(-1),row(0,1,100));
console.log('PASS local best times, tie breaks and independent top ten per route');
