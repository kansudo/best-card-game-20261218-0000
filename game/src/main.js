// The Ninth Harbour — game controller: screens, modes, campaign run,
// keyboard + mouse input, saved progress, and fixed ?shot= states so
// screenshots are reproducible renders of the real game.
import { ALL_CARDS, cardById, buildDeck, mulberry32, hashSeed, shuffled } from './cards.js';
import { RIVALS, HARBOURS, WEATHERS, RELICS, ENDINGS, PUZZLES } from './world.js';
import { newDuel, playCard, resolveRound, nextRound, scoreOf } from './engine.js';
import { rivalIntent, hintPlan } from './ai.js';
import { duelHTML, titleHTML, esc } from './render.js';
import { chartHTML, draftHTML, rivalSelectHTML, endingsHTML, resultHTML, relicById } from './screens.js';
import { sfx } from './audio.js';

const app = document.getElementById('app');
const save = JSON.parse(localStorage.getItem('ninth-harbour') || '{"endings":[],"best":0}');
const persist = () => localStorage.setItem('ninth-harbour', JSON.stringify(save));

let screen = 'title';
let duel = null, ui = {}, run = null, pending = null;
const rngNow = () => mulberry32((Math.random() * 2 ** 31) | 0);

function render() {
  if (screen === 'title') app.innerHTML = titleHTML({ endingsSeen: save.endings.length });
  else if (screen === 'duel') app.innerHTML = duelHTML(duel, { ...ui, score: scoreOf(duel) + (run?.score || 0) });
  else if (screen === 'chart') app.innerHTML = chartHTML(run);
  else if (screen === 'draft') app.innerHTML = draftHTML(pending.title, pending.subtitle, pending.cards, pending.relics || [], pending.lit || 0);
  else if (screen === 'rivals') app.innerHTML = rivalSelectHTML(pending.title);
  else if (screen === 'endings') app.innerHTML = endingsHTML(save.endings);
  else if (screen === 'result') app.innerHTML = resultHTML(pending);
}

function startDuel(rival, opts = {}) {
  const rng = opts.rng || rngNow();
  duel = newDuel({
    rng, rival,
    weather: opts.weather || WEATHERS[Math.floor(rng() * WEATHERS.length)],
    playerDeck: opts.deck || run?.deck,
    relics: run?.relics?.map(relicById) || [],
    playerHp: opts.playerHp || (run?.mode === 'hardcore' ? run.hp : 30),
    puzzle: opts.puzzle || null,
  });
  if (opts.setup) opts.setup(duel);
  duel.intent = opts.puzzle ? [] : rivalIntent(duel);
  ui = { selected: null, hint: null, message: opts.message || '', showClash: false };
  screen = 'duel';
  sfx.deal();
  render();
}

function floatDamage(text, x, y) {
  const el = document.createElement('div');
  el.className = 'float-dmg'; el.textContent = text;
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1250);
}

function endRound() {
  if (!duel || duel.phase !== 'play') return;
  duel.phase = 'clash';
  for (const step of duel.intent) playCard(duel, 'foe', step.cardId, step.laneId);
  sfx.flip();
  render();
  setTimeout(() => {
    const report = resolveRound(duel);
    ui.showClash = true; ui.selected = null; ui.hint = null;
    sfx.clash();
    if (duel.combos.some((c) => c.who === 'player')) sfx.combo();
    const toFoe = report.lanes.reduce((a, l) => a + l.dmgToFoe, 0) + report.comboDamage.toFoe;
    const toMe = report.lanes.reduce((a, l) => a + l.dmgToPlayer, 0) + report.comboDamage.toPlayer;
    if (toFoe) { floatDamage(`−${toFoe}`, innerWidth * 0.62, 120); }
    if (toMe) { floatDamage(`−${toMe}`, innerWidth * 0.3, innerHeight - 260); sfx.hurt(); }
    ui.message = duel.combos.length
      ? `Combos! ${duel.combos.map((c) => c.name).join(', ')}.`
      : `Clash: rival −${toFoe} light, you −${toMe}.`;
    render();
    setTimeout(() => {
      ui.showClash = false;
      if (duel.winner) finishDuel();
      else { nextRound(duel); duel.intent = rivalIntent(duel); ui.message = 'New round — read the rival intent and counter it.'; sfx.deal(); render(); }
    }, 1500);
  }, 650);
}

