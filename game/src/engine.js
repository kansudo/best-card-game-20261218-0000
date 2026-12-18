// Duel engine — pure rules, no DOM. A round: both keepers commit cards to
// three lanes (the rival's intent is shown first, so it can be countered),
// then lanes clash. Counter-suit, weather, lane ground, combos and relics
// all feed one readable number per card.
import { counters, laneBonus, LANES } from './data.js';
import { cardById, buildDeck, shuffled } from './cards.js';

export const MAX_ROUNDS = 9;

export function newDuel({ rng, rival, weather, playerDeck, relics = [], playerHp = 30, puzzle = null }) {
  const pDeck = shuffled(playerDeck ?? buildDeck(rng, 'flame'), rng);
  const rDeck = shuffled(buildDeck(rng, rival.affinity), rng);
  const state = {
    rival, weather, relics, round: 1, phase: 'play', log: [],
    player: side(playerHp, pDeck), foe: side(rival.hp, rDeck),
    lanes: LANES.map((l) => ({ id: l.id, player: null, foe: null })),
    intent: [], lastClash: null, winner: null, combos: [],
    suitHistory: [], puzzle: !!puzzle,
  };
  for (const r of relics) if (r.kind === 'startShield') state.player.shield += 3;
  if (puzzle) {
    state.player.hand = [...puzzle.hand];
    state.player.oil = puzzle.oil; state.player.maxOil = puzzle.oil;
    state.foe.hp = puzzle.foeHp; state.maxRounds = 1;
  } else {
    draw(state.player, 5); draw(state.foe, 5);
    state.maxRounds = MAX_ROUNDS;
  }
  return state;
}
const side = (hp, deck) => ({ hp, maxHp: hp, shield: 0, deck, hand: [], discard: [], oil: 3, maxOil: 3, bonusOil: 0 });
export function draw(s, n) {
  for (let i = 0; i < n; i++) {
    if (!s.deck.length) { s.deck = s.discard.splice(0); }
    if (s.deck.length && s.hand.length < 8) s.hand.push(s.deck.pop());
  }
}
export const relicHas = (state, kind, suit) =>
  state.relics.some((r) => r.kind === kind && (!suit || r.suit === suit));

export function cardCost(state, card) {
  return Math.max(1, card.cost - (relicHas(state, 'costDown', card.suit) ? 1 : 0));
}
export function legalPlays(state, who = 'player') {
  const s = state[who];
  const plays = [];
  for (const id of s.hand) {
    const card = cardById(id);
    if (cardCost(state, card) > s.oil) continue;
    for (const lane of state.lanes) if (!lane[who]) plays.push({ cardId: id, laneId: lane.id });
  }
  return plays;
}

// Effective power of a committed card against the card facing it.
export function effectivePower(state, who, lane) {
  const card = cardById(lane[who]);
  const foeCard = lane[who === 'player' ? 'foe' : 'player']
    ? cardById(lane[who === 'player' ? 'foe' : 'player']) : null;
  let p = card.power + laneBonus(lane.id, card.suit);
  if (state.weather?.up === card.suit) p += 2;
  if (state.weather?.down === card.suit) p -= 1;
  if (foeCard && counters(card.suit, foeCard.suit)) {
    p += who === 'player' && relicHas(state, 'counterPlus', card.suit) ? 4 : 2;
  }
  if (who === 'player' && relicHas(state, 'suitPower', card.suit)) p += 1;
  if (foeCard?.calling === 'netter') p -= foeCard.effect;
  if (card.calling === 'bell') p += 0; // peal applies to other lanes, below
  for (const other of state.lanes) {
    if (other === lane || !other[who]) continue;
    const oc = cardById(other[who]);
    if (oc.calling === 'bell') p += oc.effect;
  }
  return p;
}

// Combos among the cards one side committed this round.
export function detectCombos(state, who) {
  if (state.weather?.rule === 'still') return [];
  const cards = state.lanes.filter((l) => l[who]).map((l) => cardById(l[who]));
  const combos = [];
  const bySuit = {}, byRank = {}, byCalling = {};
  for (const c of cards) {
    bySuit[c.suit] = (bySuit[c.suit] || 0) + 1;
    byRank[c.rank] = (byRank[c.rank] || 0) + 1;
    byCalling[c.calling] = (byCalling[c.calling] || 0) + 1;
  }
  for (const [suit, n] of Object.entries(bySuit)) if (n >= 2)
    combos.push({ name: `${suit} chain ×${n}`, bonus: n, suit });
  for (const [rank, n] of Object.entries(byRank)) if (n >= 2)
    combos.push({ name: `Twin ${rank}s`, bonus: 2, suit: cards.find((c) => c.rank == rank).suit });
  for (const [calling, n] of Object.entries(byCalling)) if (n >= 2)
    combos.push({ name: `${calling} synergy`, bonus: 2, suit: cards.find((c) => c.calling === calling).suit });
  const ranks = [...new Set(cards.map((c) => c.rank))].sort((a, b) => a - b);
  for (let i = 0; i + 2 < ranks.length; i++)
    if (ranks[i + 1] === ranks[i] + 1 && ranks[i + 2] === ranks[i] + 2)
      combos.push({ name: `Harbour run ${ranks[i]}-${ranks[i + 1]}-${ranks[i + 2]}`, bonus: 3, suit: cards[0].suit });
  if (who === 'player') for (const c of combos)
    if (relicHas(state, 'comboPlus', c.suit)) c.bonus += 1;
  return combos;
}

