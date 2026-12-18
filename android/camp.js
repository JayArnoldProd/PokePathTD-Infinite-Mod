// Offline earnings are measured in real hours. No simulated waves or speed multiplier.
export const EMBERS = [1, 1, 2, 1, 2, 2, 4];
export const HOURS = [.5, .75, 1, .75, 1, 1.5, 3];
export const HOUR = 3600000;
const number = n => Number.isFinite(+n) ? Math.max(0, +n) : 0;
const integer = n => Math.min(Number.MAX_SAFE_INTEGER, Math.floor(number(n)));
export const dayKey = d => d.getFullYear()*10000 + (d.getMonth()+1)*100 + d.getDate();

export function loadCamp(saved, now) {
    const s = saved || {};
    return {
        id: typeof s.id === 'string' ? s.id : crypto.randomUUID(),
        rank: Math.min(10, integer(s.rank)), embers: integer(s.embers),
        day: integer(s.day), claims: integer(s.claims),
        seen: integer(s.seen) || now, bank: number(s.bank), hours: number(s.hours)
    };
}

// Use the standard mid-cost tower as the reference so roster shuffling and
// temporary cost discounts never change the income limit.
function trainingCost(level) {
    const early = Math.min(100, level);
    let price = Math.min(100000, Math.ceil(35*1.12**early) + (early-1)*5);
    for (let i=100; i<=level && price<1e9; i++) price = Math.floor(price*1.02)+8000;
    return Math.min(1e9,price);
}

export function terms(player, rank) {
    const level = Math.max(1,integer(player.stats?.highestPokemonLevel));
    const wave = (player.records || []).reduce((m,n) => Math.max(m,integer(n)),0);
    const progress = Math.min(1,Math.log10(level)/5)**3 * Math.min(1,Math.log10(Math.max(1,wave))/3);
    const factor = (10 + 140*progress + rank*(1 + 4*progress))/100;
    const cap = trainingCost(level)*(.5 + Math.min(level,100000)/5000);
    const best = wave ? number(player.stats?.maxGoldPerTime?.[0])*3600 : 0;
    const reference = Math.min(best,cap);
    return {level,wave,factor,cap,best,reference,rate:reference*factor,capacity:12+rank+(rank===10?2:0)};
}

// Settle once on return. An unclaimed balance keeps its original rate, even
// when the next trip is made at a different rank. Ignore clock rollback.
export function settle(s, player, now) {
    const {rate,capacity} = terms(player,s.rank);
    const elapsed = Math.max(0, (now - s.seen)/HOUR);
    s.seen = Math.max(now,s.seen);
    if (!rate || !elapsed) return;
    const paid = Math.min(elapsed,Math.max(0,capacity-s.hours));
    s.bank += paid*rate;
    s.hours += paid;
}

export function reward(s, player, date) {
    const index = s.claims % EMBERS.length;
    const ready = dayKey(date)>s.day && terms(player,s.rank).wave>0;
    return {index,ready,embers:EMBERS[index],gold:Math.floor(terms(player,s.rank).rate*HOURS[index])};
}

export function transaction(s, player, action, date) {
    const next = {...s};
    let gold = 0;
    if (action==='daily') {
        const gift = reward(s,player,date);
        if (!gift.ready) return null;
        gold = gift.gold;
        next.embers += gift.embers;
        next.claims++;
        next.day = dayKey(date);
    } else if (action==='bank') {
        gold = Math.floor(s.bank);
        if (!gold) return null;
        next.bank -= gold;
        next.hours = 0;
    } else if (action==='trade') {
        if (s.rank!==10 || s.embers<5) return null;
        gold = Math.floor(terms(player,10).rate);
        if (!gold) return null;
        next.embers -= 5;
    } else if (action==='rank') {
        if (s.rank>=10 || s.embers<s.rank+1) return null;
        next.embers -= ++next.rank;
    } else return null;
    if (gold && (!Number.isSafeInteger(gold) || !Number.isFinite(player.gold+gold) ||
                 player.gold+gold===player.gold)) return null;
    return {next,gold};
}
