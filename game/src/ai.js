// Rival minds and the player's hint search. The rival commits to an intent
// at the start of the round — shown to the player as suit-and-lane markers —
// then plays exactly that intent, so every rival choice can be read and
// countered. Personality weights bend which plan it picks, and the rival
// reads back: it remembers the suits you have committed in earlier rounds
// and leans toward the suit that counters your favourite.
import { counters } from './data.js';
import { cardById } from './cards.js';
import { legalPlays, effectivePower, detectCombos, playCard, resolveRound, nextRound, cardCost } from './engine.js';

// The suit the player has committed most often this duel, if any.
export function readPlayerSuit(state) {
  const history = state.suitHistory || [];
  if (!history.length) return null;
  const counts = {};
  for (const suit of history) counts[suit] = (counts[suit] || 0) + 1;
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}

function planScore(state, who, plan, mind) {
  // Simulate on a complete clone: playing a card can draw, bank oil,
  // raise shield, burn the rival light and trip relic flags, and none
  // of those side effects may leak into the real duel.
  const sim = structuredClone(state);
  for (const step of plan) playCard(sim, who, step.cardId, step.laneId);
  const other = who === 'player' ? 'foe' : 'player';
  const readSuit = who === 'foe' ? readPlayerSuit(state) : null;
  let score = 0;
  for (const lane of sim.lanes) {
    const mine = lane[who] ? effectivePower(sim, who, lane) : 0;
    const theirs = lane[other] ? effectivePower(sim, other, lane) : 0;
    if (mine > theirs) score += (mine - theirs) * (1 + mind.aggression);
    else score -= (theirs - mine) * (0.6 + mind.caution);
    const myCard = lane[who] ? cardById(lane[who]) : null;
    const theirCard = lane[other] ? cardById(lane[other]) : null;
    if (myCard && theirCard && counters(myCard.suit, theirCard.suit)) score += 2 * mind.trickery;
    // Reading back: a card that counters the player's favourite suit is
    // worth extra to the rival, more so the trickier the keeper.
    if (myCard && readSuit && counters(myCard.suit, readSuit)) score += 2.5 * mind.trickery;
    if (myCard?.calling === 'keeper') score += myCard.effect * mind.caution;
    if (myCard?.calling === 'ember') score += myCard.effect * mind.aggression;
    if (myCard && (myCard.calling === 'gull' || myCard.calling === 'chart'))
      score += myCard.effect * 1.5 * mind.greed;
  }
  score += detectCombos(sim, who).reduce((a, c) => a + c.bonus, 0) * 1.2;
  return score;
}

// Puzzle scoring: total light damage the plan actually deals this round,
// resolved on a clone — the hint hunts the lethal line, not a pretty board.
function damageScore(state, who, plan) {
  const sim = structuredClone(state);
  const before = sim.foe.hp;
  for (const step of plan) playCard(sim, who, step.cardId, step.laneId);
  resolveRound(sim);
  return (before - sim.foe.hp) * 10 - Math.max(0, sim.player.maxHp - sim.player.hp);
}

// Greedy plan search: try every legal first play, keep extending the best.
export function choosePlan(state, who, mind, scorer = planScore) {
  let best = [], bestScore = scorer(state, who, [], mind);
  const costOf = (id) => who === 'player' ? cardCost(state, cardById(id)) : cardById(id).cost;
  const extend = (plan, depth) => {
    if (depth >= 3) return;
    const used = new Set(plan.map((p) => p.cardId));
    const spent = plan.reduce((a, p) => a + costOf(p.cardId), 0);
    for (const play of legalPlays(state, who)) {
      if (used.has(play.cardId)) continue;
      if (plan.some((p) => p.laneId === play.laneId)) continue;
      if (spent + costOf(play.cardId) > state[who].oil) continue;
      const next = [...plan, play];
      const s = scorer(state, who, next, mind);
      if (s > bestScore) { bestScore = s; best = next; }
      extend(next, depth + 1);
    }
  };
  extend([], 0);
  return best;
}

export const rivalIntent = (state) => choosePlan(state, 'foe', state.rival.mind);

// Hint: the same search from the player's seat, against the shown intent.
export function hintPlan(state) {
  const mind = { aggression: .7, caution: .5, trickery: .8, greed: .4 };
  return state.puzzle ? choosePlan(state, 'player', mind, damageScore)
    : choosePlan(state, 'player', mind);
}

// Full AI-vs-AI duel for balance tests.
export function simulateDuel(state) {
  let guard = 0;
  while (!state.winner && guard++ < 30) {
    state.intent = rivalIntent(state);
    for (const step of state.intent) playCard(state, 'foe', step.cardId, step.laneId);
    for (const step of hintPlan(state)) playCard(state, 'player', step.cardId, step.laneId);
    resolveRound(state);
    if (!state.winner) nextRound(state);
  }
  return state;
}
