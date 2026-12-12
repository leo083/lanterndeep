// Lanterndeep — hand-in program. Copies the playable game and its
// screenshots to the output directory and writes the dossier the judge
// reads, using the kit's own library exactly as shipped.

import { cpSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(outDir, { recursive: true });

for (const part of ['game', 'screenshots']) {
  const from = join(here, part);
  if (!existsSync(from)) {
    throw new Error('missing ' + part + '/ beside main.ts');
  }
  cpSync(from, join(outDir, part), { recursive: true });
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log('Lanterndeep dossier written: ' + dossier.length + ' bytes');