function pickEnding(won) {
  const pool = ENDINGS.filter((e) => e.kind === (won ? 'win' : 'loss'));
  const idx = run ? Math.min(pool.length - 1, run.harbour + (won ? 0 : 0)) : Math.floor(Math.random() * pool.length);
  const ending = pool[Math.abs(idx) % pool.length];
  if (!save.endings.includes(ending.id)) { save.endings.push(ending.id); persist(); }
  return ending;
}

function finishDuel() {
  const won = duel.winner === 'player';
  const score = scoreOf(duel) + (run?.score || 0);
  if (score > save.best) { save.best = score; persist(); }
  won ? sfx.win() : sfx.lose();
  if (run && (run.mode === 'campaign' || run.mode === 'hardcore')) {
    run.score += scoreOf(duel);
    if (run.mode === 'hardcore') run.hp = Math.max(1, duel.player.hp);
    const finalKeeper = run.harbour === 8 && run.keeper === 1;
    pending = {
      won, rival: duel.rival, score,
      ending: finalKeeper || !won ? pickEnding(won && finalKeeper) : null,
      detail: won
        ? (finalKeeper ? 'The Ninth Harbour is lit. All 18 keepers beaten across 9 harbours.'
          : `${duel.rival.name} dims their lamp and lets you pass. Draft a card and a relic.`)
        : `${duel.rival.name} keeps the harbour. Your crossing ends at ${HARBOURS[run.harbour].name}.`,
      after: won && !finalKeeper ? 'draft' : 'title',
    };
    if (!won || finalKeeper) run = null;
  } else {
    pending = {
      won, rival: duel.rival, score, ending: pickEnding(won),
      detail: won ? `You out-read ${duel.rival.name} across ${duel.round} rounds.`
        : `${duel.rival.name} read you better. Study the intent markers and return.`,
      after: 'title',
    };
    run = null;
  }
  screen = 'result';
  render();
}

function startRun(mode) {
  const rng = rngNow();
  run = { mode, harbour: 0, keeper: 0, hp: 30, score: 0, deck: buildDeck(rng, 'flame'), relics: [] };
  screen = 'chart';
  render();
}
function offerDraft() {
  const rng = rngNow();
  const cards = shuffled(ALL_CARDS.filter((c) => c.rank >= 4), rng).slice(0, 3).map((c) => c.id);
  const relics = shuffled(RELICS.filter((r) => !run.relics.includes(r.id)), rng).slice(0, 3);
  pending = {
    title: 'Draft — grow your deck from the 288',
    subtitle: `Deck ${run.deck.length} cards · relics ${run.relics.length}/36 · next harbour ${HARBOURS[run.harbour].name}`,
    cards, relics, pickedCard: false, pickedRelic: false, lit: run.harbour,
  };
  screen = 'draft';
  render();
}
function advanceRun() {
  run.keeper += 1;
  if (run.keeper > 1) { run.keeper = 0; run.harbour += 1; }
  if (run.harbour > 8) { run = null; screen = 'title'; render(); return; }
  offerDraft();
}

