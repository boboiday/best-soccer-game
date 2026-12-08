// Entry program for the best-soccer-game bounty.
// Copies game/ and screenshots/ next to this file into the output
// directory, then asks the vendored dossier builder to write
// dossier.json there. Node 22, standard library only, no network.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTree(name) {
  const src = join(here, name);
  if (!existsSync(src)) return;
  cpSync(src, join(outDir, name), { recursive: true });
}

mkdirSync(outDir, { recursive: true });
copyTree('game');
copyTree('screenshots');

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const bytes = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), bytes);
  console.log(`dossier.json written (${bytes.length} bytes) to ${outDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
  } else {
    console.error(`dossier failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  process.exit(1);
}
