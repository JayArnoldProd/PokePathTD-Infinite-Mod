// Mobile hot paths. Recheck target eligibility for every tower since a prior
// attack on this substep can change health, position, or invulnerability.
const singleShots = new Set(['focusEnergy', 'burn', 'stun', 'poison', 'slow', 'armorBreak']);
const simplePulses = new Set(['stunArea', 'armorBreak', 'vigilant', 'ambusher', 'poison', 'slow']);

// Start both fields as doubles. Sharing integer-only literal shapes with
// fractional positions repeatedly boxes numbers during movement in WebView.
export class Coordinates {
    constructor(x,y) {
        this.x = .5;
        this.y = .5;
        this.x = x;
        this.y = y;
    }
}

// Only used during the tower loop. Spawning a new actor invalidates the index.
export function indexPassives(area) {
    const index = { enemies: area.enemies, length: area.enemies.length, criticalAura: [], stanceChange: [], first: null };
    area.hasHidden = false;
    let best = -Infinity;
    for (const e of area.enemies) {
        if (e.invisible) area.hasHidden = true;
        if (e.passive?.id === 'criticalAura') index.criticalAura.push(e);
        if (e.passive?.id === 'stanceChange') index.stanceChange.push(e);
        if ((e.distanceTraveled || 0) > best) {
            best = e.distanceTraveled || 0;
            index.first = e;
        }
    }
    area.hitSources = index;
}

export function sources(area, id) {
    const index = area?.hitSources;
    if (index && index.enemies === area.enemies && index.length === area.enemies.length) return index[id];
    return area?.enemies || [];
}

export function inRange(game, tower) {
    const result = [];
    if (tower.pokemon.attackType === 'area' && tower.attackCooldown > 34 && tower.statsRecalcTimer > 17 &&
        tower.targetMode === 'area' && !tower.pokemon.item && simplePulses.has(tower.ability.id) &&
        !tower.dischargeRelayMegaAttackReady && tower.dischargeRelayMegaBonusWave === game.main.area.waveNumber) {
        return result;
    }
    const {width, height} = game.frameBounds || game.canvas;
    const circle = tower.pokemon.rangeType === 'circle' && tower.range >= 0;
    const squared = tower.range * tower.range;
    const first = circle && !game.main.area.hasHidden && tower.pokemon.attackType === 'single' && tower.targetMode === 'first' &&
        !tower.pokemon.item && singleShots.has(tower.ability.id);
    const a = game.main.area, index = a.hitSources;
    // Another ability can swap positions or knock a target back. In that
    // case, reselect from every enemy for the rest of this step.
    if (index && !first) index.first = null;
    if (first && index?.first && index.enemies === a.enemies && index.length === a.enemies.length) {
        const e = index.first;
        const dx = e.center.x - tower.center.x, dy = e.center.y - tower.center.y;
        if (e.hasEnteredCanvas && !e.dying && !e.invulnerable && !e.invisible && !e.passive &&
            e.waypointIndex + 1 < e.waypoints.length && e.center.x >= -48 && e.center.y >= -48 &&
            e.center.x <= width + 48 && e.center.y <= height + 48 && dx*dx + dy*dy <= squared) return [e];
    }
    let best = -Infinity;
    for (const e of game.main.area.enemies) {
        if (first && (e.distanceTraveled || 0) <= best) continue;
        if (!e.hasEnteredCanvas || e.dying) continue;
        const x = e.center.x, y = e.center.y;
        if (x < -48 || y < -48 || x > width + 48 || y > height + 48) continue;
        if (e.waypoints.length === e.waypointIndex + 1 &&
            (e.position.x < -e.width || e.position.x > width || e.position.y < -e.height || e.position.y > height)) continue;
        if (circle) {
            const dx = x - tower.center.x, dy = y - tower.center.y;
            if (dx * dx + dy * dy > squared) continue;
            if (first) {
                if (e.invulnerable || (e.invisible && !tower.revealInvisible)) continue;
                if (e.passive?.id === 'smokescreen' && e.smokescreenTimer > 0 && dx*dx + dy*dy > 16900) continue;
                best = e.distanceTraveled || 0;
                result[0] = e;
            } else result.push(e);
        } else if (game.isEnemyInRange(tower, e)) result.push(e);
    }
    return result;
}

// A burst can fire many identical projectiles from one tower in one substep.
// Only share the path when neither firing nor flight changes state per shot.
export function volleySize(tower, shot, cooldown, limit) {
    if (tower.attackCooldown + cooldown > 0 || !shot.loaded || tower.pokemon.item ||
        tower.targetMode !== 'first' || tower.pokemon.attackType !== 'single' ||
        !singleShots.has(tower.ability.id) || tower.ceaselessEdgeAttack || tower.isDoubleTeamClone ||
        !shot.enemy || shot.enemy.passive || shot.enemy.isSquishyToyTarget || shot.ricochetsLeft ||
        shot.spiral || shot.orbit || shot.bonemerang || shot.bleakwindStorm || shot.spiritShackleShot ||
        shot.fairySingularity || shot.musicNote || shot.chargeChain || shot.trickOrTreat) return 1;
    let size = 1, next = tower.attackCooldown + cooldown;
    while (size < limit && next <= 0) { size++; next += cooldown; }
    return size;
}

