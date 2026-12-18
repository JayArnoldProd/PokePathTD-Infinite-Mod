// Node 22+. Run without a device or private game files.
import assert from 'node:assert/strict';
import { MAX_RATE, approach, logTail, packSize, allocateCounts, spawnDistance,
    towerCooldown, towerRange, towerPower, tuneAttack, startFormation, tickFormation } from './progression.js';

assert.equal(approach(0, 145), 0);
assert.equal(logTail(5000, 5000), 5000);
assert.equal(packSize(0), 20);
assert.equal(spawnDistance(1, 0), 25);
for (let lvl = 100; lvl <= 1e6; lvl++) {
    const current = lvl - 100, next = current + 1;
    assert.ok(packSize(current) <= packSize(next) && packSize(next) <= 600);
    assert.ok(spawnDistance(1, current) >= spawnDistance(1, next));
    assert.ok(towerCooldown(1250, lvl, false) >= towerCooldown(1250, lvl+1, false));
    assert.ok(towerPower(5, 2, lvl) <= towerPower(5, 2, lvl+1));
    assert.ok(towerRange(130, lvl, false) <= towerRange(130, lvl+1, false));
}
assert.equal(packSize(1e6), 600);
for (const type of ['single', 'area', 'bombardment']) {
    const cap = MAX_RATE / (type === 'single' ? 1 : type === 'area' ? 4 : 2);
    const speed = towerCooldown(1200, 1e6, type === 'area', type);
    assert.ok(1000/speed <= cap && 1000/speed > cap * .97);
    const t = {pokemon:{attackType:type, speed: .01}, speed:.01, power:205, projectile:{power:205}};
    tuneAttack(t);
    assert.equal(t.power, Math.ceil(205 * 3000 / cap));
    assert.equal(t.speed, 1000 / cap);
}
let previous = 0;
for (const areaTargets of [1,24,40,80,150,300,600]) {
    const t = {pokemon:{attackType:'area', speed:25}, speed:25, power:205,
        areaTargets, projectile:{power:205}};
    tuneAttack(t);
    assert.ok(t.speed >= previous);
    assert.ok(t.power * 1000/t.speed >= 205 * 40 - 1e-8);
    previous = t.speed;
}
const buff = {pokemon:{attackType:'single', speed:40},speed:40,power:205,projectile:{power:205},
    dauntlessShieldBuffTimer:2000};
tuneAttack(buff);
assert.ok(2000/buff.speed <= MAX_RATE && buff.power*2000/buff.speed >= 205*50);
for (const n of [21, 40, 230, 586, 600]) {
    const counts = allocateCounts([1/3,1/7,1/1300,1/250], n);
    assert.equal(counts.reduce((s,c)=>s+c,0), n);
    assert.ok(counts.every(v=>Number.isInteger(v) && v > 0));
}
for (const attackType of ['single','area','bombardment']) {
    const cap = MAX_RATE / (attackType === 'single' ? 1 : attackType === 'area' ? 4 : 2);
    let lastRate = 0, lastPower = 0;
    for (const speed of [1000, 200, 100, 50, 35, 25, 20, 10, 1, .3, .01, 0, -50]) {
        const t = {power: 917881, speed, projectile:{power:917881}, pokemon:{attackType}};
        tuneAttack(t);
        const rate = 1000/t.speed;
        assert.ok(rate >= lastRate && rate <= cap);
        assert.ok(t.power >= lastPower && t.power === t.projectile.power);
        const expected = 917881 * Math.min(3000, 1000 / Math.max(speed,.01));
        assert.ok(Math.abs(t.power*rate - expected) <= rate + .00001);
        lastRate = rate;
        lastPower = t.power;
    }
}
const group = (count,id) => ({count, variants:[{enemy:{id,speed:1}}]});
const area = {main:{game:{}},waveNumber:1e6,enemies:[],_spawnQueue:[],
    getSpawnPosition(path,x) { assert.ok(x >= 0 && x <= 180); return {x, y:0}; }};
let created = 0;
class Actor {
    constructor(x,y,enemy) {
        const wanted = created < 10000 ? 'boss' : ['a','b','c'][(created-10000)%3];
        assert.equal(enemy.id, wanted);
        created++;
    }
}
startFormation(area, group(10000, 'boss'), [group(34,'a'),group(33,'b'),group(33,'c')], [], Actor);
assert.equal(area._spawnQueue.length, 1);
assert.equal(created, 2);
tickFormation(area, area._spawnQueue[0], 0, Actor);
assert.equal(created, 2);
for (let i=0;i<20 && area._spawnQueue.length;i++) {
    tickFormation(area, area._spawnQueue[0], 2e7, Actor);
    assert.ok(area.enemies.length <= 600);
    area.enemies.length = 0;
}
assert.equal(area._spawnQueue.length, 0);
assert.equal(created, 10100);
console.log('PASS 1,000,000 levels, bounded rates, direct DPS, allocation and all 10,100 boss-wave spawns');
