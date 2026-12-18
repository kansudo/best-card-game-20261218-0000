// Rendering: every card face is drawn as inline SVG from its suit shape,
// calling icon and rank pips — 288 distinct faces, no image files.
import { SUITS, CALLINGS, LANES, MODES, suitById } from './data.js';
import { cardById, mulberry32 } from './cards.js';
import { effectivePower, cardCost } from './engine.js';

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function suitShape(suit, size = 22) {
  const c = suit.color;
  const shapes = {
    triangle: `<polygon points="50,8 92,88 8,88" fill="${c}"/>`,
    square: `<rect x="14" y="14" width="72" height="72" rx="8" fill="${c}"/>`,
    diamond: `<polygon points="50,4 94,50 50,96 6,50" fill="${c}"/>`,
    circle: `<circle cx="50" cy="50" r="42" fill="${c}"/>`,
  };
  return `<svg class="suit-ic" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">${shapes[suit.shape]}</svg>`;
}
const CALLING_PATHS = {
  lantern: '<rect x="38" y="22" width="24" height="40" rx="6"/><circle cx="50" cy="42" r="8" fill="#fff7d6"/><path d="M50 22V12M34 66h32"/>',
  wing: '<path d="M14 70Q40 18 88 14Q74 52 40 66Q62 60 78 44Q64 78 24 80Z"/>',
  net: '<path d="M16 16h68v68H16zM16 39h68M16 62h68M39 16v68M62 16v68" fill="none" stroke-width="5"/>',
  bell: '<path d="M50 12a26 26 0 0 1 26 26c0 18 6 24 10 28H14c4-4 10-10 10-28a26 26 0 0 1 26-26Z"/><circle cx="50" cy="78" r="7"/>',
  compass: '<circle cx="50" cy="50" r="38" fill="none" stroke-width="6"/><polygon points="50,20 60,50 50,80 40,50"/>',
  spark: '<path d="M54 6 22 56h20l-8 38 34-52H46Z"/>',
};
export function cardArt(card) {
  const suit = suitById(card.suit);
  const calling = CALLINGS.find((c) => c.id === card.calling);
  const rng = mulberry32(card.seed);
  let stars = '';
  for (let i = 0; i < 14; i++)
    stars += `<circle cx="${(rng() * 100).toFixed(0)}" cy="${(rng() * 70).toFixed(0)}" r="${(0.8 + rng() * 1.6).toFixed(1)}" fill="#ffffff" opacity="${(0.25 + rng() * 0.6).toFixed(2)}"/>`;
  let pips = '';
  for (let i = 0; i < card.rank; i++)
    pips += `<circle cx="${10 + (i % 6) * 16}" cy="${88 + Math.floor(i / 6) * 9}" r="3.2" fill="${suit.color}"/>`;
  const waves = `<path d="M0 78 Q 16 68 32 78 T 64 78 T 100 78 V100 H0Z" fill="${suit.deep}" opacity=".55"/>`;
  return `<svg class="card-art" viewBox="0 0 100 100" aria-hidden="true">
    <rect width="100" height="100" fill="#16283c"/>${stars}
    <circle cx="50" cy="40" r="27" fill="${suit.color}" opacity=".22"/>
    <g transform="translate(26,16) scale(.48)" fill="${suit.color}" stroke="${suit.color}">${CALLING_PATHS[calling.icon]}</g>
    ${waves}${pips}</svg>`;
}

export function cardHTML(card, opts = {}) {
  const suit = suitById(card.suit);
  const cost = opts.cost ?? card.cost;
  return `<button class="card suit-${card.suit} ${opts.cls || ''}" data-action="${opts.action || 'card'}"
    data-card="${card.id}" ${opts.disabled ? 'disabled' : ''} title="${esc(card.name)} — ${esc(card.effectText)}">
    <span class="card-top"><span class="card-cost" title="Oil cost">${cost}</span>
    <span class="card-power" title="Power">${opts.power ?? card.power}</span></span>
    ${cardArt(card)}
    <span class="card-name">${esc(card.short)}</span>
    <span class="card-meta">${suitShape(suit, 15)} ${suit.name} · ${esc(CALLINGS.find((c) => c.id === card.calling).name)}</span>
    <span class="card-effect">${esc(card.effectText)}</span>
    ${opts.key ? `<span class="card-key">${opts.key}</span>` : ''}
  </button>`;
}
export const cardBackHTML = (n) =>
  `<div class="card-back" title="Rival hand"><span class="back-lamp">✦</span><span class="back-count">${n}</span></div>`;