// Share identical motion. Use separate projectiles when targeting or effects can diverge.
export function splitVolley(list, index) {
    const shot = list[index];
    if (!(shot?.volleySize > 1)) return index;
    const e = shot.enemy;
    if (e && e.hp > 0 && !e.invisible && !e.dying && !e.passive && !shot.tower.pokemon.item &&
        singleShots.has(shot.tower.ability.id) && shot.tower.lightningRodCharge !== 10) return index;
    const extra = shot.volleySize - 1;
    shot.volleySize = 1;
    const copies = [];
    for (let i = 0; i < extra; i++) {
        const copy = Object.assign(Object.create(Object.getPrototypeOf(shot)), shot);
        for (const key of ['position','velocity','frames','center','pulse','extra']) {
            if (shot[key]) copy[key] = { ...shot[key] };
        }
        copies.push(copy);
    }
    list.splice(index, 0, ...copies);
    return index + extra;
}

// Cache only guaranteed, identical critical hits *within* an uninterrupted
// volley. The first hit always runs the full damage pipeline and records the
// post-modifier amount. Stop before armor breaks, a kill, or any special effect.
const specialDamage = new Set(['groudon', 'kyogre', 'tapuLele', 'volcanion', 'nihilego', 'shaymin']);
export function canRepeat(shot) {
    const t = shot.tower, p = t.pokemon, e = shot.enemy, a = t.main?.area;
    return t.ability?.id === 'focusEnergy' && p.ability?.id === 'focusEnergy' && !p.item &&
        a?.focusEnergyUsers[p.id] === 20 && shot.critical >= 0 && !t.teleportBuff && !t.carriedBy &&
        !e.passive && !e.invulnerable && !e.invisible && !e.isSquishyToyTarget && !e.dying &&
        !e.cursed && !e.stunned && !e.statusEffects.length && !e.enemy.isBoss && !specialDamage.has(e.enemy.id) &&
        sources(a, 'criticalAura').length === 0 && sources(a, 'stanceChange').length === 0;
}

// Preserve one critical roll, one item roll and each individual addition
// (including floating point rounding at very large HP). Only the first
// identical hit in a volley needs a floating damage label.
export function repeatHit(shot, amount) {
    const e = shot.enemy, a = e.main.area, p = shot.tower.pokemon;
    if (e.armor > 0) {
        if (e.armor <= amount) return false;
        e.armor -= amount;
    } else {
        if (e.hp <= amount) return false;
        e.hp -= amount;
    }
    Math.random();
    Math.random();
    a.totalDamageDealt += amount;
    a.totalTrueDamageDealt += amount;
    p.damageDealt += amount;
    p.trueDamageDealt += amount;
    p.stadistics.damage += amount;
    e.main.player.recordEnemyDamage(e.enemy.id, amount);
    shot.markedForDeletion = true;
    return true;
}

// Every roll and damage event still goes through processImpact. If an earlier
// hit kills the target, replay the unspent shots from their pre-move position.
export function hitVolley(shot, x, y, center, age) {
    while (shot.volleySize > 0) {
        shot.markedForDeletion = false;
        shot.processImpact();
        shot.volleySize--;
        if (shot.volleySize && (shot.enemy.hp <= 0 || shot.enemy.dying || shot.enemy.invisible)) {
            shot.position.x = x;
            shot.position.y = y;
            shot.center = center;
            shot.age = age;
            shot.markedForDeletion = false;
            shot.retryVolley = true;
            return;
        }
    }
}

export function prepareMovement(a) {
    const wind = [];
    for (const e of a.enemies) {
        if (e.passive?.id === 'tailWind') wind.push(e);
    }
    a.tailWindSources = wind;
    a.blizzardSources = a.towers.filter(t => t.ability?.id === 'blizzard');
    a.specialGround = !!(a.weather || wind.length || a.blizzardSources.length || a.spikeZones.length ||
        a.snowscapeZones.length || a.windTiles2D?.length || a.slowTiles2D?.length);
}

