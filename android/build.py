"""Build a local offline APK from a private, already patched Windows extraction."""
from pathlib import Path
import argparse
import os
import secrets
import shutil
import subprocess
import tempfile
import zipfile
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent / 'windows/mods/lib'))
from league_build import protect, manifest as script_list
SDK = Path(os.environ.get('ANDROID_HOME', Path.home() / 'AppData/Local/Android/Sdk'))
TOOLS = SDK / 'build-tools/35.0.0'
PLATFORM = SDK / 'platforms/android-35/android.jar'


def patch(path, source, test, vanilla=False):
    def replace(old, new):
        nonlocal source
        if source.count(old) != 1:
            raise RuntimeError(f'{path}: expected one occurrence of {old!r}')
        source = source.replace(old, new)

    def section(start, end, body):
        i = source.index(start)
        replace(source[i:source.index(end, i + len(start))], body)

    if vanilla and path not in ('src/js/game/Init.js', 'src/js/game/scenes/MenuScene.js', 'index.html'):
        return source
    if path == 'src/js/game/component/Pokemon.js':
        source = "import { approach, towerCooldown, towerPower, towerRange } from '/progression.js';\n" + source
        section('const speed100 = baseSpeed', 'return Math.max(minSpeed, Math.floor(asymptoticSpeed));', '')
        replace('return Math.max(minSpeed, Math.floor(asymptoticSpeed));',
                'return towerCooldown(baseSpeed + scale * 100, level, isAOE, this.attackType);')
        section('const periods = (level - 100) / 100;', 'return 100 - remainingGap;', '')
        replace('return 100 - remainingGap;', 'return critAt100 + (100 - critAt100) * approach(level - 100, 145);')
        section('const scaleFactor = isAOE ?', 'return Math.floor(range100 * rangeMultiplier);', '')
        replace('return Math.floor(range100 * rangeMultiplier);', 'return towerRange(range100, level, isAOE);')
        for species, level, count in (('specie', 'lvl', 1), ('specie', 'level', 2), ('adn', 'level', 1)):
            power = 'this.' + species + '.power'
            old = f'this.power = Math.floor({power}.base + ({power}.scale * {level}));'
            if source.count(old) != count:
                raise ValueError('Unexpected level power formula')
            source = source.replace(old, f'this.power = towerPower({power}.base, {power}.scale, {level});')
        replace('let i = 0; i < excessLevels; i++', 'let i = 0; i < excessLevels && baseCost < 1e9; i++')
        replace('let j = 0; j < excessLevels; j++', 'let j = 0; j < excessLevels && levelCost < 1e9; j++')
    if path == 'src/js/game/scenes/PokemonScene.js':
        source = "import { towerPower } from '/progression.js';\n" + source
        replace('const newPower = Math.floor(specie.power.base + (specie.power.scale * newLevel));',
                'const newPower = towerPower(specie.power.base, specie.power.scale, newLevel);')
        section('calculatePreviewSpeed(base, scale, level, isAOE = false) {', 'updateStatsChanges() {',
                '''calculatePreviewSpeed(...args) { return this.pokemon.calculateAsymptoticSpeed(...args); }
    calculatePreviewRange(...args) { return this.pokemon.calculateEndlessRange(...args); }
    calculatePreviewCrit(...args) { return this.pokemon.calculateEndlessCrit(...args); }

    ''')
        replace('const powerGains = Math.round(powerAfterFlats - basePower) + powerInalterable;',
                '''const live = this.main.area.towers.find(t => t.pokemon === this.pokemon);
        const powerGains = live?.limitedRate ? live.power - basePower : Math.round(powerAfterFlats - basePower) + powerInalterable;''')
        replace('const speedGains = Math.round(speedAfterFlats - baseSpeed);',
                'const speedGains = Math.round((live?.limitedRate ? live.speed : speedAfterFlats) - baseSpeed);')
    if path == 'src/js/game/core/Area.js':
        source = ("import { logTail, packSize, allocateCounts, spawnDistance, startFormation,"
                  " tickFormation } from '/progression.js';\n" + source)
        replace('return 900 + (wavesPast100 - 900) / 2;', 'return logTail(900 + (wavesPast100 - 900) / 2, 4900);')
        section('const linearCount = Math.floor(20 +', 'const seed = wave * 12345;',
                'const totalEnemyCount = packSize(wavesPast100);\n        ')
        section('const totalInverse = inverseHp.reduce', 'let totalBaseHp = 0;',
                'const enemyCounts = allocateCounts(inverseHp, totalEnemyCount);\n        ')
        section('const stackSize = Math.min(3,', 'const waypointEnemy = this.waypoints[Math.floor(lane', '')
        section('const slotIndex = Math.floor(i / stackSize)', 'const travelOffset = xOffset + 50;',
                '''const xOffset = spawnDistance(i, wavesPast100);
            const yJitter = ((i % 3) - 1) * 2;
            ''')
        replace('xOffset: xOffset,', 'yJitter, xOffset,')
        replace('this._spawnElapsed += deltaMs;', '''if (this._spawnQueue[0].boss) {
            return tickFormation(this, this._spawnQueue[0], deltaMs, Enemy);
        }
        this._spawnElapsed += deltaMs;''')
        replace('new Enemy(next.x, next.y, next.enemy, next.waypoints, this.main, this.main.game.ctx)',
                'new Enemy(pos.x, pos.y, next.enemy, next.waypoints, this.main, this.main.game.ctx)')
        replace('this._spawnQueue.shift();', '''this._spawnQueue.shift();
                const remaining = Math.max(0, next.xOffset + 50 - distanceTraveled);
                const pos = this.getSpawnPosition(next.waypoints, remaining, next.yJitter);''')
        replace('const bossCount = Math.floor(waveNum / 100);',
                'const bossCount = Math.floor(waveNum / 100);\n        const weightWave = logTail(waveNum, 10000);')
        replace('let hpMult = 1 + 0.02 * Math.floor((waveNum - 1) / 5);',
                'let hpMult = 1 + 0.02 * Math.floor((weightWave - 1) / 5);')
        replace('1 / Math.pow(bossCount, 2 / 3)', '1 / Math.pow(weightWave / 100, 2 / 3)')
        replace('const bossSpacing = Math.max(80, 150 - Math.floor(wave / 10));',
                '''if (bossCount + escorts.reduce((sum, g) => sum + g.count, 0) > 600) {
            return startFormation(this, boss, escorts, waypointEnemy, Enemy);
        }
        const bossSpacing = Math.max(80, 150 - Math.floor(wave / 10));''')
    if path == 'src/js/game/Game.js':
        source = "import { advancePlain, inRange, indexPassives, prepareMovement, drawLabels } from '/crowd.js';\n" + source
        # Use vsync, with at most one outstanding callback even after repeated resume events.
        section('const workerCode =', 'this.setEvents();', '''let frame = 0;
        const tick = time => {
            frame = requestAnimationFrame(tick);
            this.animate(time);
        };
        this.gameWorker = {
            terminate() { cancelAnimationFrame(frame); frame = 0; },
            postMessage(message) {
                if (message === 'stop') this.terminate();
                else if (!frame) frame = requestAnimationFrame(tick);
            }
        };
        this.gameWorker.postMessage('start');
        ''')
        section('if (delta < this.frameDuration)', '\n\t    }', '''this.lastTime = time;
            delta = Math.max(0, delta);
            if ((this.stepBudget || 0) + delta * this.speedFactor / this.frameDuration < 0.9999) {
                this.stepBudget = (this.stepBudget || 0) + delta * this.speedFactor / this.frameDuration;
                return;
            }''')
        # Exactly ten 60 Hz substeps at 10x on a 60 Hz display. Bound catch-up on long frames.
        replace('const safeDelta = Math.min(scaledDelta, 150);',
                '''this.stepBudget = Math.min(20, (this.stepBudget || 0) + scaledDelta / this.frameDuration);
        const steps = Math.max(0, Math.floor(this.stepBudget + 0.0001));
        this.stepBudget -= steps;
        const safeDelta = this.stopped ? 0 : steps * this.frameDuration;''')
        replace('Math.max(1, Math.ceil(safeDelta / MAX_STEP))', 'Math.max(1, steps)')
        # Read DOM dimensions once per frame. Repeated canvas property lookups
        # inside each projectile microstep cross the JS/browser boundary.
        replace('const MAX_STEP = 1000 / 60;',
                'this.frameBounds = {width: this.canvas.width, height: this.canvas.height};')
        replace('if (this.main.area.enemies.indexOf(enemy) === -1) continue;',
                'if (this.main.area.enemies[i] !== enemy && !this.main.area.enemies.includes(enemy)) continue;')
        replace('this.main.UI.updateDamageDealt();',
                'if (this.main.UI.damageDealtDisplay) this.main.UI.updateDamageDealt();')
        section('if (this.main.showDamage) {', 'if (this.ranges) {',
                'if (this.main.showDamage) drawLabels(this.main.area.enemies);\n        ')
        if test:
            replace('const stepDelta = safeDelta / numSteps;',
                    '''const stepDelta = safeDelta / numSteps; this.measuredMs = (this.measuredMs || 0) + safeDelta;
        const t0 = performance.now();''')
            replace('this.main.area.placementTiles.forEach(tile => tile.update(this.mouse));',
                    '''this.cpu = (this.cpu || 0) + performance.now() - t0;
        this.main.area.placementTiles.forEach(tile => tile.update(this.mouse));''')
        replace('this.syncDoubleTeamClones();', '''this.syncDoubleTeamClones();
            const field = this.main.area;
            prepareMovement(field);
            if (isLastStep) {
                field.drawnBars = new Set();
                field.crowdImages = new Map();
                field.drawnSprites = new Map();
                field.hasNotes = field.towers.some(t => t.ability?.id === 'rhythmChange') || !!field.doubleTeamClones.length;
            }''')
        replace('enemy.update(stepDelta, isLastStep);', '''if (advancePlain(enemy, stepDelta, isLastStep)) continue;
                enemy.update(stepDelta, isLastStep);''')
        replace('const hasOrbitalProjectiles =', 'indexPassives(area);\n            const hasOrbitalProjectiles =')
        replace("if (this.main.area && typeof this.main.area.updateSpikeZones === 'function')",
                "area.hitSources = null;\n            if (this.main.area && typeof this.main.area.updateSpikeZones === 'function')")
        section('enemiesInRange = this.main.area.enemies.filter(enemy => {', 'tower._skipDraw = !isLastStep;',
                '''enemiesInRange = inRange(this, tower);
                }
                ''')
    if path == 'src/js/game/component/Tower.js':
        source = "import { tuneAttack } from '/progression.js';\n" + source
        replace('this.power += this.dischargeRelayMegaPowerBonus;',
                'this.power += this.dischargeRelayMegaPowerBonus;\n        tuneAttack(this);')
        section_last = source.index('    recalculatePower() {')
        end = source.rindex('this.updateBlueFlareOrbitalRange();', 0, section_last)
        source = source[:end] + 'tuneAttack(this);\n        ' + source[end:]
        # Do not bank thousands of missed attacks during idle time. An eligible
        # target can still be hit immediately on entering range.
        replace('this.attackCooldown -= simDelta * (this.dauntlessShieldBuffTimer > 0 ? 2 : 1);',
                '''if (!enemiesInRange?.length && this.attackCooldown < 0) this.attackCooldown = 0;
        this.attackCooldown -= simDelta * (this.dauntlessShieldBuffTimer > 0 ? 2 : 1);''')
        if test:
            source = source.replace('tuneAttack(this);', 'if (!this.unlimitedTest) tuneAttack(this);')
        replace('if (this.statsRecalcTimer <= 0) {', '''if (this.statsRecalcTimer <= 0) {
            const pulse = this.pokemon.attackType === 'area';
            if (pulse) this.areaTargets = enemiesInRange.length;
            const oldSpeed = this.speed;''')
        replace('else this.recalculatePower();\n            this.statsRecalcTimer = 100;',
                '''else this.recalculatePower();
            if (pulse && oldSpeed > 0 && this.attackCooldown > 0 && this.speed !== oldSpeed) {
                this.attackCooldown *= this.speed / oldSpeed;
            }
            this.statsRecalcTimer = 100;''')
        source = "import { volleySize, splitVolley } from '/crowd.js';\n" + source
        replace('let soundActivated = false;\n                const firedMeloettaVolley',
                'let volley = 1;\n                let soundActivated = false;\n                const firedMeloettaVolley')
        # Pulse animation still advances every step, but only draw on the visible step.
        pulse = source.index('if (this.pulse.active) {', source.index('let areaAttacksThisFrame = 0;'))
        start = source.index('this.ctx.beginPath();', pulse)
        end = source.index('this.pulse.radius +=', start)
        source = source[:start] + 'if (shouldDraw) {\n' + source[start:end] + '}\n                ' + source[end:]
        replace('this.projectiles.push(proj);\n                        }\n                    }  \n                });',
                '''if (firstOnly && maxShots === 1 && this.projectile.sprite) {
                                volley = volleySize(this, proj, attackSpeed, 50 - shotsThisFrame);
                                proj.volleySize = volley;
                            }
                            this.projectiles.push(proj);
                        }
                    }
                });''')
        replace('shotsThisFrame++;', '''for (let i = 1; i < volley; i++) this.attackCooldown += attackSpeed;
                shotsThisFrame += volley;''')
        for name in ('p', 'projectile'):
            marker = f'const {name} = this.projectiles[i];'
            replace(marker, 'i = splitVolley(this.projectiles, i);\n            ' + marker)
            deleted = f'if ({name}.markedForDeletion) this.projectiles.splice(i, 1);'
            replace(deleted, deleted + f'\n            else if ({name}.retryVolley) {{ {name}.retryVolley = false; i++; }}')
        section('let validEnemies = (enemiesInRange || []).slice();', "if (this.ability.id == 'teleport' && validEnemies",
                '''const reveal = this.revealInvisible || this.targetMode === 'invisible';
        const validEnemies = [];
        for (const e of enemiesInRange || []) {
            if (!e.invulnerable && (reveal || !e.invisible)) validEnemies.push(e);
        }
        ''')
        replace('let desiredTarget = null;\n\n        if (this.targetMode', '''let desiredTarget = null;
        const firstOnly = this.targetMode === 'first' && !this.pokemon?.item;
        if (firstOnly) {
            for (const e of validEnemies) {
                if (!desiredTarget || (e.distanceTraveled || 0) > (desiredTarget.distanceTraveled || 0)) desiredTarget = e;
            }
        } else if (this.targetMode''')
        replace('const orderedAll = this.getOrderedEnemies(validEnemies);',
                '''const orderedAll = firstOnly && maxShots === 1 && validEnemies.includes(this.target)
                && !['anchorShot','signalBeam','cryogenicCannon'].includes(this.ability?.id)
                ? [this.target] : this.getOrderedEnemies(validEnemies);''')
    if path == 'src/js/file/audio.js':
        replace('track.play();', """track.play().catch(error => {
        if (error.name !== 'AbortError') console.warn(error.message);
    });""")
        replace('if (!s) return;', '''if (!s) return;
    if (origin === 'effect') {
        const now = performance.now();
        if (now - s.lastPlay < 60) return;
        s.lastPlay = now;
    }''')
    if path == 'src/js/utils/Sprite.js':
        source = "import { Coordinates } from '/crowd.js';\n" + source
        replace('this.position = { x, y };', 'this.position = new Coordinates(x,y);')
        replace('export class Sprite {', 'const shots = new Map();\nexport class Sprite {')
        replace('direction = 0, hold = 5)', 'direction = 0, hold = 5, reuse = false)')
        replace('this.sprite = new Image();\n\t\tthis.sprite.src = sprite;', '''this.sprite = reuse && shots.get(sprite) || new Image();
        if (reuse) shots.set(sprite, this.sprite);
        if (!this.sprite.src) this.sprite.src = sprite;''')
        replace('this.loaded = false;\n\t\tthis.sprite.onload = () => {', '''this.loaded = false;
        if (reuse && this.sprite.naturalWidth) { this.loaded = true; return; }
        const loaded = () => {''')
        replace('\t\tthis.sprite.src = sprite;', '''if (reuse) this.sprite.addEventListener('load', loaded, {once:true});
        else this.sprite.onload = loaded;''')
    if path == 'src/js/game/component/Projectile.js':
        source = "import { Coordinates, sources, hitVolley, canRepeat, repeatHit } from '/crowd.js';\n" + source
        replace('    processImpact() {', '''    processImpact() {
        if (this.repeatAmount > 0) {
            if (repeatHit(this, this.repeatAmount)) return;
            this.repeatAmount = 0;
        }
        const eligible = this.volleySize > 1 && canRepeat(this);
        const armored = eligible && this.enemy.armor > 0;
        if (eligible) this.enemy.lastPhysicalCritical = 0;
        const result = this.resolveImpact();
        if (eligible && this.enemy.hp > 0 && !this.enemy.dying && !this.enemy.invisible &&
            armored === (this.enemy.armor > 0) && this.enemy.lastPhysicalCritical > 0) {
            this.repeatAmount = this.enemy.lastPhysicalCritical;
        }
        return result;
    }

    resolveImpact() {''')
        if test:
            replace('    processImpact() {', '''    processImpact() {
        this.tower.main.game.impacts++;
        if (this.repeatAmount > 0) this.tower.main.game.repeats++;''')
        replace('const criticalAuraActive = (this.tower?.main?.area?.enemies || []).some(',
                "const criticalAuraActive = sources(this.tower?.main?.area, 'criticalAura').some(")
        replace('const c = this.tower.main.game.canvas;',
                'const c = this.tower.main.game.frameBounds || this.tower.main.game.canvas;')
        replace('const totalDx = vx * secs;', '''const originX = this.position.x, originY = this.position.y;
        const oldCenter = this.volleySize > 1 ? this.center : null;
        const totalDx = vx * secs;''')
        # Keep the hot flight loop small. Substeps still test every collision
        # in the same order, with just one set of position writes per flight.
        replace('const angle = Math.atan2(\n            this.enemy.center.y - (this.center?.y',
                '''return this.advanceHoming(simDelta, secs, shouldDraw);
    }

    advanceHoming(simDelta, secs, shouldDraw) {
        const angle = Math.atan2(
            this.enemy.center.y - (this.center?.y''')
        section('const stepSize = Math.max(2, hitRadius * 0.5);\n\n        const steps = Math.max(1, Math.ceil(moveDist / stepSize));',
                'if (!collided && !this.impacting && shouldDraw)', '''const steps = Math.max(1, Math.ceil(moveDist / Math.max(2, hitRadius * .5)));
        const sx = totalDx / steps, sy = totalDy / steps;
        const w = (this.width || 0) / 2, h = (this.height || 0) / 2;
        const target = this.enemy.center;
        let x = originX, y = originY, collided = false;
        for (let s = 0; s < steps; s++) {
            x += sx;
            y += sy;
            const dx = target.x - (x + w), dy = target.y - (y + h);
            if (dx * dx + dy * dy < hitRadius * hitRadius) {
                collided = true;
                break;
            }
        }
        this.position.x = x;
        this.position.y = y;
        if (!this.center || oldCenter) this.center = new Coordinates(x+w,y+h);
        else { this.center.x = x+w; this.center.y = y+h; }
        if (collided) {
            if (this.volleySize > 1) hitVolley(this, originX, originY, oldCenter, this.age - simDelta);
            else this.processImpact();
        }
        ''')
        section('if (!collided) {\n            if (this.ctx && this.ctx.canvas)',
                '    draw() {', '''if (!collided) {
            const bounds = this.tower?.main?.game?.frameBounds || this.ctx?.canvas;
            if (bounds && (this.position.x < -50 || this.position.x > bounds.width + 50 ||
                this.position.y < -50 || this.position.y > bounds.height + 50)) this.markedForDeletion = true;
        }
    }

''')
        replace('isCritical,\n            new Set(),\n            this.tower.pokemon,',
                'isCritical,\n            null,\n            this.tower.pokemon,')
        replace('this.ctx.shadowBlur = 5;', 'this.ctx.shadowBlur = 0;')
        replace('if (!this.loaded) return;\n\n        this.ctx.save();\n        this.ctx.globalAlpha *= this.tower',
                '''if (!this.loaded) return;
        if (!this.velocity.x && !this.velocity.y && this.tower?.getEffectOpacity?.('projectiles') === 1) {
            const f = this.frames, w = this.width, h = this.height;
            this.ctx.drawImage(this.sprite, w*f.current, h*f.direction, w, h, this.position.x, this.position.y, w, h);
            if (++f.elapsed % f.hold === 0) f.current = (f.current + 1) % f.max;
            return;
        }
        this.ctx.save();
        this.ctx.globalAlpha *= this.tower''')
        replace('projectile.sprite.image, projectile.sprite.frames);',
                "projectile.sprite.image, projectile.sprite.frames, 1, 0, 5, tower?.pokemon?.ability?.id !== 'trickOrTreat');")
    if path == 'src/js/game/component/Enemy.js':
        replace('alreadyCursed = new Set()', 'alreadyCursed = null')
        replace('!alreadyCursed.has(this)', '!(alreadyCursed ??= new Set()).has(this)')
        source = "import { Coordinates, drawPlain, sources } from '/crowd.js';\n" + source
        section('this.center = {', 'this.enemy = enemy;', '''this.center = new Coordinates(
            this.position.x + this.width / 2, this.position.y + this.height / 2);
        ''')
        replace('let armorDamage = amount;', """let armorDamage = amount;
        if (isCritical && source === 'physical') this.lastPhysicalCritical = amount;""")
        replace('const absorber = this.main.area.enemies.find(',
                "const absorber = sources(this.main.area, 'stanceChange').find(")
        replace('if (isCritical && this.main.area.enemies.some(',
                "if (isCritical && sources(this.main.area, 'criticalAura').some(")
        replace('if (shouldDraw && !this._skipDraw) {', '''if (shouldDraw && !this._skipDraw &&
            !(this.main.area.enemies.length >= 80 && this.main.area.drawnBars && drawPlain(this, this.main.area.drawnBars))) {''')
        replace('if (this.main.area.enemies.some(e =>', 'if ((this.main.area.tailWindSources || this.main.area.enemies).some(e =>')
        replace('const blizzardTower = this.main.area.towers.find(t =>',
                'const blizzardTower = (this.main.area.blizzardSources || this.main.area.towers).find(t =>')
        replace('const minSpacing = 12;', '''if (this.main.area.enemies.length >= 80) this.floatingTexts.length = 0;
        else if (this.floatingTexts.length >= 10) this.floatingTexts.splice(0, this.floatingTexts.length - 9);
        const minSpacing = 12;''')
        # Keep sprite and status animation. Use solid bars on crowded waves with numbers off.
        replace("this.ctx.fillStyle = '#222';\n\t\tthis.ctx.beginPath();\n\t\tthis.ctx.roundRect(barX, barY, barWidth, barHeight, 3);", '''if (this.main.area.enemies.length >= 80 && !this.main.displayHealth && !this.headSurpriseActive) {
            const x = Math.round(cx) - 20, y = Math.round(this.position.y) - 10;
            const hp = Math.max(0, this.hp / this.hpMax);
            this.ctx.fillStyle = '#182131';
            this.ctx.fillRect(x, y, 40, this.armorMax ? 7 : 4);
            this.ctx.fillStyle = hp > .5 ? '#00e667' : hp > .25 ? '#ffdd22' : '#ff3434';
            this.ctx.fillRect(x, y, 40 * hp, 3);
            if (this.armorMax) {
                this.ctx.fillStyle = '#6cf';
                this.ctx.fillRect(x, y + 4, 40 * Math.max(0, this.armor / this.armorMax), 2);
            }
        } else {
        this.ctx.fillStyle = '#222';\n        this.ctx.beginPath();\n        this.ctx.roundRect(barX, barY, barWidth, barHeight, 3);''')
        replace('if (this.headSurpriseActive) {\n            this.ctx.save();',
                '}\n        if (this.headSurpriseActive) {\n            this.ctx.save();')
    if path == 'src/js/game/core/Player.js':
        replace('this.gold = Number.isFinite(loadedGold)', 'this.camp = playerData.camp;\n        this.gold = Number.isFinite(loadedGold)')
        replace('gold: this.gold,', 'gold: this.gold,\n            camp: this.camp,')
    if path == 'src/js/game/scenes/NewGameScene.js':
        replace('this.main.tutorialScene.open();', 'this.main.startCamp?.();\n        this.main.tutorialScene.open();')
    if path == 'src/js/game/Init.js':
        # Avoid thousands of concurrent WebView asset requests at boot.
        replace('this.preloadAssets(assets,', 'this.preloadAssets({images: assets.images.slice(0, 40)},')
        source = "import { createLeague } from '/league.js';\n" + source
        if vanilla:
            source = "import { mountRecords } from '/records.js';\n" + source
            setup = "m.league = createLeague('vanilla-rp-182',m); mountRecords(m,'classic');"
        else:
            source = "import { mountCamp } from '/camp-ui.js';\n" + source
            setup = "m.league = createLeague('infinite-rp-182',m); mountCamp(m);"
        harness = " import('/stress.js').then(t => t.run(m)).catch(e => console.error(e.stack));" if test else ""
        replace('    new Main(this.data.save);', '    const m = new Main(this.data.save); ' + setup + harness)
    if path == 'src/js/game/scenes/MenuScene.js':
        replace('this.main.data = this.newData;', "this.main.data = this.newData;\n                window.dispatchEvent(new Event('pocketimport'));")
        section('const blob = new Blob([this.code]', 'URL.revokeObjectURL(url);', '')
        replace('URL.revokeObjectURL(url);', 'Pocket.exportSave(this.code);')
    if path == 'index.html':
        replace('type="image/x-icon" href="./src/assets/icon.ico"', 'type="image/png" href="./src/assets/icon.png"')
        replace('<script type="module"', '''<script>
        window.electronAPI = {toggleFullscreen() {}};
        window.addEventListener('error', e => console.error(e.error?.stack || e.message));
        window.addEventListener('unhandledrejection', e => console.error(e.reason?.stack || e.reason));
        </script>
        <script type="module"''')
    return source


