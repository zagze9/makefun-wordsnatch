// Rex's brain: how the house player picks its one action each turn. Rex is a greedy
// table-hound, not a search engine — it reads the same board a person does.
//
//   1. SNATCH when it can: every owned word (yours or its own) plus one or two pool
//      tiles rearranged into a longer dictionary word. Stealing YOUR word beats
//      extending its own — that is the point of the game.
//   2. CLAIM the longest word the pool can spell, once the pool is rich enough to be
//      worth raiding (4+ letters, or the pool is crowded).
//   3. FLIP otherwise: feed the table and wait for a steal.
//
// Ties break on the game's own random stream, so a seed always plays the same game.

import { DICTIONARY, letterCounts, covers } from './rules.js';

// One bucket per word length: Rex only ever scans lengths it could use this turn.
const BY_LENGTH = new Map();
for (const word of DICTIONARY) {
  if (word.length < 4) continue; // 3-letter claims rarely pay; Rex ignores them
  let bucket = BY_LENGTH.get(word.length);
  if (!bucket) BY_LENGTH.set(word.length, (bucket = []));
  bucket.push(word);
}

/** Every { word, base, owner } snatch on the table right now, best last. */
function snatchOptions(state) {
  const pool = state.pool;
  const options = [];
  for (let p = 0; p < state.players.length; p += 1) {
    for (const base of state.players[p].words) {
      const baseCounts = letterCounts(base);
      for (const extra of [1, 2]) {
        for (const word of BY_LENGTH.get(base.length + extra) ?? []) {
          const wordCounts = letterCounts(word);
          if (!covers(wordCounts, baseCounts)) continue;
          let ok = true;
          for (let i = 0; i < 26; i += 1) {
            const need = wordCounts[i] - baseCounts[i];
            if (need > pool[i]) { ok = false; break; }
          }
          if (ok) options.push({ kind: 'snatch', word, base, owner: p });
        }
      }
    }
  }
  return options;
}

/** The longest word the pool alone can spell (Rex never claims below 4 letters). */
function bestClaim(state, random) {
  const pool = state.pool;
  let best = null;
  let bestLen = 3;
  for (const [len, bucket] of BY_LENGTH) {
    if (len <= bestLen) continue; // buckets ascend; keep the longest found so far
    for (const word of bucket) {
      if (!covers(pool, letterCounts(word))) continue;
      best = { kind: 'claim', word };
      bestLen = len;
      break; // one word per length is enough; longer buckets override it
    }
  }
  if (best === null) return null;
  return best;
}

/**
 * Rex's move for the current `state`, or null when the board gives it nothing
 * (an empty pool with an empty bag). `random` is the game's stream.
 */
export function rexMove(state, random) {
  const steals = snatchOptions(state);
  if (steals.length > 0) {
    // Longest steal wins; a steal off YOUR board beats an equal one off Rex's.
    steals.sort((a, b) => {
      const len = b.word.length - a.word.length;
      if (len !== 0) return len;
      const victim = (a.owner === 0 ? 1 : 0) - (b.owner === 0 ? 1 : 0);
      if (victim !== 0) return victim;
      return random() < 0.5 ? -1 : 1;
    });
    return steals[0];
  }
  const claim = bestClaim(state, random);
  if (claim !== null) {
    const crowded = state.poolSize >= 7;
    if (claim.word.length >= 5 || crowded) return claim;
  }
  if (state.bagLeft > 0) return { kind: 'flip' };
  if (claim !== null) return claim; // the bag is gone: take what is left
  return null;
}
