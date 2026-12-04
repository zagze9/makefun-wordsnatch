// The game state machine. WORDSNATCH is a turn-based tile game: on your turn do exactly one of —
//
//   FLIP   draw the next tile from the bag into the centre pool (a pass with an empty bag),
//   CLAIM  spell a word of 3+ letters straight out of the pool, or
//   SNATCH every letter of any word already claimed — yours or Rex's — rearranged, plus at least
//          one pool tile, into a new dictionary word. The word changes boards. Even Rex's.
//
// One action per turn. Two passes in a row with an empty bag end the game; the taller word pile
// wins. Every action appends to the move log, which the play-by-play panel renders as feedback.

import { createBag, BAG_SIZE } from './bag.js';
import { letterCounts, covers, claimRefusal, snatchRefusal, findSnatchBase } from './rules.js';

export const YOU = 0;
export const REX = 1;

export function createGame(seed, names) {
  const random = undefined; // engine takes the random stream via deal(); see below
  return { seed, names, ...deal(seed, names) };
}

function deal(seed, names) {
  const state = {
    seed,
    names,
    bag: [],
    pool: new Array(26).fill(0),
    poolSize: 0,
    bagLeft: 0,
    players: [
      { name: names[0], human: true, words: [] },
      { name: names[1], human: false, words: [] },
    ],
    turn: YOU,
    passesInRow: 0,
    over: false,
    winner: null,
    log: [],
  };
  // A fresh bag is created lazily in begin(state, random) so the caller owns the stream.
  return { state, begin };
}

/** Shuffle the bag with the caller's random stream and log the opening line. */
export function begin(state, random) {
  state.bag = createBag(random);
  state.bagLeft = state.bag.length;
  // "You move first" but "Rex moves first": the human seat reads as a name, the house as third person.
  state.log.push({ kind: 'note', text: `${state.bagLeft} tiles in the bag. ${state.names[state.turn]} ${state.turn === YOU ? 'move' : 'moves'} first.` });
  return state;
}

export function poolCounts(state) {
  return state.pool;
}

export function poolLetters(state) {
  const letters = [];
  for (let i = 0; i < 26; i += 1) {
    for (let k = 0; k < state.pool[i]; k += 1) letters.push(String.fromCharCode(97 + i));
  }
  return letters;
}

export function scoreOf(player) {
  return player.words.reduce((sum, w) => sum + w.length, 0);
}

export function longestOf(player) {
  let best = 0;
  for (const w of player.words) best = Math.max(best, w.length);
  return best;
}

function log(state, entry) {
  state.log.push(entry);
}

function afterAction(state, acted) {
  if (acted) state.passesInRow = 0;
  if (!state.over && state.bagLeft === 0 && state.poolSize === 0) endGame(state);
  return state;
}

function endGame(state) {
  state.over = true;
  const you = scoreOf(state.players[YOU]);
  const rex = scoreOf(state.players[REX]);
  if (you !== rex) state.winner = you > rex ? YOU : REX;
  else state.winner = longestOf(state.players[YOU]) > longestOf(state.players[REX]) ? YOU : longestOf(state.players[REX]) > 0 ? REX : null;
  log(state, { kind: 'note', text: state.winner === null ? 'A dead heat. The table is cleared.' : `${state.names[state.winner]} ${state.winner === YOU ? 'take' : 'takes'} the table.` });
}

export function flip(state) {
  if (state.over) return { ok: false, reason: 'the game is over' };
  if (state.bagLeft === 0) return pass(state);
  // The bag holds Scrabble-style uppercase tiles; the pool, the words and the dictionary are
  // lowercase, so a tile is lowercased the moment it leaves the bag.
  const letter = state.bag.pop().toLowerCase();
  state.bagLeft -= 1;
  state.pool[letter.charCodeAt(0) - 97] += 1;
  state.poolSize += 1;
  state.passesInRow = 0;
  log(state, { kind: 'flip', who: state.turn, letter });
  if (state.bagLeft === 0) log(state, { kind: 'note', text: 'The bag is empty. Claim what you can, or pass twice to end the game.' });
  nextTurn(state);
  return { ok: true, letter };
}

export function pass(state) {
  if (state.over) return { ok: false, reason: 'the game is over' };
  state.passesInRow += 1;
  log(state, { kind: 'pass', who: state.turn });
  if (state.bagLeft === 0 && state.passesInRow >= 2) endGame(state);
  else nextTurn(state);
  return { ok: true };
}

/** Claim `word` for the player on turn. Returns {ok, word} or {ok:false, reason}. */
export function claim(state, word) {
  if (state.over) return { ok: false, reason: 'the game is over' };
  const refusal = claimRefusal(word, state.pool);
  if (refusal) return { ok: false, reason: refusal };
  for (let i = 0; i < word.length; i += 1) {
    const idx = word.charCodeAt(i) - 97;
    state.pool[idx] -= 1;
    state.poolSize -= 1;
  }
  state.players[state.turn].words.push(word);
  log(state, { kind: 'claim', who: state.turn, word });
  nextTurn(state);
  return afterAction(state, true), { ok: true, word };
}

/** Snatch `word` (auto-picking the largest base it consumes) for the player on turn. */
export function snatch(state, word) {
  if (state.over) return { ok: false, reason: 'the game is over' };
  const refusal = snatchRefusal(word, state.players, state.pool);
  if (refusal) return { ok: false, reason: refusal };
  const base = findSnatchBase(word, state.players);
  // Remove the base word from its owner's board and the extra letters from the pool.
  const owner = base.owner;
  const ownedIndex = state.players[owner].words.indexOf(base.base);
  state.players[owner].words.splice(ownedIndex, 1);
  const baseCounts = letterCounts(base.base);
  const taken = [];
  for (let i = 0; i < 26; i += 1) {
    const extra = wordCounts(word)[i] - baseCounts[i];
    for (let k = 0; k < extra; k += 1) taken.push(String.fromCharCode(97 + i));
  }
  for (const letter of taken) {
    const idx = letter.charCodeAt(0) - 97;
    state.pool[idx] -= 1;
    state.poolSize -= 1;
  }
  state.players[state.turn].words.push(word);
  log(state, { kind: 'snatch', who: state.turn, word, base: base.base, victim: owner, taken: taken.join('') });
  nextTurn(state);
  return afterAction(state, true), { ok: true, word, base: base.base, victim: owner };
}

function nextTurn(state) {
  state.turn = state.turn === YOU ? REX : YOU;
}

// wordCounts helper kept below the exports to avoid a forward-reference in snatch()'s hot path.
function wordCounts(word) {
  return letterCounts(word);
}

export { BAG_SIZE, covers };
