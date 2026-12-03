import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const entryRoot = fileURLToPath(new URL('.', import.meta.url));
const handIn = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const gate: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

// Ship the same files loaded by the browser and the same captures shown in review.
mkdirSync(handIn, { recursive: true });
for (const artifact of ['game', 'screenshots']) {
  cpSync(join(entryRoot, artifact), join(handIn, artifact), { recursive: true });
}
try {
  const dossier = buildDossier(handIn, gate);
  if (dossier.byteLength > 1536 * 1024) throw Error(`dossier exceeds the 1.5 MiB racing gate: ${dossier.byteLength} bytes`);
  writeFileSync(join(handIn, 'dossier.json'), dossier);
} catch (error) {
  console.error('Zircon Rift hand-in:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
