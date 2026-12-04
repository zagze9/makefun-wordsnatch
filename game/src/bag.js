// The tile bag: the classic 98-tile letter frequency (no blanks), shuffled once per game. Tiles
// are drawn from the end, one per flip, into the centre pool.

export const TILE_COUNTS = {
  A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1,
  K: 1, L: 4, M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6,
  U: 4, V: 2, W: 2, X: 1, Y: 2, Z: 1,
};

export const BAG_SIZE = Object.values(TILE_COUNTS).reduce((sum, n) => sum + n, 0);

export function createBag(random) {
  const tiles = [];
  for (const [letter, count] of Object.entries(TILE_COUNTS)) {
    for (let i = 0; i < count; i += 1) tiles.push(letter);
  }
  // Fisher-Yates with the game's own stream: a seed shuffles the same way every time.
  for (let i = tiles.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return tiles;
}
