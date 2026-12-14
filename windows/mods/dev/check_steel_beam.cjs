// Run against the installed Tower.js with Delta Time or Vanilla Bug Fixes enabled.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const source = fs.readFileSync(process.argv[2], 'utf8');
const start = source.indexOf('class Beam {');
const end = source.indexOf('export class LinkBeam', start);
assert.ok(start >= 0 && end > start, 'Missing Beam class');
// Beam is private to Tower.js. Exercise the installed class with a minimal game.
const Beam = vm.runInNewContext('(' + source.slice(start, end).trim() + ')');

for (const [count, hp, cost] of [[5, 3, 0], [6, 3, 1], [9, 1, 0], [9, 4, 1]]) {
    const area = {
        routeNumber: 0,
        hitsReceived: 0,
        enemies: Array.from({ length: count }, (_, i) => ({ center: { x: i + 10, y: 1 }, hp: 10 })),
    };
    const player = { health: [hp], getDamaged(n) { this.health[0] -= n; } };
    const tower = { main: { area, player }, ability: { id: 'steelBeam' }, dealDirectDamage() {} };
    const beam = new Beam({ x: 0, y: 1 }, { x: 10, y: 1 }, tower);
    for (const time of [350, 700]) {
        beam.simulatedTime = time;
        beam.applyHits();
    }
    assert.equal(beam.hitEnemiesSet.size, count);
    assert.equal(area.hitsReceived, cost);
    assert.equal(player.health[0], hp - cost);
}
console.log('PASS Steel Beam threshold, repeated hits and one-heart floor');
