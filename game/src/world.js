// The world around the duel: 18 rival keepers, 9 harbours, 24 weathers,
// 36 relics and 12 endings. All data-driven; the engine reads modifiers
// from here, so every entry below is a real rule, not flavour text.
import { SUITS } from './data.js';

// personality drives the AI: aggression (face damage), caution (shield/lanes),
// trickery (counter-suit plays), greed (draw/oil cards).
export const RIVALS = [
  ['Mabel Quill', 'Keeper of the First Candle', 'flame', 26, .5, .3, .2, .3, 'Mind the wick, dear.'],
  ['Old Tam', 'The Netmender', 'tide', 28, .3, .6, .3, .4, 'Slow water catches everything.'],
  ['Sister Brine', 'Bell of the Breakwater', 'tide', 28, .4, .5, .5, .3, 'I ring. The fog answers.'],
  ['Captain Voss', 'Wrecker of Charts', 'gale', 30, .8, .2, .4, .2, 'Your light is in my way.'],
  ['Piotr the Patient', 'Stonewarden', 'stone', 32, .2, .9, .3, .3, 'I can wait longer than the tide.'],
  ['Liss Fenwick', 'Gull-Caller', 'gale', 27, .6, .3, .6, .7, 'The gulls already know your hand.'],
  ['Brother Anselm', 'Keeper of the Stair', 'stone', 31, .3, .8, .4, .5, 'Every step is a prayer.'],
  ['Yuna of the Channel', 'Chartmaker Royal', 'tide', 29, .5, .4, .8, .6, 'I drew this duel yesterday.'],
  ['Madame Cinder', 'The Emberhand', 'flame', 28, .9, .1, .5, .3, 'Everything burns at my table.'],
  ['Harlan Grey', 'Fog Warden', 'gale', 30, .4, .6, .9, .4, 'You cannot counter what you cannot see.'],
  ['Mother Silt', 'Voice of the Estuary', 'tide', 33, .4, .7, .6, .5, 'The river remembers every keeper.'],
  ['Ivo Karst', 'The Quarry Light', 'stone', 34, .5, .8, .4, .3, 'Break against me, then.'],
  ['Petra Vale', 'Signal Runner', 'flame', 29, .7, .3, .7, .6, 'Too slow. The signal already passed.'],
  ['The Twins Odo & Ora', 'Two Bells, One Tower', 'gale', 31, .6, .5, .8, .5, 'We finish each other\u2019s rounds.'],
  ['Captain Mireille', 'Admiral of the Night Ferry', 'tide', 32, .7, .5, .7, .6, 'All crossings pay my toll.'],
  ['Father Flint', 'Keeper of the Forge Light', 'flame', 33, .8, .4, .6, .4, 'Faith is just a hotter flame.'],
  ['The Cartographer', 'No Harbour, No Name', 'stone', 34, .6, .6, .9, .8, 'You are a coastline I have already mapped.'],
  ['Keeper of the Ninth', 'The Last Light Itself', 'flame', 36, .8, .7, .9, .7, 'Eight harbours led you to my stair.'],
].map(([name, title, affinity, hp, aggression, caution, trickery, greed, quote], i) => ({
  id: `rival-${i}`, name, title, affinity, hp, quote,
  mind: { aggression, caution, trickery, greed },
  hue: (i * 47) % 360,
}));

export const HARBOURS = [
  'Candlewick Landing', 'The Net Lofts', 'Breakwater Row', 'Wrecker\u2019s Reach',
  'The Stone Stair', 'Gullmarket', 'Anselm\u2019s Steps', 'The Chart House',
  'The Ninth Harbour',
].map((name, i) => ({ id: `harbour-${i}`, name, rivals: [RIVALS[i * 2], RIVALS[i * 2 + 1]] }));

// 24 weathers: every ordered suit pair (12) in a mild and a wild form.
// up suit +2 power, down suit −1; wild forms also carry a table rule.
const TABLE_RULES = [
  ['fog', 'Fog: the rival\u2019s intent shows suits but not lanes'],
  ['calm', 'Calm: both keepers gain +1 oil'],
  ['swell', 'Swell: the Roads lane counts double damage'],
  ['still', 'Still air: no combo bonuses this duel'],
];
export const WEATHERS = [];
let wildCount = 0; // own counter: WEATHERS.length is odd at every wild push
for (const up of SUITS) for (const down of SUITS) {
  if (up.id === down.id) continue;
  const pair = `${up.name} over ${down.name}`;
  WEATHERS.push({ id: `w-${up.id}-${down.id}`, name: pair, up: up.id, down: down.id, rule: null,
    text: `${up.name} +2 power, ${down.name} −1` });
  const [rule, ruleText] = TABLE_RULES[wildCount++ % TABLE_RULES.length];
  WEATHERS.push({ id: `w-${up.id}-${down.id}-wild`, name: `Wild ${pair}`, up: up.id, down: down.id, rule,
    text: `${up.name} +2, ${down.name} −1. ${ruleText}` });
}

