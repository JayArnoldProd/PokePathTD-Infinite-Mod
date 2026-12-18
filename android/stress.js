// Test APK only. Synthetic roster and closed lane, no save import or reward generation.
import { Pokemon } from './src/js/game/component/Pokemon.js';
import { Enemy } from './src/js/game/component/Enemy.js';
import { pokemonData } from './src/js/game/data/pokemonData.js';
import { enemyData } from './src/js/game/data/enemyData.js';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));

export async function run(m) {
    const a = m.area, g = m.game;
    console.log('TEST startup');
    if (m.newGameScene.isOpen) m.newGameScene.close();
    if (m.tutorialScene.isOpen) m.tutorialScene.close();
    m.team.pokemon = [];
    m.player.teamSlots = 10;
    a.loadArea(0, 1);
    a.autoWave = false;
    g.stopped = false;
    for (let i = 0; i < 10; i++) {
        const unit = new Pokemon(pokemonData.rattata, 100, 'first', m);
        const tile = a.placementTiles.find(t => unit.tiles.includes(t.land) && !t.tower);
        if (!tile) throw Error('No placement for tower ' + i);
        m.team.pokemon.push(unit);
        g.deployingUnit = unit;
        g.moveUnitToTile(tile, true);
    }
    a.waveNumber = 10001;
    a.endlessMode = true;
    m.UI.update();
    const route = Array.from({length: 500}, (_,i) => ({x: [150,570,570,150][i%4], y: [110,110,375,375][i%4]}));
    const mobs = Array.from({length:600}, (_,i) => new Enemy(160 + i%40*10, 110 + Math.floor(i/40)*15,
        {...enemyData.rattata, hp: 1e12, armor: 1e10, speed: 1}, route, m, g.ctx));
    await wait(1000);
    if (a.towers.length !== 10 || !mobs.every(e => e.loaded)) throw Error('Incomplete fixture ' + a.towers.length);
    let shots = 0;
    for (const tower of a.towers) {
        tower.pokemon.range = tower.range = 1200;
        tower.pokemon.rangeType = 'circle';
        tower.pokemon.speed = tower.speed = 50;
        tower.attackCooldown = 0;
        tower.projectiles.push = function (...items) {
            for (const p of items) shots += p.volleySize || 1;
            return Array.prototype.push.apply(this, items);
        };
    }
    a.waveActive = true;
    g.resume();
    g.impacts = g.repeats = 0;
    async function measure(input, duration, limited = false) {
        a.enemies = mobs;
        g.speedFactor = 10;
        for (const t of a.towers) {
            t.unlimitedTest = !limited;
            t.pokemon.speed = input;
            t.recalculatePower();
            t.attackCooldown = 0;
        }
        const cooldown = a.towers[0].speed;
        if (limited && a.towers.some(t => !t.limitedRate || t.power <= t.basePower)) throw Error('Rate conversion inactive');
        await wait(3500);
        const times = [], windows = [];
        const start = await nextFrame(), sim = g.measuredMs, initial = shots, cpu = g.cpu;
        const impacts = g.impacts, repeats = g.repeats;
        let time = start, mark = start, frames = 0, lastSim = sim;
        while (time - start < duration) {
            const next = await nextFrame();
            times.push(next - time);
            time = next;
            if (time - mark >= 1000) {
                const fps = (times.length - frames) * 1000 / (time - mark);
                windows.push(fps);
                if (windows.length % 5 === 0) console.log('TEST interval ' + JSON.stringify({
                    cooldown, seconds: (time-start)/1000, fps, speed: (g.measuredMs-lastSim)/(time-mark),
                    actors:a.enemies.length, shots:shots-initial, impacts:g.impacts-impacts
                }));
                lastSim = g.measuredMs;
                frames = times.length;
                mark = time;
            }
        }
        times.sort((a,b) => a-b);
        const expected = (g.measuredMs-sim) * 10 * Math.min(3, 1/cooldown);
        if (a.towers.length !== 10 || a.towers.some(t => t.speed !== cooldown) || Math.abs(shots-initial-expected) > 11 ||
            a.enemies.length !== 600 || g.impacts === impacts) throw Error('Invalid stress fixture ' + (shots-initial) + '/' + expected);
        console.log('TEST result ' + JSON.stringify({count:600, speed:10, fps: times.length * 1000/(time-start),
            worstSecond:Math.min(...windows), frames:times.length, p95:times[Math.floor(.95*times.length)],
            p99:times[Math.floor(.99*times.length)], worst:times.at(-1), longFrames:times.filter(t => t>25).length,
            simulation:(g.measuredMs-sim)/(time-start), seconds:(time-start)/1000, shots:shots-initial,
            impacts:g.impacts-impacts, repeats:g.repeats-repeats, actors:a.enemies.length, cpuMs:(g.cpu-cpu)/times.length,
            weather:a.weather, input, cooldown, limited, power:a.towers[0].power, damage:a.towers[0].pokemon.damageDealt}));
    }
    if (sweep) {
        for (const hz of [30, 35, 40, 45, 50]) await measure(1000/hz, seconds * 1000);
    } else {
        await measure(50, 5000);
        await measure(.01, seconds*1000, true);
    }
    g.gameWorker.terminate();
    console.log('TEST complete');
}
