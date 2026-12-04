// Boot and the turn loop. Wordsnatch is turn-based, so there is no frame loop: the page is a
// picture of the state, repainted after every action. The player types a word (Enter claims or
// snatches it), clicks FLIP A TILE, or clicks a word chip on either board to load it as a draft;
// Rex answers after a short think. ?seed=N fixes the deal; ?shot=start|play|end (with &seed=N)
// stages that screenshot scene instead of starting a live match (see shots.js).
import { YOU, REX, createGame, begin, flip, pass, claim, snatch } from './engine.js';
import { claimRefusal, snatchRefusal, findSnatchBase, letterCounts } from './rules.js';
import { rexMove } from './rex.js';
import { createRandom, randomSeed } from './random.js';
import { render, renderHint, renderEnd, renderHowTo } from './render.js';
import { stageShot } from './shots.js';

const NAMES = ['You', 'Rex'];
const REX_THINK_MS = 900;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);

const input = document.getElementById('word-input');

let state = null;
let random = null;
let waiting = false; // Rex is thinking
let rexTimer = null;

/** A fresh deal on the game's own random stream; the caller owns it from here. */
function deal(seedValue) {
  if (rexTimer !== null) { clearTimeout(rexTimer); rexTimer = null; }
  const game = createGame(seedValue, NAMES);
  state = game.state;
  random = createRandom(seedValue);
  begin(state, random);
  waiting = false;
  input.value = '';
  renderEnd(state); // hides the end overlay while the game is live
  return { state, random };
}

/** Apply one move object ({kind, ...}) to the state, whatever its source. */
function applyMove(mv) {
  if (mv.kind === 'flip') flip(state);
  else if (mv.kind === 'pass') pass(state);
  else if (mv.kind === 'claim') claim(state, mv.word);
  else if (mv.kind === 'snatch') snatch(state, mv.word);
  return state;
}

/** What Enter would do with the current draft, in plain words, for the hint line. */
function previewOf(draft) {
  const word = draft.toLowerCase();
  const claimRefusal = claimRefusalOf(word);
  if (claimRefusal === null) return { kind: 'claim' };
  const base = findSnatchBase(word, state.players);
  if (base !== null) {
    const snatchRefusal = snatchRefusalOf(word);
    if (snatchRefusal === null) {
      const baseCounts = letterCounts(base.base);
      const wordCounts = letterCounts(word);
      let added = '';
      for (let i = 0; i < 26; i += 1) {
        const extra = Math.max(0, wordCounts[i] - baseCounts[i]);
        added += String.fromCharCode(97 + i).repeat(extra);
      }
      return { kind: 'snatch', base: base.base, added };
    }
    return { kind: 'no', reason: snatchRefusal };
  }
  return { kind: 'no', reason: claimRefusal };
}

function claimRefusalOf(word) {
  return claimRefusal(word, state.pool);
}

function snatchRefusalOf(word) {
  return snatchRefusal(word, state.players, state.pool);
}

/** A refused attempt still deserves play-by-play: the reason, in the log, at the moment it happened. */
function logRefusal(word, reason) {
  state.log.push({ kind: 'note', text: `${word.toUpperCase()}: ${reason}` });
}

function paint() {
  render(state, { waiting });
  renderHint(state, input.value.trim(), input.value.trim() ? previewOf(input.value.trim()) : null);
}

function afterYourMove() {
  paint();
  if (state.over) {
    renderEnd(state);
    return;
  }
  if (state.turn === REX) rexTurn();
}

function rexTurn() {
  waiting = true;
  paint();
  rexTimer = setTimeout(() => {
    rexTimer = null;
    applyMove(rexMove(state, random) ?? { kind: 'flip' });
    waiting = false;
    paint();
    if (state.over) renderEnd(state);
  }, REX_THINK_MS);
}

/** Enter with a draft: claim it from the pool, snatch it off a board, or refuse it by name. */
function submitDraft() {
  if (state.over || waiting) return;
  const draft = input.value.trim();
  if (!draft) return;
  const word = draft.toLowerCase();
  const preview = previewOf(word);
  if (preview.kind === 'claim') {
    input.value = '';
    claim(state, word);
  } else if (preview.kind === 'snatch') {
    input.value = '';
    snatch(state, word);
  } else {
    logRefusal(word, preview.reason);
    paint();
    return;
  }
  afterYourMove();
}

// ---- wiring: controls, chips, overlays ----

document.getElementById('flip').addEventListener('click', () => {
  if (state.over || waiting) return;
  input.value = '';
  flip(state);
  afterYourMove();
});

document.getElementById('pass').addEventListener('click', () => {
  if (state.over || waiting) return;
  input.value = '';
  pass(state);
  afterYourMove();
});

input.addEventListener('input', paint);
input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') submitDraft();
  else if (event.key === 'Escape') { input.value = ''; paint(); }
});

// A word chip on either board loads that word as the draft — the steal of Rex's word is one
// click away, which is the whole point of the game.
function chipClick(event) {
  const chip = event.target.closest('.word-chip');
  if (!chip || !chip.dataset.word || state.over || waiting) return;
  input.value = chip.dataset.word;
  input.focus();
  paint();
}
document.getElementById('board-you').addEventListener('click', chipClick);
document.getElementById('board-rex').addEventListener('click', chipClick);

document.getElementById('howto-btn').addEventListener('click', () => renderHowTo(true));
document.getElementById('howto-close').addEventListener('click', () => {
  renderHowTo(false);
  input.focus();
});
document.getElementById('howto-card').addEventListener('click', (event) => {
  if (event.target.id === 'howto-card') renderHowTo(false);
});

// The end overlay's DEAL AGAIN button is created by render.js; delegate on the overlay itself.
document.getElementById('overlay').addEventListener('click', (event) => {
  if (event.target.id === 'again') deal(randomSeed());
});

// ---- boot ----

if (shot) {
  // A screenshot scene plays the real rules forward from a fresh deal, synchronously.
  stageShot(shot, Number.isInteger(seedParam) ? seedParam : 1, {
    deal,
    applyMove,
    random: () => random,
    render: paint,
    renderHowTo,
    renderEnd: () => renderEnd(state),
  });
  window.__shotReady = true;
} else {
  deal(Number.isInteger(seedParam) ? seedParam : randomSeed());
  renderHowTo(true); // the rules are the first thing a new player sees
  paint();
  input.focus();
}