// 36 relics: 9 rule families × 4 suits. Each bends one engine number.
const RELIC_FAMILIES = [
  ['suitPower', (s) => `${s} cards +1 power`],
  ['costDown', (s) => `${s} cards cost 1 less oil (min 1)`],
  ['laneHeal', (s) => `Win a lane with ${s}: mend 1 light`],
  ['counterPlus', (s) => `${s} counter bonus is +4 instead of +2`],
  ['comboPlus', (s) => `Combos including ${s} give +1 extra`],
  ['startShield', (s) => `Start each duel with a ${s} shield of 3`],
  ['drawOnPlay', (s) => `First ${s} card each round draws a card`],
  ['oilOnWin', (s) => `Win a lane with ${s}: +1 oil next round`],
  ['facePlus', (s) => `${s} lane wins deal +1 to the rival light`],
];
const RELIC_NOUNS = ['Lens', 'Key', 'Bell', 'Chart', 'Hook', 'Prism', 'Anchor', 'Wick', 'Compass'];
export const RELICS = RELIC_FAMILIES.flatMap(([kind, text], fi) => SUITS.map((s, si) => ({
  id: `relic-${kind}-${s.id}`, kind, suit: s.id,
  name: `${s.name} ${RELIC_NOUNS[fi]}`, text: text(s.name), hue: si * 90 + fi * 10,
})));

// 9 puzzle lanterns: fixed hand, fixed rival lanes, one round. Every one
// is lethal by the hint line — the tests sink each rival light to prove it.
export const PUZZLES = [
  { name: 'First Candle', foeHp: 18, oil: 9, hand: ['tide-ember-10', 'flame-keeper-10', 'gale-bell-9', 'stone-netter-8', 'tide-gull-5'],
    lanes: ['flame-gull-7', 'stone-keeper-6', 'tide-netter-7'] },
  { name: 'Wrecker\u2019s Toll', foeHp: 19, oil: 10, hand: ['flame-ember-11', 'stone-bell-10', 'gale-keeper-10', 'tide-chart-6', 'flame-gull-7'],
    lanes: ['stone-gull-7', 'gale-netter-7', 'flame-keeper-8'] },
  { name: 'Fog Bell', foeHp: 15, oil: 9, hand: ['gale-ember-10', 'tide-bell-11', 'flame-netter-9', 'stone-gull-7', 'gale-chart-5'],
    lanes: ['tide-keeper-7', 'flame-bell-6', 'stone-ember-7'] },
  { name: 'Quarry Light', foeHp: 15, oil: 10, hand: ['tide-ember-11', 'gale-keeper-11', 'flame-bell-10', 'stone-gull-7', 'tide-netter-8'],
    lanes: ['flame-keeper-8', 'stone-bell-7', 'gale-ember-7'] },
  { name: 'Night Ferry', foeHp: 14, oil: 9, hand: ['stone-ember-10', 'tide-keeper-10', 'flame-gull-8', 'gale-netter-10', 'stone-bell-8'],
    lanes: ['gale-keeper-7', 'flame-netter-7', 'tide-bell-8'] },
  { name: 'Gull Parliament', foeHp: 15, oil: 9, hand: ['flame-ember-10', 'tide-bell-11', 'stone-keeper-10', 'gale-gull-8', 'flame-chart-7'],
    lanes: ['stone-netter-7', 'gale-keeper-8', 'tide-ember-7'] },
  { name: 'Ember Crown', foeHp: 18, oil: 10, hand: ['gale-ember-12', 'stone-bell-11', 'tide-keeper-11', 'flame-netter-10', 'gale-gull-7'],
    lanes: ['tide-keeper-8', 'flame-gull-8', 'stone-ember-8'] },
  { name: 'Stone Oath', foeHp: 17, oil: 10, hand: ['flame-ember-11', 'gale-bell-10', 'tide-netter-10', 'stone-keeper-10', 'flame-gull-6'],
    lanes: ['stone-keeper-8', 'tide-bell-7', 'gale-netter-8'] },
  { name: 'The Ninth Light', foeHp: 18, oil: 11, hand: ['tide-ember-12', 'flame-bell-11', 'gale-keeper-12', 'stone-netter-11', 'tide-gull-8'],
    lanes: ['flame-keeper-9', 'stone-bell-8', 'gale-ember-8'] },
];

export const ENDINGS = [
  ['Dawn Keeper', 'win', 'You light the Ninth Harbour and the fleet comes home.'],
  ['The Long Watch', 'win', 'You take the stair yourself. Eight harbours sleep safe.'],
  ['Chart of Stars', 'win', 'Your charts replace the fog. Keepers curse your name kindly.'],
  ['Gull Parliament', 'win', 'The gulls elect you. It is, somehow, binding.'],
  ['Ember Crown', 'win', 'Every lamp on the coast burns your colour tonight.'],
  ['Stone Oath', 'win', 'You swear the warden\u2019s oath and the quarry sings.'],
  ['Dark Water', 'loss', 'Your light goes out somewhere past the Roads.'],
  ['The Fog Keeps You', 'loss', 'A bell rings. Nobody answers. It rings anyway.'],
  ['Wreck on the Stair', 'loss', 'The steps were counted. You were not.'],
  ['Toll Unpaid', 'loss', 'The Night Ferry leaves without you, forever.'],
  ['Cold Wick', 'loss', 'Somewhere, a keeper trims a wick that will not catch.'],
  ['Ninth Shadow', 'loss', 'The last light watches you sink, and does not blink.'],
].map(([name, kind, text], i) => ({ id: `ending-${i}`, name, kind, text }));
