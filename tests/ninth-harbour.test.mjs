// Density counts, engine rules, combos, AI intent/hint and full-duel
// simulation for The Ninth Harbour. Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_CARDS, cardById, mulberry32, buildDeck } from '../game/src/cards.js';
import { SUITS, CALLINGS, MODES, counters } from '../game/src/data.js';
import { RIVALS, HARBOURS, WEATHERS, RELICS, ENDINGS, PUZZLES } from '../game/src/world.js';
import { newDuel, legalPlays, playCard, resolveRound, detectCombos, effectivePower, cardCost } from '../game/src/engine.js';
import { rivalIntent, hintPlan, simulateDuel, readPlayerSuit } from '../game/src/ai.js';

test('density: 288 unique cards, 18 rivals, 9 harbours, 36 relics, 24 weathers, 12 endings, 6 modes', () => {
  assert.equal(ALL_CARDS.length, 288);
  assert.equal(new Set(ALL_CARDS.map((c) => c.id)).size, 288);
  assert.equal(new Set(ALL_CARDS.map((c) => c.name)).size, 288);
  assert.equal(new Set(ALL_CARDS.map((c) => `${c.suit}|${c.calling}|${c.rank}|${c.effectText}`)).size, 288);
  for (const s of SUITS) assert.equal(ALL_CARDS.filter((c) => c.suit === s.id).length, 72);
  for (const c of CALLINGS) assert.equal(ALL_CARDS.filter((x) => x.calling === c.id).length, 48);
  assert.equal(RIVALS.length, 18);
  assert.equal(new Set(RIVALS.map((r) => r.name)).size, 18);
  assert.equal(HARBOURS.length, 9);
  assert.equal(HARBOURS.flatMap((h) => h.rivals).length, 18);
  assert.equal(RELICS.length, 36);
  assert.equal(new Set(RELICS.map((r) => r.id)).size, 36);
  assert.equal(WEATHERS.length, 24);
  assert.equal(ENDINGS.length, 12);
  assert.equal(ENDINGS.filter((e) => e.kind === 'win').length, 6);
  assert.equal(ENDINGS.filter((e) => e.kind === 'loss').length, 6);
  assert.equal(MODES.length, 6);
});

test('counter wheel is a 4-cycle', () => {
  assert.ok(counters('flame', 'stone') && counters('stone', 'gale') &&
    counters('gale', 'tide') && counters('tide', 'flame'));
  assert.ok(!counters('flame', 'tide') && !counters('flame', 'flame'));
});

const freshDuel = (seed = 7, extra = {}) => newDuel({
  rng: mulberry32(seed), rival: RIVALS[4], weather: WEATHERS[0], ...extra,
});

test('legal plays respect oil and empty lanes; playing spends oil', () => {
  const d = freshDuel();
  d.player.hand = ['flame-keeper-12', 'tide-gull-3'];
  d.player.oil = 2;
  const plays = legalPlays(d);
  assert.ok(plays.every((p) => p.cardId === 'tide-gull-3'));
  assert.equal(plays.length, 3);
  assert.ok(playCard(d, 'player', 'tide-gull-3', 'roads'));
  assert.equal(d.player.oil, 1);
  assert.ok(!playCard(d, 'player', 'flame-keeper-12', 'roads')); // occupied + too dear
});

test('counter suit, weather and lane ground feed effective power', () => {
  const d = freshDuel();
  d.weather = WEATHERS.find((w) => w.id === 'w-flame-tide');
  d.lanes[1].player = 'flame-keeper-6'; // tower: flame +1, weather +2, keeper power 7
  d.lanes[1].foe = 'stone-gull-6';      // flame counters stone +2
  assert.equal(effectivePower(d, 'player', d.lanes[1]), 7 + 1 + 2 + 2);
});

test('combos: suit chain, twin ranks, calling synergy, harbour run', () => {
  const d = freshDuel();
  d.lanes[0].player = 'flame-gull-5';
  d.lanes[1].player = 'flame-bell-6';
  d.lanes[2].player = 'tide-gull-7';
  const names = detectCombos(d, 'player').map((c) => c.name);
  assert.ok(names.some((n) => n.includes('flame chain')), names.join());
  assert.ok(names.some((n) => n.includes('gull synergy')), names.join());
  assert.ok(names.some((n) => n.includes('Harbour run 5-6-7')), names.join());
  const d2 = freshDuel();
  d2.lanes[0].player = 'flame-gull-8';
  d2.lanes[1].player = 'tide-bell-8';
  assert.ok(detectCombos(d2, 'player').some((c) => c.name.includes('Twin 8s')));
});

test('clash deals lane difference plus combo damage; winner decided', () => {
  const d = freshDuel();
  d.lanes[0].player = 'flame-keeper-10';
  d.lanes[0].foe = 'stone-gull-3';
  const before = d.foe.hp;
  const report = resolveRound(d);
  assert.ok(report.lanes[0].dmgToFoe > 5);
  assert.ok(d.foe.hp < before);
  const d2 = freshDuel();
  d2.foe.hp = 3;
  d2.lanes[0].player = 'flame-ember-9';
  resolveRound(d2);
  assert.equal(d2.winner, 'player');
});