function startMode(mode) {
  sfx.pick();
  if (mode === 'campaign' || mode === 'hardcore') return startRun(mode);
  if (mode === 'quick') { pending = { title: 'Quick Duel', then: 'duel' }; screen = 'rivals'; return render(); }
  if (mode === 'draft') {
    run = { mode: 'draft', harbour: 0, keeper: 0, hp: 30, score: 0, deck: [], relics: [], picks: 0 };
    return offerDraftPick();
  }
  if (mode === 'daily') {
    const today = new Date().toISOString().slice(0, 10);
    const rng = mulberry32(hashSeed(`ninth-${today}`));
    const rival = RIVALS[Math.floor(rng() * RIVALS.length)];
    return startDuel(rival, { rng, message: `Daily Tide ${today} — same duel for every keeper today.` });
  }
  if (mode === 'puzzle') {
    const p = PUZZLES[Math.floor(Math.random() * PUZZLES.length)];
    return startDuel(RIVALS[17], {
      puzzle: p, weather: WEATHERS[0],
      message: `Puzzle Lantern — ${p.name} (1 of 9): sink the rival light (${p.foeHp}) in ONE round, or yours goes out. Counter every lane!`,
      setup: (d) => p.lanes.forEach((id, i) => { d.lanes[i].foe = id; }),
    });
  }
}
function offerDraftPick() {
  const rng = rngNow();
  pending = {
    title: `Draft Crossing — pick ${run.picks + 1} of 15`,
    subtitle: 'Build a deck from the 288 cards. Watch your suit curve and oil costs.',
    cards: shuffled(ALL_CARDS, rng).slice(0, 3).map((c) => c.id), relics: [],
  };
  screen = 'draft';
  render();
}

app.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const action = el.dataset.action;
  if (action === 'mode') startMode(el.dataset.mode);
  else if (action === 'quit') { screen = 'title'; run = null; render(); }
  else if (action === 'endings') { screen = 'endings'; render(); }
  else if (action === 'sail') startDuel(HARBOURS[run.harbour].rivals[run.keeper]);
  else if (action === 'pick-rival') {
    const rival = RIVALS.find((r) => r.id === el.dataset.rival);
    startDuel(rival, run?.mode === 'draft' ? { deck: run.deck } : {});
    if (run?.mode === 'draft') run = null;
  } else if (action === 'card') {
    ui.selected = ui.selected === el.dataset.card ? null : el.dataset.card;
    sfx.pick(); render();
  } else if (action === 'lane') {
    if (ui.selected && playCard(duel, 'player', ui.selected, el.dataset.lane)) {
      sfx.play(); ui.selected = null; ui.hint = null;
      ui.message = 'Card committed. Play more, or ring the bell to clash.';
    }
    render();
  } else if (action === 'hint') {
    ui.hint = hintPlan(duel);
    ui.message = ui.hint.length
      ? `Hint: ${ui.hint.map((h) => `${cardById(h.cardId).short} → ${h.laneId}`).join(' · ')}`
      : 'Hint: hold your cards this round.';
    sfx.pick(); render();
  } else if (action === 'end-round') endRound();
  else if (action === 'draft-card') {
    sfx.pick();
    if (run?.mode === 'draft') {
      run.deck.push(el.dataset.card); run.picks += 1;
      if (run.picks >= 15) { pending = { title: 'Draft Crossing — choose your rival', then: 'duel' }; screen = 'rivals'; render(); }
      else offerDraftPick();
    } else if (!pending.pickedCard) {
      run.deck.push(el.dataset.card); pending.pickedCard = true;
      if (pending.pickedRelic) { screen = 'chart'; render(); } else render();
    }
  } else if (action === 'draft-relic') {
    if (!pending.pickedRelic) {
      run.relics.push(el.dataset.relic); pending.pickedRelic = true; sfx.combo();
      if (pending.pickedCard) { screen = 'chart'; render(); } else render();
    }
  } else if (action === 'continue') {
    if (pending.after === 'draft') advanceRun();
    else { screen = 'title'; render(); }
  }
});

