// Retroid only. Time is in simulated milliseconds and rates are per game second.
export const MAX_ENEMIES = 600;
export const MAX_RATE = 20;
const GAME_RATE_LIMIT = 50 * 60; // existing 50-shot limit per 60 Hz step

// Initial slope is 1 / scale. Logarithmic tail avoids an abrupt hard stop.
export function approach(x, scale) {
    return 1 - 1 / (1 + Math.log1p(Math.max(0, x) / (4 * scale))) ** 4;
}

// Preserve the value and slope where the linear early game joins the log tail.
export function logTail(value, anchor) {
    return value <= anchor ? value : anchor * (1 + Math.log(value / anchor));
}

function rateLimit(type) {
    if (type === 'single') return MAX_RATE;
    if (type === 'area') return MAX_RATE / 4;
    if (type === 'bombardment') return MAX_RATE / 2;
    return 0;
}

export function towerCooldown(at100, level, area, type = 'single') {
    const cap = rateLimit(type);
    const floor = Math.min(at100, cap ? 1000 / cap : Math.max(50, at100 * .05));
    return at100 - (at100 - floor) * approach(level - 100, area ? 800 : 200);
}

export function towerPower(base, scale, level) {
    return Math.floor(base + scale * logTail(level, 5000));
}

export function towerRange(at100, level, area) {
    const ceiling = Math.max(at100, 1200);
    const slope = at100 * (area ? 1 : 2) / (100 * Math.LN10);
    if (slope <= 0 || at100 >= ceiling) return at100;
    return Math.floor(at100 + (ceiling - at100) * approach(level - 100, (ceiling - at100) / slope));
}

// Apply once after every complete stat recalculation, including item and aura
// modifiers. Exchange excess attack frequency for direct damage. Status rolls
// still happen once per emitted attack, so the new balance is Android-specific.
export function tuneAttack(t) {
    t.limitedRate = false;
    const type = t.pokemon.attackType;
    // Budget the impact work of whole-field pulses as the crowd grows. A
    // small group uses the normal rate. More targets trade cadence for power.
    const targets = type === 'area' ? (t.areaTargets || 0) : 0;
    const cap = rateLimit(type) / (targets > 24 ? Math.hypot(1, (targets - 24) / 30) : 1);
    if (!cap) return;
    const bonus = t.dauntlessShieldBuffTimer > 0 && type !== 'bombardment' ? 2 : 1;
    // Preserve natural level gains. Soft-limit only the accelerated portion.
    const natural = t.pokemon.speed > 0 ? 1000 / t.pokemon.speed : 0;
    const knee = Math.min(cap, Math.max(cap * .75, natural));
    const raw = Math.min(GAME_RATE_LIMIT, 1000 * bonus / Math.max(.01, t.speed));
    if (raw <= knee || !Number.isFinite(raw)) return;
    const rate = knee === cap ? cap : knee + (cap - knee) * approach(raw - knee, cap - knee);
    t.limitedRate = true;
    t.speed = 1000 * bonus / rate;
    t.attackSpeed = t.speed;
    t.power = Math.min(Number.MAX_SAFE_INTEGER, Math.ceil(t.power * raw / rate));
    t.projectile.power = t.power;
}

export function packSize(past) {
    return Math.min(MAX_ENEMIES, 20 + Math.round((MAX_ENEMIES - 20) * approach(past, 485)));
}

export function spawnDistance(index, past) {
    // 25 pixels initially, approaching a density of three per 15 pixels.
    return index * (25 - 20 * approach(past, 850));
}

// Distribute the exact budget among species without losing fractional remainders.
export function allocateCounts(weights, total) {
    if (!weights.length) return [];
    const sum = weights.reduce((n, w) => n + w, 0);
    const left = total - weights.length;
    const quotas = weights.map(w => left * w / sum);
    const counts = quotas.map(n => 1 + Math.floor(n));
    const extra = total - counts.reduce((n, c) => n + c, 0);
    const order = quotas.map((q,i) => i).sort((i,j) => (quotas[j] - counts[j]) - (quotas[i] - counts[i]));
    for (let i = 0; i < extra; i++) counts[order[i]]++;
    return counts;
}

// Keep the complete reward-bearing boss roster, even at a million waves.
// The queue holds one cursor, and the game still waits for it to drain.
export function startFormation(area, boss, escorts, path, Enemy) {
    const next = { boss, escorts, path, index: 0, distance: 0,
        total: boss.count + escorts.reduce((n, g) => n + g.count, 0),
        gap: Math.max(80, 150 - Math.floor(area.waveNumber / 10)) };
    area._spawnQueue.push(next);
    tickFormation(area, next, 0, Enemy);
}

export function tickFormation(area, next, dt, Enemy) {
    const { boss, escorts, path, gap } = next;
    next.distance += dt * boss.variants[0].enemy.speed * .06;
    while (next.index < next.total && area.enemies.length < MAX_ENEMIES) {
        const i = next.index, escort = i - boss.count;
        const offset = escort < 0 ? (i+1) * gap : (boss.count+1) * gap + (escort+1) * 25;
        if (offset - next.distance > 180) return;
        const group = escort < 0 ? boss : escorts[escort % escorts.length];
        const pos = area.getSpawnPosition(path, Math.max(0, offset - next.distance));
        area.enemies.push(new Enemy(pos.x, pos.y, group.variants[0].enemy, path, area.main, area.main.game.ctx));
        next.index++;
    }
    if (next.index === next.total) area._spawnQueue.shift();
}
