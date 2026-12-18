// The 288-card pool: 4 suits × 12 ranks × 6 callings. Every card is a
// distinct combination — name, cost, power, effect size and artwork seed
// all derive from its three coordinates, so no two cards play alike.
import { SUITS, CALLINGS, RANKS } from './data.js';

const EPITHETS = {
  keeper: ['Steady', 'Patient', 'Watchful', 'Unblinking', 'Sleepless', 'Iron'],
  gull: ['Quick', 'Loud', 'Thieving', 'Circling', 'Hungry', 'White'],
  netter: ['Quiet', 'Knotted', 'Sunken', 'Patient', 'Salted', 'Hidden'],
  bell: ['Clear', 'Distant', 'Solemn', 'Ringing', 'Bronze', 'Midnight'],
  chart: ['Careful', 'Inked', 'Folded', 'Secret', 'Northern', 'Pencilled'],
  ember: ['Hot', 'Brief', 'Sparking', 'Careless', 'Bright', 'Last'],
};
const PLACES = ['the Quay', 'the Breakwater', 'the Fog Bank', 'the Channel', 'the Lighthouse Stair', 'the Night Ferry'];

function buildCard(suit, calling, rank) {
  const tier = Math.ceil(rank / 4); // 1..3
  const cost = Math.max(1, Math.ceil(rank / 3) + (calling.id === 'ember' ? 0 : 0));
  const power = rank + (calling.id === 'keeper' ? 1 : 0) - (calling.id === 'gull' ? 1 : 0);
  const effect = calling.id === 'gull' ? (rank >= 9 ? 2 : 1)
    : calling.id === 'chart' ? tier
    : tier + (rank >= 10 ? 1 : 0);
  const epithet = EPITHETS[calling.id][(rank - 1) % 6];
  const place = PLACES[Math.floor((rank - 1) / 2) % 6];
  return {
    id: `${suit.id}-${calling.id}-${rank}`,
    name: `${epithet} ${RANKS[rank - 1]} ${calling.name} of the ${suit.noun} ${place.replace('the ', '')}`,
    short: `${RANKS[rank - 1]} ${calling.name} of ${suit.noun}`,
    suit: suit.id, calling: calling.id, rank, cost,
    power: Math.max(1, power), effect,
    effectText: calling.text(effect),
    seed: (SUITS.indexOf(suit) + 1) * 1000 + (CALLINGS.indexOf(calling) + 1) * 100 + rank,
  };
}

export const ALL_CARDS = SUITS.flatMap((s) => CALLINGS.flatMap((c) =>
  RANKS.map((_, i) => buildCard(s, c, i + 1))));
export const cardById = (id) => ALL_CARDS.find((c) => c.id === id);

// Deterministic RNG so daily/puzzle/shot states reproduce exactly.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hashSeed = (str) => {
  let h = 2166136261;
  for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
};
export function shuffled(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// A starter deck leans on a suit affinity but splashes the counter suit,
// so every keeper's deck has a readable shape and a readable weakness.
export function buildDeck(rng, affinity = null, size = 24) {
  const pool = ALL_CARDS.filter((c) => c.rank <= 10);
  const weighted = [];
  for (const c of pool) {
    const w = affinity && c.suit === affinity ? 3 : 1;
    for (let i = 0; i < w; i++) weighted.push(c);
  }
  const deck = [];
  const seen = new Set();
  while (deck.length < size) {
    const c = weighted[Math.floor(rng() * weighted.length)];
    if (seen.has(c.id) && rng() < 0.7) continue;
    seen.add(c.id);
    deck.push(c.id);
  }
  return deck;
}
