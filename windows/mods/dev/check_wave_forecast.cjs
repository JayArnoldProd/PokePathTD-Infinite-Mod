// Run with node windows/mods/dev/check_wave_forecast.cjs. No game or saves needed.
// Optional argument: path to an unmodified 1.8.2 Area.modded.js for differential tests.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const boss = { id: 'chief', sprite: {}, hp: 100000, armor: 1000, speed: 1, gold: 50, power: 3, regeneration: 0 };
const scouts = [10000, 6517, 1200].map((hp, i) => ({
    ...boss, id: 'escort' + i, hp, armor: i * 55, speed: i + 0.5, regeneration: i * 400, invisible: i !== 1,
}));
const waves = {};
for (let i = 1; i <= 100; i++) {
    const preview = i === 100 ? [boss, scouts[0]] : i % 2 ? [scouts[0]] : scouts;
    waves[i] = { preview, wave: [...preview, ...preview] };
}
const original = JSON.stringify(waves);
let draws = 0;
const math = Object.create(Math);
math.random = () => { draws++; return 0.72; };
const context = vm.createContext({
    Math: math, console, GameScene: class {}, Image: class {},
    Sprite: class { constructor(x, y) { this.position = { x, y }; this.width = this.height = 32; } },
    routeData: [{ id: 0, waves }], e: { chief: boss },
    Enemy: class { constructor(x, y, enemy, lane) { Object.assign(this, { x, y, enemy, lane }); } },
});
function load(name, filename = path.join(__dirname, '../patches', name + '.modded.js')) {
    const source = fs.readFileSync(filename, 'utf8').replace(/^import .*$/gm, '').replace('export class', 'class');
    return vm.runInContext('(() => { ' + source + '\nreturn ' + name + '; })()', context, { filename });
}
const Area = load('Area'), UI = load('UI'), Enemy = load('Enemy'), Defeat = load('DefeatScene');
const baseline = process.argv[2] && load('Area', process.argv[2]);
const main = { game: { ctx: {} }, player: { extraGold: 7, enemyStats: {} } };
const ui = Object.assign(Object.create(UI.prototype), { main });
const defeat = Object.assign(Object.create(Defeat.prototype), { main });
function makeArea(Type, waveNumber) {
    return Object.assign(Object.create(Type.prototype), {
        main, waveNumber, waves, routeNumber: 0, inChallenge: false, endlessMode: waveNumber > 100,
        enemies: [], _spawnQueue: [], waypoints: [0, 1, 2], map: { offset: { x: 5, y: 10 } },
        getSpawnPosition: (lane, x, y) => ({ x, y }), getEscortTypes: () => scouts,
    });
}
function spawn(area) {
    const start = draws;
    area.spawnEnemies();
    const initial = area.enemies.length;
    area.tickSpawnQueue(1e9);
    return { initial, actors: area.enemies, draws: draws - start, speed: area._spawnBaseSpeed };
}
function key(e) {
    return JSON.stringify([e.id, e.hp, e.armor, e.regeneration, e.gold, e.speed, !!e.invisible]);
}
const goldens = new Map([[200,213759],[300,245712],[1000,1070610],[2200,4301476],[5000,31261693],[10000,85596617]]);
const checkpoints = new Map([[24,0],[25,25],[99,75],[100,75],[101,100],[149,100],[150,150],[151,150],[199,150],[200,200],[201,200],[1000000,1000000]]);
for (const [wave, expected] of checkpoints) {
    main.area = makeArea(Area, wave);
    defeat.getRetryWave();
    assert.equal(defeat.savedWave, expected);
}
const cases = [99,100,101,149,150,151,199,200,201,300,999,1000,1001,1799,1800,1801,2199,2200,2201,2300,5000,9999,10000];
let actors = 0;
for (const wave of cases) {
    const area = main.area = makeArea(Area, wave);
    const start = draws;
    const groups = ui.getWaveForecast();
    const expected = [];
    for (const { template, variants } of groups) {
        for (const v of variants) {
            const stats = ui.scalePreviewEnemy(template, wave, v);
            const real = new Enemy(0, 0, v.enemy, [], main, {});
            for (const field of ['hp','armor','speed','regeneration','gold','power']) {
                assert.equal(stats[field], real[field], wave + ' ' + field);
            }
            for (let i = 0; i < v.count; i++) {
                const invisible = v.invisibleCount == null ? v.enemy.invisible : i < v.invisibleCount;
                expected.push(key({ ...v.enemy, invisible }));
            }
        }
    }
    assert.equal(draws, start, 'forecast drew randomness');
    if (goldens.has(wave)) assert.equal(ui.scalePreviewEnemy(boss, wave).hp, goldens.get(wave));
    if (wave === 100) {
        assert.equal(expected.length, 1);
        assert.equal(ui.scalePreviewEnemy(boss, wave).hp, Math.floor(boss.hp * 1.38) * 2);
        main.area = { waveNumber: 100, inChallenge: false, waves: { ...waves } };
        assert.equal(ui.scalePreviewEnemy(boss, wave).hp, boss.hp);
        assert.equal(ui.getWaveForecast().length, 2);
        main.area = area;
    }
    const result = spawn(area);
    actors += result.actors.length;
    assert.deepEqual(Array.from(result.actors, actor => key(actor.enemy)).sort(), expected.sort(), 'wave ' + wave);
    if (baseline) {
        const prior = spawn(makeArea(baseline, wave));
        assert.deepEqual(JSON.parse(JSON.stringify(result)), JSON.parse(JSON.stringify(prior)), 'combat changed at ' + wave);
    }
}
main.area = makeArea(Area, 1000000);
const start = draws;
const forecast = ui.getWaveForecast();
assert.equal(forecast[0].count, 10000);
assert.equal(forecast.slice(1).reduce((sum, group) => sum + group.count, 0), 100);
assert.ok(forecast.every(g => Number.isFinite(g.variants[0].enemy.hp)));
assert.equal(main.area.enemies.length, 0);
assert.equal(draws, start);
assert.equal(JSON.stringify(waves), original);
console.log('PASS', cases.length, 'waves,', actors, 'actors, million-wave arithmetic, checkpoints and zero forecast draws');
