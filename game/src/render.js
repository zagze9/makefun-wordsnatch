// Rendering: one pure function per region of the table, plus a render() that
// refreshes them all from the game state. No game logic lives here — the DOM is
// a picture of the state, and every number on screen is read straight from it.

import { YOU, REX, scoreOf } from './engine.js';

const TILE_CLASS = { flip: 'flip', claim: 'claim', snatch: 'snatch', pass: 'pass', note: 'note' };

function el(id) {
  return document.getElementById(id);
}

function tileFace(letter) {
  const t = document.createElement('span');
  t.className = 'tile';
  t.textContent = letter.toUpperCase();
  return t;
}

/** The centre pool: one face-up tile per letter still on the table. */
function renderPool(state) {
  const wrap = el('pool-tiles');
  wrap.replaceChildren();
  for (let i = 0; i < 26; i += 1) {
    for (let k = 0; k < state.pool[i]; k += 1) wrap.appendChild(tileFace(String.fromCharCode(97 + i)));
  }
  if (state.poolSize === 0) {
    const empty = document.createElement('span');
    empty.className = 'pool-empty';
    empty.textContent = state.bagLeft > 0 ? 'the pool is empty — flip a tile' : 'the table is bare';
    wrap.appendChild(empty);
  }
}

function boardCard(boardId, player, state, clickable, ownerLabel) {
  const card = el(boardId);
  card.querySelector('.score').textContent = String(scoreOf(player));
  const words = card.querySelector('.words');
  words.replaceChildren();
  if (player.words.length === 0) {
    const none = document.createElement('span');
    none.className = 'no-words';
    none.textContent = 'no words yet';
    words.appendChild(none);
    return;
  }
  for (const word of player.words) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'word-chip';
    chip.textContent = word.toUpperCase();
    chip.title = clickable
      ? ownerLabel
        ? `snatch ${word.toUpperCase()} from ${ownerLabel} — add a tile to make it yours`
        : `load ${word.toUpperCase()} — add a tile to snatch it`
      : '';
    if (clickable) chip.dataset.word = word;
    words.appendChild(chip);
  }
}

/** Whose turn it is, how many tiles are left, and what the player may do. */
function renderStatus(state, waiting) {
  const banner = el('turn-banner');
  if (state.over) {
    banner.textContent = 'game over';
  } else if (waiting) {
    banner.textContent = `${state.names[state.turn]} is thinking…`;
  } else {
    banner.textContent = `${state.names[state.turn]} to move`;
  }
  el('bag-count').textContent = `${state.bagLeft} tiles in the bag`;
  const flip = el('flip');
  flip.textContent = state.bagLeft > 0 ? 'FLIP A TILE' : 'PASS';
  flip.disabled = state.over || waiting;
  el('pass').disabled = state.over || waiting || state.bagLeft === 0;
  el('word-input').disabled = state.over || waiting;
}

/** The play-by-play panel: every action, newest last, auto-scrolled into view. */
function renderLog(state) {
  const list = el('log');
  list.replaceChildren();
  for (const entry of state.log) list.appendChild(logLine(entry, state));
  list.lastElementChild?.scrollIntoView({ block: 'end' });
}

/** "You flip" but "Rex flips": the human seat reads as a name, the house player as third person. */
function verb(state, entry, base) {
  if (entry.who === YOU) return base;
  return base.endsWith('s') ? `${base}es` : `${base}s`; // pass -> passes
}

