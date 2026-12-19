// Emberwing — Golden Hour Courier: hand-in program for the make.fun
// best-flight-game bounty. Copies game/ and screenshots/ from this
// repository to the output directory and writes dossier.json with the
// kit's buildDossier, byte for byte as the gate rebuilds it.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The dossier caps this bounty is gated on (see RULES.txt): 160 KiB of
// source text, at most 4 screenshots of 256 KiB, game/ within its caps.
const CAPS = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}

function countFiles(dir: string): number {
  return readdirSync(dir, { withFileTypes: true })
    .reduce((sum, entry) => sum + (entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1), 0);
}

function main(): void {
  // Fail loudly here rather than hand in an empty shell: the gate needs the
  // game entry page and 3-4 screenshots before the dossier means anything.
  for (const required of ['game/index.html', 'screenshots']) {
    if (!existsSync(join(repoRoot, required))) {
      throw new Error(`Emberwing hand-in: missing ${required} beside main.ts`);
    }
  }
  const shots = readdirSync(join(repoRoot, 'screenshots'))
    .filter((name) => /\.(png|jpe?g)$/i.test(name));
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`Emberwing hand-in: screenshots/ holds ${shots.length} images, the bounty wants 3 or 4`);
  }
  mkdirSync(outputDir, { recursive: true });
  copyTree('game');
  copyTree('screenshots');
  const dossier = buildDossier(outputDir, CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(
    `Emberwing handed in: ${countFiles(join(outputDir, 'game'))} game files, `
    + `${shots.length} screenshots (${shots.sort()[0]} is the cover), `
    + `dossier.json ${dossier.length} bytes -> ${outputDir}`,
  );
}

main();