document.addEventListener('keydown', (ev) => {
  if (screen !== 'duel' || !duel || duel.phase !== 'play') return;
  const n = parseInt(ev.key, 10);
  if (n >= 1 && n <= duel.player.hand.length) {
    ui.selected = duel.player.hand[n - 1]; sfx.pick(); render();
  } else if (['q', 'w', 'e'].includes(ev.key.toLowerCase()) && ui.selected) {
    const lane = duel.lanes['qwe'.indexOf(ev.key.toLowerCase())];
    if (playCard(duel, 'player', ui.selected, lane.id)) { sfx.play(); ui.selected = null; }
    render();
  } else if (ev.key.toLowerCase() === 'h') {
    ui.hint = hintPlan(duel); render();
  } else if (ev.key === 'Enter') endRound();
});

// ---- fixed screenshot states (real game states, seeded) ----
function shotState(name) {
  const rng = mulberry32(20261218);
  if (name === 'cover') { screen = 'title'; render(); return; }
  if (name === 'duel') {
    run = { mode: 'campaign', harbour: 4, keeper: 1, hp: 30, score: 1240, deck: buildDeck(rng, 'flame'), relics: ['relic-suitPower-flame', 'relic-comboPlus-tide'] };
    startDuel(RIVALS[9], { rng, weather: WEATHERS.find((w) => w.id === 'w-flame-tide-wild') });
    duel.round = 5; duel.player.hp = 21; duel.foe.hp = 17; duel.player.oil = 5; duel.player.shield = 4;
    duel.player.hand = ['flame-keeper-9', 'tide-bell-8', 'gale-ember-7', 'stone-netter-10', 'flame-gull-6', 'tide-chart-5'];
    duel.intent = [
      { cardId: 'stone-keeper-8', laneId: 'quay' },
      { cardId: 'gale-bell-9', laneId: 'tower' },
      { cardId: 'flame-ember-7', laneId: 'roads' },
    ];
    playCard(duel, 'player', 'flame-keeper-9', 'tower');
    duel.player.oil = 5;
    duel.player.discard = ['gale-gull-6', 'stone-chart-5', 'tide-ember-8'];
    duel.foe.discard = ['flame-netter-6', 'gale-keeper-8'];
    duel.player.deck = duel.player.deck.slice(0, 13);
    duel.foe.deck = duel.foe.deck.slice(0, 14);
    ui = { selected: 'tide-bell-8', hint: null, showClash: false,
      message: 'Counter the intent: Flame›Stone›Gale›Tide›Flame. Your Tide Bellringer answers the Flame Emberhand.' };
    duel.combos = [{ name: 'flame chain ×2', bonus: 2, who: 'player' }, { name: 'Harbour run 7-8-9', bonus: 3, who: 'player' }];
    render(); return;
  }
  if (name === 'draft') {
    run = { mode: 'campaign', harbour: 5, keeper: 0, hp: 26, score: 2180, deck: buildDeck(rng, 'tide'), relics: ['relic-suitPower-flame'] };
    pending = {
      title: 'Draft — grow your deck from the 288',
      subtitle: 'Harbour 6 of 9 · Gullmarket ahead · deck 26 cards · relics 1/36',
      cards: ['flame-ember-11', 'tide-keeper-10', 'gale-bell-9'],
      relics: [relicById('relic-counterPlus-tide'), relicById('relic-laneHeal-flame'), relicById('relic-drawOnPlay-gale')],
      pickedCard: false, pickedRelic: false, lit: 5,
    };
    screen = 'draft'; render(); return;
  }
  if (name === 'end') {
    save.endings = ENDINGS.slice(0, 3).concat(ENDINGS.slice(6, 8)).map((e) => e.id);
    pending = {
      won: true, rival: RIVALS[17], score: 3410, ending: ENDINGS[0],
      detail: 'The Ninth Harbour is lit. All 18 keepers beaten across 9 harbours — 288 cards, 36 relics, 24 weathers weathered.',
      after: 'title',
    };
    screen = 'result'; render(); return;
  }
  render();
}
const shot = new URLSearchParams(location.search).get('shot');
if (shot) shotState(shot); else render();
window.__ninth = { get duel() { return duel; }, startMode, endRound };
