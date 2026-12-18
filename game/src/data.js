// The Ninth Harbour — suits, callings and the counter wheel.
// Four suits, told apart by colour AND shape. The wheel runs
// Flame beats Stone beats Gale beats Tide beats Flame.
export const SUITS = [
  { id: 'flame', name: 'Flame', shape: 'triangle', color: '#e4572e', deep: '#8f2d12', beats: 'stone', noun: 'Ember' },
  { id: 'stone', name: 'Stone', shape: 'square', color: '#c9a227', deep: '#7a5c0e', beats: 'gale', noun: 'Bastion' },
  { id: 'gale', name: 'Gale', shape: 'diamond', color: '#3fa7a0', deep: '#175e59', beats: 'tide', noun: 'Zephyr' },
  { id: 'tide', name: 'Tide', shape: 'circle', color: '#3e7cb1', deep: '#1d4465', beats: 'flame', noun: 'Current' },
];
export const suitById = (id) => SUITS.find((s) => s.id === id);
export const counters = (a, b) => suitById(a)?.beats === b;

// Six callings: the card's job. Each calling is a different effect family,
// so the same rank in the same suit still plays differently by calling.
export const CALLINGS = [
  { id: 'keeper', name: 'Keeper', icon: 'lantern', verb: 'Shield', text: (n) => `Shield ${n}: soak ${n} clash damage` },
  { id: 'gull', name: 'Gull', icon: 'wing', verb: 'Draw', text: (n) => `Draw ${n} card${n > 1 ? 's' : ''} when played` },
  { id: 'netter', name: 'Netter', icon: 'net', verb: 'Snare', text: (n) => `Snare ${n}: opposing card −${n} power` },
  { id: 'bell', name: 'Bellringer', icon: 'bell', verb: 'Peal', text: (n) => `Peal ${n}: +${n} to your other lanes` },
  { id: 'chart', name: 'Chartmaker', icon: 'compass', verb: 'Foresight', text: (n) => `Foresight ${n}: gain ${n} oil next round` },
  { id: 'ember', name: 'Emberhand', icon: 'spark', verb: 'Kindle', text: (n) => `Kindle ${n}: deal ${n} straight to the rival light` },
];

// Twelve ranks with harbour titles, weakest to the Ninth Light itself.
export const RANKS = [
  'Candle', 'Match', 'Wick', 'Lamp', 'Beacon', 'Signal',
  'Harbourlight', 'Stormlamp', 'Guidelight', 'Farlight', 'High Lantern', 'Ninth Light',
];
export const LANES = [
  { id: 'quay', name: 'The Quay', hint: 'Stone +1 here' },
  { id: 'tower', name: 'The Tower', hint: 'Flame +1 here' },
  { id: 'roads', name: 'The Roads', hint: 'Tide & Gale +1 here' },
];
export const laneBonus = (laneId, suitId) =>
  (laneId === 'quay' && suitId === 'stone') ||
  (laneId === 'tower' && suitId === 'flame') ||
  (laneId === 'roads' && (suitId === 'tide' || suitId === 'gale')) ? 1 : 0;

export const MODES = [
  { id: 'campaign', name: 'Campaign', text: 'Sail 9 harbours, face 18 keepers, draft cards & relics between duels.' },
  { id: 'quick', name: 'Quick Duel', text: 'Pick any of the 18 rival keepers and duel at once.' },
  { id: 'daily', name: 'Daily Tide', text: 'One seeded duel a day — same cards, same weather, for everyone.' },
  { id: 'hardcore', name: 'Hardcore Crossing', text: 'Your light carries between harbours. One sinking ends the run.' },
  { id: 'draft', name: 'Draft Crossing', text: 'Draft a 15-card deck from the 288, then duel a keeper of your choice.' },
  { id: 'puzzle', name: 'Puzzle Lanterns', text: '9 fixed hands, one round each. Sink the rival light or yours goes out.' },
];
