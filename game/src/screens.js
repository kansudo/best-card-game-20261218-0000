// Non-duel screens: harbour chart (campaign), draft & relic picks,
// rival select, endings gallery, and the win / loss result screens.
import { HARBOURS, RIVALS, RELICS, ENDINGS } from './world.js';
import { cardById } from './cards.js';
import { cardHTML, rivalPortrait, esc } from './render.js';
import { suitById } from './data.js';
import { suitShape } from './render.js';

export function chartHTML(run) {
  const stops = HARBOURS.map((h, i) => {
    const state = i < run.harbour ? 'done' : i === run.harbour ? 'here' : 'ahead';
    return `<div class="harbour ${state}">
      <div class="harbour-dot">${i + 1}</div>
      <div class="harbour-name">${esc(h.name)}</div>
      <div class="harbour-rivals">${h.rivals.map((r, j) => {
        const beaten = i < run.harbour || (i === run.harbour && j < run.keeper);
        return `<span class="mini-rival ${beaten ? 'beaten' : ''}">${rivalPortrait(r, 34)}<small>${esc(r.name)}</small></span>`;
      }).join('')}</div>
    </div>`;
  }).join('<div class="chart-line"></div>');
  const next = HARBOURS[run.harbour]?.rivals[run.keeper];
  return `<section class="panel chart">
    <h2>The Crossing — 9 harbours, 18 keepers</h2>
    <p class="density">Your light ${run.hp} · deck ${run.deck.length} cards · relics ${run.relics.length}/36 · score ${run.score}</p>
    <div class="chart-row">${stops}</div>
    ${next ? `<div class="next-duel">${rivalPortrait(next, 72)}
      <div><b>Next: ${esc(next.name)}</b> — ${esc(next.title)}<br>
      <span>“${esc(next.quote)}” · Light ${next.hp} · favours ${suitById(next.affinity).name}</span></div>
      <button class="btn primary big" data-action="sail">Sail & duel</button></div>` : ''}
    <button class="btn ghost" data-action="quit">Back to title</button>
  </section>`;
}

export function draftHTML(title, subtitle, cardIds, relicChoices = [], litHarbours = 0) {
  return `<section class="panel draft">
    <h2>${esc(title)}</h2><p class="density">${esc(subtitle)}</p>
    <div class="draft-row">${cardIds.map((id) => cardHTML(cardById(id), { action: 'draft-card', cls: 'draft-card' })).join('')}</div>
    <div class="harbour-strip">${HARBOURS.map((h, i) => `<span class="${i < litHarbours ? 'lit' : ''}">${i + 1}. ${esc(h.name)}</span>`).join('')}</div>
    ${relicChoices.length ? `<h3>…and choose a relic (36 to collect)</h3>
    <div class="relic-row">${relicChoices.map((r) => `<button class="relic" data-action="draft-relic" data-relic="${r.id}">
      ${suitShape(suitById(r.suit), 26)}<b>${esc(r.name)}</b><span>${esc(r.text)}</span></button>`).join('')}</div>` : ''}
  </section>`;
}

export function rivalSelectHTML(title) {
  return `<section class="panel rivals">
    <h2>${esc(title)} — 18 rival keepers</h2>
    <div class="rival-grid">${RIVALS.map((r) => `<button class="rival-pick" data-action="pick-rival" data-rival="${r.id}">
      ${rivalPortrait(r, 56)}<b>${esc(r.name)}</b><span>${esc(r.title)}</span>
      <small>Light ${r.hp} · ${suitById(r.affinity).name} keeper</small></button>`).join('')}</div>
    <button class="btn ghost" data-action="quit">Back to title</button>
  </section>`;
}

export function endingsHTML(seen) {
  const cell = (e) => `<div class="ending ${e.kind} ${seen.includes(e.id) ? 'seen' : 'unseen'}">
    <div class="ending-mark">${e.kind === 'win' ? '✦ VICTORY' : '✧ DEFEAT'}</div>
    <b>${seen.includes(e.id) ? esc(e.name) : 'Undiscovered ending'}</b>
    <span>${seen.includes(e.id) ? esc(e.text) : 'Sail further to reveal this fate.'}</span></div>`;
  return `<section class="panel endings">
    <h2>Endings of the Crossing — ${seen.length}/12 found</h2>
    <p class="density">Six ways the light survives. Six ways it goes out. Both are shown here, win and loss alike.</p>
    <div class="ending-grid">${ENDINGS.map(cell).join('')}</div>
    <button class="btn ghost" data-action="quit">Back to title</button>
  </section>`;
}

