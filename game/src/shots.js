// The screenshot scenes behind ?shot=start|play|end. Each one plays the REAL game forward from a
// fresh deal with the game's own functions — the human seat is driven by the same greedy table-
// hound brain Rex uses, played from your side of the table — so the frame is what a short game
// really looks like, and the same seed always deals the same game.
//
//   start  the fresh table with the how-to-play panel open (rules, controls, the twist),
//   play   a mid-game: both boards hold words, a snatch has happened, the pool still has tiles,
//   end    a finished game under the end-of-game overlay.
import { YOU, REX, flip, claim, snatch, pass } from './engine.js';
import { rexMove } from './rex.js';

const MAX_ROUNDS = 40; // a round is one move from each seat
const MAX_END_PLIES = 600;

/** Your seat's move for the current state: Rex's brain played from across the table. */
function demoMove(state, random) {
  const mirrored = { ...state, players: [state.players[REX], state.players[YOU]] };
  return rexMove(mirrored, random) ?? { kind: 'flip' };
}

function applyMove(api, mv) {
  api.applyMove(mv);
}

/** One move for whichever seat is on turn; the human seat uses the demo pilot. */
function stepOnce(api, state, random) {
  const mv = state.turn === YOU ? demoMove(state, random) : (rexMove(state, random) ?? { kind: 'flip' });
  applyMove(api, mv);
}

function youSnatchedRex(state) {
  return state.log.some((e) => e.kind === 'snatch' && e.who === YOU && e.victim === REX);
}

/**
 * Set the table to the named scene and repaint it through `api`. Any other name is start.
 */
export function stageShot(name, seed, api) {
  const { state, random } = api.deal(seed);

  if (name === 'play' || name === 'end') {
    if (name === 'play') {
      // Play whole rounds until the frame reads like a real mid-game: both boards at work, a
      // steal of Rex's word already on the log, tiles still to fight over, and your turn.
      for (let round = 0; round < MAX_ROUNDS; round += 1) {
        if (
          state.players[YOU].words.length >= 2 &&
          state.players[REX].words.length >= 1 &&
          youSnatchedRex(state) &&
          state.poolSize >= 4 &&
          state.poolSize <= 14 &&
          state.turn === YOU
        ) break;
        if (state.over) break;
        stepOnce(api, state, random);
        if (state.over) break;
        if (state.turn === REX) stepOnce(api, state, random);
      }
    } else {
      for (let plies = 0; plies < MAX_END_PLIES && !state.over; plies += 1) stepOnce(api, state, random);
    }
    api.render();
    if (name === 'end') api.renderEnd();
    return;
  }

  // start: the fresh deal, the how-to-play panel open over it.
  api.renderHowTo(true);
  api.render();
}
