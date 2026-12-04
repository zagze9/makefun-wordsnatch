// Wordsnatch — the make.fun hand-in program (Node 22, standard library only).
//
// The game lives in the game/ folder beside this file: plain static ES modules a desktop
// browser plays straight from any static server, offline — no build step, no install, no
// network request. This program is only the hand-in: it copies game/ and screenshots/ into
// the output directory the platform gives it and writes dossier.json there, the summary the
// judge reads, using the vendored make.fun dossier library. To play it locally:
//
//   node serve.ts            # serves game/ on http://localhost:8080, open http://localhost:8080
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// This file's folder: game/, screenshots/ and the vendored library sit beside it.
const repo = fileURLToPath(new URL('.', import.meta.url));
// The grader hands a writable /output; outside it, MAKEFUN_OUTPUT_DIR names the destination.
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps (the kit's reference gate.json), so running into one refuses here with the
// offending path named, at build time, rather than at the gate after submission.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(repo, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repo, 'screenshots'))) {
  cpSync(join(repo, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The dossier: the source outline plus the screenshots, written by the vendored house library
// so the gate can rebuild it from game/ and screenshots/ and compare it byte for byte.
try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  console.log(`main.ts: hand-in written to ${outDir} (game/, screenshots/, dossier.json)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal, and the grader keeps a run's output from you, so
  // a local run is where this is meant to be read: name what it refused and fail the run.
  console.error(`main.ts: no dossier.json written — buildDossier refuses the entry: ${err.message}`);
  process.exitCode = 1;
}