// The rival's hand as a fan of card backs — one back per card held.
export function foeHandFanHTML(n) {
  const backs = Array.from({ length: n }, (_, i) => {
    const tilt = (i - (n - 1) / 2) * 7;
    return `<div class="fan-back" style="transform:rotate(${tilt}deg) translateY(${Math.abs(tilt) * 0.7}px)"><span>✦</span></div>`;
  }).join('');
  return `<div class="foe-fan" title="Rival hand: ${n} cards">${backs || '<span class="slot-empty">no cards</span>'}
    <span class="fan-count">${n} in hand</span></div>`;
}

// Physical deck and discard piles, both keepers, counts always visible.
export function pilesHTML(side, label) {
  const top = side.discard.length ? cardById(side.discard[side.discard.length - 1]) : null;
  return `<div class="piles" title="${label} deck and discard">
    <div class="pile deck-pile"><span class="pile-lamp">✦</span>
      <span class="pile-count">${side.deck.length}</span><small>${label} deck</small></div>
    <div class="pile discard-pile ${top ? `suit-${top.suit}` : 'empty'}">
      ${top ? `${suitShape(suitById(top.suit), 22)}<b>${top.power}</b>` : '<span class="pile-none">—</span>'}
      <span class="pile-count">${side.discard.length}</span><small>${label} discard</small></div>
  </div>`;
}

export function rivalPortrait(rival, size = 54) {
  const suit = suitById(rival.affinity);
  return `<svg class="portrait" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="48" fill="hsl(${rival.hue} 42% 26%)"/>
    <circle cx="50" cy="38" r="17" fill="hsl(${rival.hue} 55% 72%)"/>
    <path d="M18 92 Q50 58 82 92Z" fill="hsl(${rival.hue} 48% 40%)"/>
    <path d="M30 30 Q50 8 70 30 L64 34 Q50 22 36 34Z" fill="${suit.color}"/>
    <circle cx="78" cy="70" r="9" fill="${suit.color}"/><circle cx="78" cy="70" r="4" fill="#fff7d6"/>
  </svg>`;
}

const lightBar = (s, label) => `<div class="lightbar" title="${label} light">
  <span class="light-num">${Math.max(0, s.hp)}</span>
  <span class="light-track"><span class="light-fill" style="width:${Math.max(0, Math.min(100, s.hp / s.maxHp * 100))}%"></span></span>
  ${s.shield ? `<span class="shield">🛡 ${s.shield}</span>` : ''}</div>`;

