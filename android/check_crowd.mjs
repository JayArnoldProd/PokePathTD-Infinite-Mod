// Run with Node 22+. No game assets, device or save required.
import assert from 'node:assert/strict';
import { indexPassives, sources, volleySize, splitVolley, hitVolley, inRange, advancePlain } from './crowd.js';

const actor = (distanceTraveled, id) => ({
    center: { x: 10, y: 10 }, position: { x: 2, y: 2 }, width: 16, height: 16,
    waypoints: [{ x: 80, y: 10 }, {x: 160, y: 10}], waypointIndex: 0,
    distanceTraveled, hasEnteredCanvas: true, hp: 20,
    passive: id ? { id } : null,
});
const front = actor(10), back = actor(2), shield = actor(1, 'stanceChange');
const area = { enemies: [back, front, shield] };
indexPassives(area);
assert.deepEqual(sources(area, 'stanceChange'), [shield]);
assert.deepEqual(sources(area, 'criticalAura'), []);
area.enemies.push(actor(0, 'criticalAura'));
assert.equal(sources(area, 'criticalAura'), area.enemies);

const tower = {
    targetMode: 'first', pokemon: { rangeType: 'circle', attackType: 'single' },
    ability: { id: 'focusEnergy' }, range: 30, center: { x: 0, y: 0 }, attackCooldown: -10,
};
const game = { canvas: { width: 960, height: 540 }, main: { area } };
assert.deepEqual(inRange(game, tower), [front]);
front.invulnerable = true;
assert.deepEqual(inRange(game, tower), [back]);
front.invulnerable = false;
const shot = {
    enemy: front, tower, loaded: true, position: { x: 9, y: 10 }, age: 7,
    processImpact() { this.enemy.hp--; this.markedForDeletion = true; },
};
for (const cooldown of [0.01, 1, 1.5, 5, 10, 11, 50]) {
    let count = 0;
    for (let time = tower.attackCooldown; time <= 0 && count < 50; time += cooldown) count++;
    assert.equal(volleySize(tower, shot, cooldown, 50), count);
}
tower.pokemon.item = { id: 'zoomLens' };
assert.equal(volleySize(tower, shot, 1, 50), 1);
tower.pokemon.item = null;
shot.volleySize = 24;
const projectiles = [shot];
assert.equal(splitVolley(projectiles, 0), 0);
hitVolley(shot, 5, 6, { x: 13, y: 14 }, 3);
assert.equal(front.hp, 0);
assert.equal(shot.volleySize, 4);
assert.equal(shot.retryVolley, true);
assert.deepEqual(shot.position, { x: 5, y: 6 });
assert.equal(shot.age, 3);
assert.equal(splitVolley(projectiles, 0), 3);
assert.equal(projectiles.length, 4);
assert.equal(new Set(projectiles.map(p => p.position)).size, 4);
for (const p of projectiles) {
    p.enemy = back;
    p.processImpact();
}
assert.equal(back.hp, 16);

Object.assign(area, { tailWindSources: [], blizzardSources: [], spikeZones: [], snowscapeZones: [] });
Object.assign(back, { main: game.main, loaded: true, statusEffects: [], floatingTexts: [],
    speed: 1, baseSpeed: 1, frames: {}, enemy: {}, regeneration: 2, regenTimer: 970 });
assert.equal(advancePlain(back, 1000/60, false), true);
assert.equal(back.center.x, 11);
assert.equal(advancePlain(back, 1000/60, false), false);
back.regenTimer = 0;
back.snowplowSlideRemaining = 10;
assert.equal(advancePlain(back, 1000/60, false), false);
console.log('PASS targeting, passive lookups, cooldowns, lethal volleys and movement fallback');
