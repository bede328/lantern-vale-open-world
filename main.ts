// Lantern Vale — hand-in entrypoint (Node 22, no dependencies).
// Copies the playable game/ and its screenshots/ into the output
// directory, then writes dossier.json with the vendored make.fun
// library so the judge reads exactly what the courier shipped.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

for (const required of ['game/index.html', 'game/src/main.js', 'screenshots']) {
  if (!existsSync(join(repoRoot, required))) {
    throw new Error('Lantern Vale: missing ' + required + ' next to main.ts');
  }
}
const shots = readdirSync(join(repoRoot, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
if (shots.length < 3 || shots.length > 4) {
  throw new Error('Lantern Vale: expected 3-4 screenshots, found ' + shots.length);
}

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log('Lantern Vale: wrote game/, screenshots/ and dossier.json to ' + outputDir);