// A harbour lighthouse, lit or dark — the two shores of every duel.
export function lighthouseSVG(lit) {
  const lamp = lit
    ? `<circle cx="60" cy="34" r="13" fill="#ffd97a"/><circle cx="60" cy="34" r="24" fill="#ffd97a" opacity=".28"/>
       <polygon points="60,34 118,14 118,54" fill="#ffd97a" opacity=".30"/>
       <polygon points="60,34 2,14 2,54" fill="#ffd97a" opacity=".30"/>`
    : `<circle cx="60" cy="34" r="10" fill="#33475c"/><path d="M46 22 Q60 6 78 20" stroke="#5b7a94" stroke-width="3" fill="none" opacity=".7"/>`;
  const stars = lit ? '' : '<circle cx="18" cy="16" r="1.8" fill="#cfe3f2"/><circle cx="98" cy="10" r="1.5" fill="#cfe3f2"/><circle cx="84" cy="30" r="1.3" fill="#cfe3f2"/>';
  return `<svg class="lighthouse" viewBox="0 0 120 150" aria-hidden="true">
    <rect width="120" height="150" fill="${lit ? '#1d425f' : '#0a1622'}"/>${stars}${lamp}
    <polygon points="48,150 54,48 66,48 72,150" fill="${lit ? '#e8dcc0' : '#5b6b7a'}"/>
    <polygon points="51,104 69,104 70,124 50,124" fill="${lit ? '#c0392b' : '#3d4a57'}"/>
    <polygon points="53,66 67,66 68,84 52,84" fill="${lit ? '#c0392b' : '#3d4a57'}"/>
    <rect x="50" y="24" width="20" height="22" fill="#14202e" stroke="#c9a227" stroke-width="2"/>
    <polygon points="46,24 74,24 60,8" fill="#14202e"/>
    <path d="M0 140 Q 20 130 40 140 T 80 140 T 120 140 V150 H0Z" fill="${lit ? '#175e59' : '#10293f'}"/>
  </svg>`;
}

function shorePanel(won, { rival, score, ending, detail, active }) {
  const e = ending || ENDINGS.find((x) => x.kind === (won ? 'win' : 'loss'));
  return `<div class="shore ${won ? 'won' : 'lost'} ${active ? 'active' : 'other'}">
    <div class="result-burst">${won ? '✦ ✦ ✦' : '✧'}</div>
    <h2 class="result-word">${won ? 'VICTORY' : 'DEFEAT'}</h2>
    <p class="shore-line">${won ? 'The light holds — the fleet comes home.' : 'Your light is out — dark water takes the stair.'}</p>
    ${lighthouseSVG(won)}
    <p class="density">${esc(detail)}</p>
    <div class="result-vs">${rivalPortrait(rival, 64)}
      <div><b>${esc(rival.name)}</b><br><span>${esc(rival.title)}</span><br>
      <span>Final score <b>${score}</b></span></div></div>
    <div class="ending seen ${e.kind}"><div class="ending-mark">${e.kind === 'win' ? '✦ ENDING' : '✧ ENDING'}</div>
      <b>${esc(e.name)}</b><span>${esc(e.text)}</span></div>
  </div>`;
}

export function resultHTML({ won, rival, score, ending, detail }) {
  const otherEnding = ENDINGS.find((x) => x.kind === (won ? 'loss' : 'win'));
  const mine = shorePanel(won, { rival, score, ending, detail, active: true });
  const other = shorePanel(!won, {
    rival, score, ending: otherEnding, active: false,
    detail: won ? 'Had the last lane fallen the other way…' : 'The shore you sail for next time…',
  });
  const gallery = ENDINGS.map((e) =>
    `<span class="gallery-cell ${e.kind}" title="${esc(e.name)}">${e.kind === 'win' ? '✦' : '✧'} ${esc(e.name)}</span>`).join('');
  return `<section class="panel result ${won ? 'won' : 'lost'}">
    <div class="shores">${won ? mine + other : other + mine}</div>
    <p class="density">12 endings in the gallery — 6 victory, 6 defeat</p>
    <div class="gallery-row">${gallery}</div>
    <div class="result-actions">
      <button class="btn primary big" data-action="continue">Continue</button>
      <button class="btn" data-action="endings">Endings gallery</button>
      <button class="btn ghost" data-action="quit">Title</button>
    </div>
  </section>`;
}

export const relicById = (id) => RELICS.find((r) => r.id === id);