// For a plain enemy between turns there is no need to run the passive and
// effect handlers. Fall back before any turn, health tick or special movement.
export function advancePlain(e, dt, draw) {
    const a = e.main.area;
    if (a.specialGround || e.dying || e.passive || e.stunned || e.statusEffects.length ||
        e.spinRemaining || e.nobleRoarKnockback || e.telepathySwap || e.smokescreenTimer ||
        e.snowplowSlideRemaining || e.terravoltajeWave || e.headSurpriseActive || e.isRegeneratorReviving ||
        e.magmaStormBurst || !e.hasEnteredCanvas || !e.loaded || e.speed !== e.baseSpeed ||
        e.enemy.id === 'heatran' || e.waypointIndex + 1 >= e.waypoints.length ||
        e.regeneration && e.regenTimer + dt >= 1000) return false;
    const point = e.waypoints[e.waypointIndex];
    const dx = point.x - e.center.x, dy = point.y - e.center.y;
    const travel = e.speed * (dt / (1000/60));
    if (dx*dx + dy*dy <= travel*travel || travel <= 0) return false;
    if (draw && (a.enemies.length < 80 || !drawPlain(e, a.drawnBars))) return false;
    let x, y;
    if (dy === 0) {
        x = dx > 0 ? 1 : -1;
        y = dx > 0 ? 0 : Math.sin(Math.PI);
    } else if (dx === 0) {
        x = Math.cos(Math.PI / 2);
        y = dy > 0 ? 1 : -1;
    } else {
        const angle = Math.atan2(dy, dx);
        x = Math.cos(angle);
        y = Math.sin(angle);
    }
    e.position.x += x * travel;
    e.position.y += y * travel;
    e.center.x = e.position.x + e.width/2;
    e.center.y = e.position.y + e.height/2;
    e.distanceTraveled += travel;
    e.frames.direction = Math.round(y) === 0 ? (x > 0 ? 2 : 6) : (y > 0 ? 0 : 4);
    if (e.regeneration) e.regenTimer += dt;
    if (e.floatingTexts.length) e.updateFloatingTexts(dt);
    return true;
}

// Render a readable sample when a single area pulse hits a packed lane.
// Only labels are coalesced. Each event still contributes to recorded damage.
export function drawLabels(enemies) {
    if (enemies.length < 80) {
        for (const e of enemies) if (e.floatingTexts.length) e.drawFloatingTexts();
        return;
    }
    const cells = new Set();
    for (const e of enemies) {
        const labels = e.floatingTexts;
        if (!labels.length) continue;
        const key = (e.center.x >> 6) * 1024 + (labels[labels.length-1].y >> 5);
        if (cells.has(key)) continue;
        e.drawFloatingTexts();
        cells.add(key);
        if (cells.size >= 32) break;
    }
}

// Cull only redundant overlays on overlapping sprites. Keep each actor in combat.
export function drawPlain(e, occupied) {
    if (e.passive || e.dying || e.cursed || e.statusEffects.length || e.invisible ||
        e.spinRemaining || e.isShiny || e.main.displayHealth || e.headSurpriseActive || e.terravoltajeWave ||
        (e.main.area.hasNotes && e.isMarkedByMeloetta()) ||
        e.magmaStormBurst || e.isRegeneratorReviving || !e.loaded) return false;
    const x = Math.round(e.position.x), y = Math.round(e.position.y);
    const w = e.width, h = e.height, ctx = e.ctx, f = e.frames;
    const bounds = e.main.game.frameBounds || ctx.canvas;
    if (x >= -w && x < bounds.width && y >= -h && y < bounds.height + 18) {
        const images = e.main.area.crowdImages, sprites = e.main.area.drawnSprites;
        const id = e.enemy.sprite.image;
        if (!images.has(id)) images.set(id, e.sprite);
        // A crowd can have hundreds of identical sprites on the same pixels.
        // Coalesce their graphics only. Every actor still advances and is targetable.
        const spriteKey = ((x >> 2) * 2048 + (y >> 2)) * 1024 + f.direction * 64 + f.current;
        if (sprites.get(spriteKey) !== id) {
            sprites.set(spriteKey, id);
            ctx.drawImage(images.get(id), w*f.current, h*f.direction, w, h, x, y, w, h);
        }
        const key = (x >> 4) * 65536 + (y >> 4);
        if (!occupied.has(key)) {
            occupied.add(key);
            const hp = Math.max(0, e.hp / e.hpMax);
            ctx.fillStyle = '#172031';
            ctx.fillRect(x+3, y-8, 26, e.armorMax ? 6 : 4);
            ctx.fillStyle = hp > .5 ? '#00e667' : hp > .25 ? '#ffdd22' : '#ff3434';
            ctx.fillRect(x+4, y-7, 24*hp, 2);
            if (e.armorMax) {
                ctx.fillStyle = '#6cf';
                ctx.fillRect(x+4, y-5, 24*Math.max(0, e.armor/e.armorMax), 2);
            }
        }
    }
    if (++f.elapsed % f.hold === 0) f.current = (f.current + 1) % f.max;
    return true;
}