def build(base, output, test, work, seconds=15, sweep=False, vanilla=False):
    def run(*cmd):
        subprocess.run([str(c) for c in cmd], cwd=work, check=True)

    if not (base / 'src/js/game/core/Area.js').is_file():
        raise ValueError('Expected the extracted runtime with src/js/game')
    manifest = (HERE / 'AndroidManifest.xml').read_text()
    if vanilla:
        if test or 'spawnEndlessWave' in (base/'src/js/game/core/Area.js').read_text('utf8'):
            raise ValueError('Vanilla needs the clean game runtime and no stress harness')
        manifest = manifest.replace('package="dev.local.pathinfinite"', 'package="dev.local.pathvanilla"')
        manifest = manifest.replace('android:label="INFINITE"', 'android:label="Path Vanilla"')
    if test:
        manifest = manifest.replace('package="dev.local.pathinfinite"', 'package="dev.local.pathinfinite.test"')
        manifest = manifest.replace('android:label="INFINITE"', 'android:label="INFINITE Test"')
    (work / 'AndroidManifest.xml').write_text(manifest)
    (work / 'res/drawable').mkdir(parents=True)
    shutil.copyfile(base / 'src/assets/icon.png', work / 'res/drawable/icon.png')
    run(TOOLS / 'aapt2.exe', 'compile', '--dir', 'res', '-o', 'resources.zip')
    run(TOOLS / 'aapt2.exe', 'link', '-I', PLATFORM, '--manifest', 'AndroidManifest.xml',
        '-o', 'base.apk', 'resources.zip')
    (work / 'classes').mkdir()
    run('javac', '--release', '11', '-classpath', PLATFORM, '-d', 'classes', HERE / 'MainActivity.java')
    run(TOOLS / 'd8.bat', '--lib', PLATFORM, '--min-api', '30', *work.glob('classes/**/*.class'))
    with zipfile.ZipFile(work / 'base.apk', 'a', compression=zipfile.ZIP_DEFLATED, compresslevel=1) as apk:
        apk.write(work / 'classes.dex', 'classes.dex')
        if not vanilla:
            for asset in ('crowd.js', 'progression.js', 'camp.js', 'camp-ui.js'):
                apk.writestr('assets/' + asset, protect(asset,(HERE/asset).read_text('utf8')))
        apk.write(HERE.parent / 'windows/mods/patches/Ranked.js', 'assets/ranked.js')
        apk.write(HERE.parent / 'windows/mods/patches/League.js', 'assets/league.js')
        apk.write(HERE.parent / 'windows/mods/patches/Records.js', 'assets/records.js')
        if test:
            mode = f'const seconds = {seconds}, sweep = {str(sweep).lower()};\n'
            apk.writestr('assets/stress.js', mode + (HERE / 'stress.js').read_text('utf8'))
        for file in [base/'index.html', base/'styles.css', *sorted((base/'src').rglob('*'))]:
            if file.is_dir() or file.suffix in ['.icns', '.ico'] or file.name.startswith('.'):
                continue
            relative = file.relative_to(base).as_posix()
            if relative == 'src/generate-assets-list.js':
                continue
            if file.suffix.lower() not in {'.html', '.js', '.css', '.ttf', '.wav', '.png', '.mp3'} and relative != 'src/assets/assets.json':
                raise ValueError(f'Unexpected runtime asset: {relative}')
            name = 'assets/' + relative
            if file.suffix in ['.html', '.js']:
                apk.writestr(name, protect(relative,patch(relative, file.read_text(encoding='utf8'), test, vanilla)))
            elif file.suffix in ['.png', '.mp3']:
                apk.write(file, name, compress_type=zipfile.ZIP_STORED)
            else:
                apk.write(file, name)
        apk.writestr('assets/rank-list.json',script_list(n[7:] for n in apk.namelist() if n.startswith('assets/')))
    run(TOOLS / 'zipalign.exe', '-f', '4', 'base.apk', 'aligned.apk')
    # Keep the private signing key outside the project and APK.
    keys = Path.home() / '.android/path-infinite-local'
    keys.mkdir(exist_ok=True, parents=True)
    key, password = keys / 'android.p12', keys / 'password'
    if not key.exists():
        if not password.exists():
            password.write_text(secrets.token_hex(24), encoding='ascii')
        run('keytool', '-genkeypair', '-storetype', 'PKCS12', '-keystore', key,
            '-storepass:file', password, '-alias', 'local', '-keyalg', 'RSA',
            '-keysize', 3072, '-validity', '10000', '-dname', 'CN=INFINITE Local')
    output.parent.mkdir(parents=True, exist_ok=True)
    run(TOOLS / 'apksigner.bat', 'sign', '--ks', key, '--ks-pass', 'file:' + str(password),
        '--v4-signing-enabled', 'false', '--out', output, 'aligned.apk')
    run(TOOLS / 'apksigner.bat', 'verify', '--verbose', output)
    print(output, output.stat().st_size)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('runtime', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--test', action='store_true')
    parser.add_argument('--vanilla', action='store_true', help='Board-only APK from a clean 1.8.2 runtime')
    parser.add_argument('--sweep', action='store_true', help='Test a range of attack rates')
    parser.add_argument('--seconds', type=int, default=15, help='Duration of the 10x maximum-rate phase (test only)')
    args = parser.parse_args()
    if not 1 <= args.seconds <= 240:
        parser.error('Test duration must be 1 to 240 seconds')
    with tempfile.TemporaryDirectory(prefix='infinite-') as temp:
        build(args.runtime.resolve(), args.output.resolve(), args.test, Path(temp), args.seconds, args.sweep, args.vanilla)
