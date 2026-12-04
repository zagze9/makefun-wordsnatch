// The rules of the table, as checker functions that answer with a plain-language reason when a
// move is refused. Everything the player is told about an illegal word comes from here, so the
// feedback always names the exact tiles that were missing or the rule that was bent.
//
// A CLAIM spells a word of 3+ letters straight out of the centre pool.
// A SNATCH rearranges every letter of a word already on a player's board plus at least one pool
// tile into a NEW dictionary word, and takes the word for yourself — even from Rex.

import WORDS from '../vendor/wordlist.min.js';

export const DICTIONARY = new Set(WORDS);
export const MIN_CLAIM = 3;

const A = 'a'.charCodeAt(0);

export function letterCounts(word) {
  const counts = new Array(26).fill(0);
  for (let i = 0; i < word.length; i += 1) counts[word.charCodeAt(i) - A] += 1;
  return counts;
}

/** True when `superCounts` has at least every letter `subCounts` asks for. */
export function covers(superCounts, subCounts) {
  for (let i = 0; i < 26; i += 1) {
    if (subCounts[i] > superCounts[i]) return false;
  }
  return true;
}

export function isWord(word) {
  return DICTIONARY.has(word);
}

/** Why `word` cannot be claimed from the pool; null when it can. */
export function claimRefusal(word, poolCounts) {
  if (word.length < MIN_CLAIM) return `a claim needs at least ${MIN_CLAIM} letters`;
  if (!isWord(word)) return `${word.toUpperCase()} is not in the game's dictionary`;
  const needed = letterCounts(word);
  for (let i = 0; i < 26; i += 1) {
    if (needed[i] > poolCounts[i]) {
      const letter = String.fromCharCode(A + i);
      const short = needed[i] - poolCounts[i];
      return short === 1
        ? `the pool has no ${letter.toUpperCase()} for ${word.toUpperCase()}`
        : `the pool is ${short} ${letter.toUpperCase()}s short for ${word.toUpperCase()}`;
    }
  }
  return null;
}

/**
 * The base word a snatch of `word` would consume: an owned word whose every letter the new word
 * uses, at least one letter longer. When several qualify the largest base wins — it empties the
 * most from its victim's board. Returns { base, owner } or null.
 */
export function findSnatchBase(word, players) {
  let best = null;
  for (let p = 0; p < players.length; p += 1) {
    for (const owned of players[p].words) {
      if (word.length <= owned.length) continue;
      const ownedCounts = letterCounts(owned);
      const wordCounts = letterCounts(word);
      if (!covers(wordCounts, ownedCounts)) continue;
      if (best === null || owned.length > best.base.length) best = { base: owned, owner: p };
    }
  }
  return best;
}

/** Why `word` cannot be snatched; null when it can. `players` is searched for the base word. */
export function snatchRefusal(word, players, poolCounts) {
  if (word.length < MIN_CLAIM) return `a snatch needs at least ${MIN_CLAIM} letters`;
  if (!isWord(word)) return `${word.toUpperCase()} is not in the game's dictionary`;
  const base = findSnatchBase(word, players);
  if (base === null) {
    return 'a snatch uses every letter of a word already claimed, plus at least one pool tile — like TALES + L → STALL';
  }
  const baseCounts = letterCounts(base.base);
  const needed = letterCounts(word);
  for (let i = 0; i < 26; i += 1) {
    const extra = needed[i] - baseCounts[i];
    if (extra > poolCounts[i]) {
      const letter = String.fromCharCode(A + i);
      const short = extra - poolCounts[i];
      return short === 1
        ? `the pool has no ${letter.toUpperCase()} to add to ${base.base.toUpperCase()}`
        : `the pool is ${short} ${letter.toUpperCase()}s short to add to ${base.base.toUpperCase()}`;
    }
  }
  return null;
}
