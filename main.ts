// Verdant Acres — the entry program (Node 22, stdlib only).
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from
// vendor/makefun-game.ts. Deterministic: the same input bytes always
// produce the same output bytes. It clears only the files inside the
// output directory — it never deletes the output directory itself.

import { buildDossier } from './vendor/makefun-game.ts';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

function clearDirectoryContents(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  if (!statSync(dir).isDirectory()) {
    throw new Error(`output path is not a directory: ${dir}`);
  }
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyTree(source: string, target: string): void {
  if (!existsSync(source)) {
    throw new Error(`missing source directory: ${source}`);
  }
  mkdirSync(target, { recursive: true });
  cpSync(source, target, { recursive: true });
}

function main(): void {
  const indexHtml = join(repoRoot, 'game', 'index.html');
  if (!existsSync(indexHtml)) {
    throw new Error(`missing game entry point: ${indexHtml}`);
  }
  clearDirectoryContents(outputDir);
  copyTree(join(repoRoot, 'game'), join(outputDir, 'game'));
  copyTree(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  });
  if (dossier.length === 0) {
    throw new Error('buildDossier wrote an empty dossier');
  }
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  // Read the dossier back and make sure it is real JSON carrying the
  // screenshots and the game text, so a silent write failure can never
  // pass as a build.
  const parsed = JSON.parse(Buffer.from(dossier).toString('utf-8')) as Record<string, unknown>;
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !Array.isArray(parsed.images) ||
    parsed.images.length === 0 ||
    typeof parsed.text !== 'string' ||
    parsed.text.length === 0
  ) {
    throw new Error('dossier.json does not carry screenshots and game text');
  }
  const shotCount = readdirSync(join(outputDir, 'screenshots')).length;
  console.log(
    `Verdant Acres dossier written: ${dossier.length} bytes, ${shotCount} screenshots -> ${outputDir}`,
  );
}

main();