export function playCard(state, who, cardId, laneId) {
  const s = state[who];
  const lane = state.lanes.find((l) => l.id === laneId);
  const card = cardById(cardId);
  if (!lane || lane[who] || !s.hand.includes(cardId)) return false;
  const cost = who === 'player' ? cardCost(state, card) : card.cost;
  if (cost > s.oil) return false;
  s.oil -= cost;
  s.hand.splice(s.hand.indexOf(cardId), 1);
  lane[who] = cardId;
  if (card.calling === 'gull') draw(s, card.effect);
  if (card.calling === 'chart') s.bonusOil += card.effect;
  if (card.calling === 'keeper') s.shield += card.effect;
  if (card.calling === 'ember') hurt(state, who === 'player' ? 'foe' : 'player', card.effect);
  if (who === 'player' && relicHas(state, 'drawOnPlay', card.suit) && !state._drewThisRound) {
    state._drewThisRound = true; draw(s, 1);
  }
  return true;
}
export function hurt(state, who, amount) {
  const s = state[who];
  const soaked = Math.min(s.shield, amount);
  s.shield -= soaked;
  s.hp -= amount - soaked;
  return amount - soaked;
}

// Resolve all three lanes; returns a clash report for animation.
export function resolveRound(state) {
  const report = { lanes: [], combos: { player: detectCombos(state, 'player'), foe: detectCombos(state, 'foe') } };
  const comboBonus = (who) => report.combos[who].reduce((a, c) => a + c.bonus, 0);
  for (const lane of state.lanes) {
    const pp = lane.player ? effectivePower(state, 'player', lane) : 0;
    const fp = lane.foe ? effectivePower(state, 'foe', lane) : 0;
    let dmgToFoe = 0, dmgToPlayer = 0;
    const swell = state.weather?.rule === 'swell' && lane.id === 'roads' ? 2 : 1;
    if (pp > fp) {
      dmgToFoe = (pp - fp) * swell;
      if (lane.player && relicHas(state, 'facePlus', cardById(lane.player).suit)) dmgToFoe += 1;
      if (lane.player && relicHas(state, 'laneHeal', cardById(lane.player).suit))
        state.player.hp = Math.min(state.player.maxHp, state.player.hp + 1);
      if (lane.player && relicHas(state, 'oilOnWin', cardById(lane.player).suit)) state.player.bonusOil += 1;
    } else if (fp > pp) dmgToPlayer = (fp - pp) * swell;
    report.lanes.push({ laneId: lane.id, playerPower: pp, foePower: fp, dmgToFoe, dmgToPlayer });
  }
  // Combo bonus lands as direct light damage, split by who earned it.
  const pCombo = comboBonus('player'), fCombo = comboBonus('foe');
  report.comboDamage = { toFoe: pCombo, toPlayer: fCombo };
  for (const l of report.lanes) {
    if (l.dmgToFoe) hurt(state, 'foe', l.dmgToFoe);
    if (l.dmgToPlayer) hurt(state, 'player', l.dmgToPlayer);
  }
  if (pCombo) hurt(state, 'foe', pCombo);
  if (fCombo) hurt(state, 'player', fCombo);
  for (const lane of state.lanes) {
    if (lane.player) {
      state.player.discard.push(lane.player);
      // The rival reads back: remember the suits you commit.
      state.suitHistory.push(cardById(lane.player).suit);
    }
    if (lane.foe) state.foe.discard.push(lane.foe);
    lane.player = lane.foe = null;
  }
  state.lastClash = report;
  state.combos = [...report.combos.player.map((c) => ({ ...c, who: 'player' })),
    ...report.combos.foe.map((c) => ({ ...c, who: 'foe' }))];
  if (state.puzzle) {
    // One round, one job: sink the rival light or the lantern goes out.
    state.winner = state.foe.hp <= 0 && state.player.hp > 0 ? 'player' : 'foe';
  } else if (state.foe.hp <= 0 && state.player.hp > 0) state.winner = 'player';
  else if (state.player.hp <= 0) state.winner = 'foe';
  else if (state.round >= state.maxRounds)
    state.winner = state.player.hp >= state.foe.hp ? 'player' : 'foe';
  return report;
}

export function nextRound(state) {
  state.round += 1;
  state._drewThisRound = false;
  for (const who of ['player', 'foe']) {
    const s = state[who];
    s.maxOil = Math.min(8, 2 + state.round);
    s.oil = s.maxOil + s.bonusOil + (state.weather?.rule === 'calm' ? 1 : 0);
    s.bonusOil = 0;
    draw(s, 2);
  }
  state.phase = 'play';
}
export const scoreOf = (state) =>
  Math.max(0, state.player.hp) * 10 + (state.winner === 'player' ? 500 : 0) - state.round * 5;