function logLine(entry, state) {
  const li = document.createElement('li');
  li.className = `log-${TILE_CLASS[entry.kind] ?? 'note'}`;
  const who = entry.who !== undefined ? state.names[entry.who] : null;
  switch (entry.kind) {
    case 'flip':
      li.textContent = `${who} ${verb(state, entry, 'flip')} ${entry.letter.toUpperCase()} into the pool`;
      break;
    case 'pass':
      li.textContent = `${who} ${verb(state, entry, 'pass')}`;
      break;
    case 'claim':
      li.textContent = `${who} ${verb(state, entry, 'claim')} ${entry.word.toUpperCase()}`;
      break;
    case 'snatch': {
      const whose = entry.victim === YOU ? 'your' : `${state.names[entry.victim]}'s`;
      const own = entry.who === YOU ? 'your' : 'his';
      li.textContent = entry.victim === entry.who
        ? `${who} ${verb(state, entry, 'snatch')} ${own} own ${entry.base.toUpperCase()} into ${entry.word.toUpperCase()}`
        : `${who} ${verb(state, entry, 'snatch').toUpperCase()} ${whose} ${entry.base.toUpperCase()} into ${entry.word.toUpperCase()}`;
      break;
    }
    default:
      li.textContent = entry.text;
  }
  return li;
}

/** Both boards, the pool, the log and the controls, from one state. */
export function render(state, opts) {
  const waiting = opts?.waiting ?? false;
  renderPool(state);
  boardCard('board-you', state.players[YOU], state, !state.over && !waiting, '');
  boardCard('board-rex', state.players[REX], state, !state.over && !waiting, state.names[REX]);
  renderStatus(state, waiting);
  renderLog(state);
  const you = scoreOf(state.players[YOU]);
  const rex = scoreOf(state.players[REX]);
  el('score-you').textContent = String(you);
  el('score-rex').textContent = String(rex);
}

/** The live hint under the word input: what Enter would do, in plain words. */
export function renderHint(state, draft, preview) {
  const hint = el('hint');
  hint.className = 'hint';
  if (state.over) {
    hint.textContent = 'the game is over — deal a new game';
    return;
  }
  if (!draft) {
    hint.textContent = 'type a word, press Enter — or click any word on the table';
    return;
  }
  if (preview.kind === 'claim') {
    hint.textContent = `Enter to CLAIM ${draft.toUpperCase()} from the pool`;
    hint.classList.add('hint-claim');
  } else if (preview.kind === 'snatch') {
    hint.textContent = `Enter to SNATCH — ${preview.base.toUpperCase()} + ${preview.added.toUpperCase()} becomes ${draft.toUpperCase()}`;
    hint.classList.add('hint-snatch');
  } else {
    hint.textContent = preview.reason;
    hint.classList.add('hint-no');
  }
}

/** The end-of-game overlay: who took the table and what each pile is worth. */
export function renderEnd(state) {
  const overlay = el('overlay');
  const card = el('overlay-card');
  if (!state.over) {
    overlay.classList.add('hidden');
    return;
  }
  const you = scoreOf(state.players[YOU]);
  const rex = scoreOf(state.players[REX]);
  const won = state.winner === YOU;
  const dead = state.winner === null;
  card.replaceChildren();
  const h = document.createElement('h2');
  h.textContent = dead ? 'A dead heat' : won ? 'You take the table' : 'Rex takes the table';
  h.className = won ? 'end-you' : dead ? 'end-tie' : 'end-rex';
  card.appendChild(h);
  const p = document.createElement('p');
  p.textContent = `You ${you} — ${rex} Rex · your longest ${longest(state, YOU)} · Rex's longest ${longest(state, REX)}`;
  card.appendChild(p);
  const again = document.createElement('button');
  again.type = 'button';
  again.id = 'again';
  again.textContent = 'DEAL AGAIN';
  card.appendChild(again);
  overlay.classList.remove('hidden');
}

function longest(state, who) {
  const words = state.players[who].words;
  return words.length ? `${Math.max(...words.map((w) => w.length))}-letter ${words.reduce((a, b) => (b.length > a.length ? b : a)).toUpperCase()}` : 'nothing';
}

/** The how-to-play overlay: rules, controls and the twist, always one click away. */
export function renderHowTo(show) {
  el('howto-card').classList.toggle('hidden', !show);
}