test('relics bend cost and power', () => {
  const relics = RELICS.filter((r) => ['relic-costDown-flame', 'relic-suitPower-flame'].includes(r.id));
  const d = freshDuel(7, { relics });
  d.weather = null;
  assert.equal(cardCost(d, cardById('flame-keeper-9')), 2);
  d.lanes[0].player = 'flame-gull-5';
  assert.equal(effectivePower(d, 'player', d.lanes[0]), cardById('flame-gull-5').power + 1);
});

test('rival intent is a legal, playable plan; hint answers it', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const d = freshDuel(seed);
    d.intent = rivalIntent(d);
    for (const step of d.intent) assert.ok(playCard(d, 'foe', step.cardId, step.laneId), `seed ${seed}`);
    const hint = hintPlan(d);
    for (const step of hint) assert.ok(playCard(d, 'player', step.cardId, step.laneId), `hint seed ${seed}`);
  }
});

test('AI-vs-AI duels finish with a winner and sane lights', () => {
  let playerWins = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const d = newDuel({ rng: mulberry32(seed * 131), rival: RIVALS[seed % 18], weather: WEATHERS[seed % 24] });
    simulateDuel(d);
    assert.ok(d.winner === 'player' || d.winner === 'foe', `seed ${seed}`);
    assert.ok(d.round <= 10);
    if (d.winner === 'player') playerWins++;
  }
  assert.ok(playerWins >= 4 && playerWins <= 22, `playerWins=${playerWins}`);
});

test('decks are 24 cards from the pool', () => {
  const deck = buildDeck(mulberry32(3), 'tide');
  assert.equal(deck.length, 24);
  assert.ok(deck.every((id) => cardById(id)));
});

test('all four wild weather rules actually occur', () => {
  const rules = WEATHERS.filter((w) => w.rule).map((w) => w.rule);
  assert.equal(rules.length, 12);
  for (const rule of ['fog', 'calm', 'swell', 'still'])
    assert.equal(rules.filter((r) => r === rule).length, 3, rule);
  assert.equal(new Set(ALL_CARDS.map((c) => c.short)).size, 288);
});

test('intent and hint searches leave the real duel untouched', () => {
  const relics = RELICS.filter((r) => r.id === 'relic-drawOnPlay-flame');
  const d = freshDuel(42, { relics });
  // Hands full of side effects: draw, bank oil, shield, direct burn.
  d.foe.hand = ['gale-gull-9', 'tide-chart-9', 'flame-ember-9', 'stone-keeper-9', 'gale-bell-8'];
  d.player.hand = ['flame-gull-9', 'flame-chart-9', 'tide-ember-9', 'gale-keeper-9', 'stone-bell-8'];
  d.foe.oil = d.player.oil = 12;
  const before = JSON.stringify(d);
  rivalIntent(d);
  hintPlan(d);
  assert.equal(JSON.stringify(d), before);
  assert.equal(d.foe.bonusOil, 0);
  assert.equal(d.player.bonusOil, 0);
});

test('rival reads back: intent leans to the suit countering your favourite', () => {
  const d = freshDuel(11);
  d.suitHistory = ['flame', 'flame', 'flame', 'tide'];
  assert.equal(readPlayerSuit(d), 'flame');
  d.foe.hand = ['tide-keeper-6', 'stone-keeper-6', 'gale-keeper-6'];
  d.foe.oil = 3; // one card only: tide counters flame, the others do not
  const intent = rivalIntent(d);
  assert.equal(intent.length, 1);
  assert.equal(cardById(intent[0].cardId).suit, 'tide');
});

test('all 9 puzzle lanterns sink by the hint line, and only by sinking', () => {
  assert.equal(PUZZLES.length, 9);
  for (const p of PUZZLES) {
    const d = newDuel({ rng: mulberry32(1), rival: RIVALS[17], weather: WEATHERS[0], puzzle: p });
    p.lanes.forEach((id, i) => { d.lanes[i].foe = id; });
    for (const step of hintPlan(d))
      assert.ok(playCard(d, 'player', step.cardId, step.laneId), `${p.name} hint play`);
    resolveRound(d);
    assert.ok(d.foe.hp <= 0, `${p.name}: foe light ${d.foe.hp}`);
    assert.equal(d.winner, 'player', p.name);
    // Holding every card loses: no hp-comparison free win.
    const idle = newDuel({ rng: mulberry32(1), rival: RIVALS[17], weather: WEATHERS[0], puzzle: p });
    p.lanes.forEach((id, i) => { idle.lanes[i].foe = id; });
    resolveRound(idle);
    assert.equal(idle.winner, 'foe', `${p.name} idle`);
  }
});