export function duelHTML(state, ui) {
  const intentByLane = {};
  for (const step of state.intent) intentByLane[step.laneId] = cardById(step.cardId);
  const fog = state.weather?.rule === 'fog';
  const lanes = state.lanes.map((lane, i) => {
    const foeCard = lane.foe ? cardById(lane.foe) : null;
    const myCard = lane.player ? cardById(lane.player) : null;
    const intent = intentByLane[lane.id];
    const clash = state.lastClash?.lanes[i];
    return `<div class="lane" data-lane="${lane.id}">
      <div class="lane-name">${LANES[i].name}<small>${LANES[i].hint}</small></div>
      <div class="slot foe-slot">${foeCard ? cardHTML(foeCard, { cls: 'committed flip-in', power: effectivePower(state, 'foe', lane), disabled: true })
        : intent ? `<div class="intent" title="Rival intent">${suitShape(suitById(intent.suit), 30)}
            <span>${fog ? '?' : intent.power}</span><small>${fog ? 'intent hidden by fog' : `${suitById(intent.suit).name} coming`}</small></div>`
        : '<div class="slot-empty">—</div>'}</div>
      <div class="clash-badge">${clash && ui.showClash ? `${clash.playerPower} ⚔ ${clash.foePower}` : '⚔'}</div>
      <div class="slot my-slot ${ui.selected && !myCard ? 'targetable' : ''}" data-action="lane" data-lane="${lane.id}" role="button">
        ${myCard ? cardHTML(myCard, { cls: 'committed', power: effectivePower(state, 'player', lane), disabled: true })
          : `<span class="slot-empty">${ui.selected ? 'Play here' : 'Your card'}</span>`}
      </div>
    </div>`;
  }).join('');
  const hand = state.player.hand.map((id, i) => {
    const card = cardById(id);
    const cost = cardCost(state, card);
    return cardHTML(card, {
      cost, key: i + 1,
      cls: `${ui.selected === id ? 'selected' : ''} ${ui.hint?.some((h) => h.cardId === id) ? 'hinted' : ''} deal-in`,
      disabled: cost > state.player.oil || state.phase !== 'play',
    });
  }).join('');
  const combos = state.combos.length
    ? `<div class="combo-banner">${state.combos.map((c) => `${c.who === 'player' ? '✦' : '✧'} ${esc(c.name)} +${c.bonus}`).join(' &nbsp;·&nbsp; ')}</div>` : '';
  return `<section class="duel">
    <header class="duel-head">
      <div class="keeper foe-head">${rivalPortrait(state.rival)}
        <div><div class="keeper-name">${esc(state.rival.name)}</div>
        <div class="keeper-title">${esc(state.rival.title)} · “${esc(state.rival.quote)}”</div>
        ${lightBar(state.foe, 'Rival')}</div>
        ${foeHandFanHTML(state.foe.hand.length)}
        ${pilesHTML(state.foe, 'Rival')}
      </div>
      <div class="weather-chip" title="${esc(state.weather?.text || '')}">🌦 <b>${esc(state.weather?.name || 'Clear')}</b>
        <span>${esc(state.weather?.text || '')}</span></div>
      <div class="round-chip">Round <b>${state.round}</b>/${state.maxRounds}<span>Score ${ui.score}</span></div>
    </header>
    ${combos}
    <div class="lanes">${lanes}</div>
    <footer class="duel-foot">
      <div class="keeper me-head"><div class="keeper-name">You — Keeper of the Ninth</div>${lightBar(state.player, 'Your')}
        <div class="oil" title="Oil: spend to play cards">${'🪔'.repeat(Math.min(8, state.player.oil))}<b>${state.player.oil} oil</b></div>
        ${pilesHTML(state.player, 'Your')}</div>
      <div class="hand">${hand || '<div class="slot-empty">No cards — end the round</div>'}</div>
      <div class="duel-actions">
        <button class="btn" data-action="hint" ${state.phase !== 'play' ? 'disabled' : ''}>Hint (H)</button>
        <button class="btn primary" data-action="end-round" ${state.phase !== 'play' ? 'disabled' : ''}>Ring the bell — clash! (Enter)</button>
        <button class="btn ghost" data-action="quit">Harbour</button>
      </div>
      <div class="duel-msg">${esc(ui.message || 'Pick a card, then a lane. Counter the rival\u2019s shown intent: Flame›Stone›Gale›Tide›Flame.')}</div>
    </footer>
  </section>`;
}

export function titleHTML(ui) {
  return `<section class="title-screen">
    <div class="title-card">
      <div class="title-suits">${SUITS.map((s) => suitShape(s, 34)).join('')}</div>
      <h1>The Ninth Harbour</h1>
      <p class="tagline">A lighthouse keepers\u2019 card duel. Read the rival\u2019s intent, counter it lane by lane, and keep your light burning.</p>
      <p class="density">288 cards · 18 rival keepers · 9 harbours · 36 relics · 24 weathers · 12 endings · 6 modes</p>
      <div class="title-fan">${['flame-keeper-12', 'tide-bell-9', 'gale-gull-8', 'stone-netter-10', 'flame-ember-11']
        .map((id) => cardHTML(cardById(id), { cls: 'fan-card', disabled: true })).join('')}</div>
      <div class="mode-grid">${MODES.map((m) => `<button class="mode" data-action="mode" data-mode="${m.id}">
        <b>${m.name}</b><span>${m.text}</span></button>`).join('')}</div>
      <div class="title-foot">
        <button class="btn" data-action="endings">Endings ${ui.endingsSeen}/12</button>
        <span class="how">Click a card, click a lane. Keys 1–8 pick, Q/W/E lanes, H hint, Enter clash.</span>
      </div>
    </div>
  </section>`;
}
