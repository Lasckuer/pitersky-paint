import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadVtt, getSubtitleWindow } from './subtitles.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const targets = [
  ['9u5tDrZuuek', [[1140, 1200], [1200, 1310], [2585, 2645]]],
  ['p_1mah-yJac', [[1765, 1875], [1875, 1910]]],
];

for (const [id, windows] of targets) {
  const cues = loadVtt(path.join(root, 'work', 'videos', `${id}.ru.vtt`));
  console.log(`\n=== ${id} ===`);
  const kw = cues.filter((c) => /пейнт|пэйнт|paint|нарису|рису|шедевр|холст|кисточк|жижик|касс/i.test(c.text));
  console.log('Keyword hits:');
  for (const c of kw.slice(0, 25)) {
    const mm = String(Math.floor(c.start / 60)).padStart(2, '0');
    const ss = String(Math.floor(c.start % 60)).padStart(2, '0');
    console.log(`  ${mm}:${ss} (${Math.floor(c.start)}s) ${c.text}`);
  }
  for (const [a, b] of windows) {
    console.log(`\n[${a}..${b}s]:\n`, getSubtitleWindow(cues, a, b));
  }
}
