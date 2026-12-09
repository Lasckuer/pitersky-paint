import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseMhtml } from './analyze-sb.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ffmpeg = path.join(root, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');
const sbDir = path.join(root, 'work', 'sb');
const outDir = path.join(root, 'work', 'sb-previews');
fs.mkdirSync(outDir, { recursive: true });

const candidates = JSON.parse(fs.readFileSync(path.join(root, 'work', 'paint-candidates.json'), 'utf8'));

function extractTileAt(mhtmlPath, targetSec, totalDuration, outPng) {
  const { sheets } = parseMhtml(mhtmlPath);
  if (!sheets.length) return false;
  let tCursor = 0;
  let chosenSheet = sheets[0];
  let relFrac = 0.5;

  for (const sh of sheets) {
    const dur = sh.duration || (totalDuration / sheets.length) || 250;
    if (targetSec >= tCursor && targetSec <= tCursor + dur) {
      chosenSheet = sh;
      relFrac = Math.min(0.99, Math.max(0, (targetSec - tCursor) / dur));
      break;
    }
    tCursor += dur;
  }

  // Save the whole sheet to temp and crop the matching tile (5x5 or 10x10)
  const tmpIn = path.join(outDir, '_tmp_sheet.img');
  fs.writeFileSync(tmpIn, chosenSheet.data);

  // Probe grid via duration heuristic matching analyze-sb.mjs
  const firstDur = sheets[0].duration || 0;
  const cols = firstDur > 450 ? 10 : 5;
  const rows = cols;
  const tileIdx = Math.min(cols * rows - 1, Math.floor(relFrac * cols * rows));
  const r = Math.floor(tileIdx / cols);
  const c = tileIdx % cols;

  execFileSync(ffmpeg, [
    '-v', 'error',
    '-y',
    '-i', tmpIn,
    '-vf', `crop=iw/${cols}:ih/${rows}:iw/${cols}*${c}:ih/${rows}*${r},scale=320:180`,
    outPng,
  ]);
  return true;
}

const tileFiles = [];
for (let i = 0; i < candidates.length; i++) {
  const cand = candidates[i];
  const mhtmlPath = path.join(sbDir, `${cand.id}.mhtml`);
  if (!fs.existsSync(mhtmlPath)) continue;
  // Pick the end of the longest strong interval
  const bestIv = [...cand.strongIvs].sort((a, b) => b.count - a.count)[0];
  const targetSec = bestIv.end;
  const outPng = path.join(outDir, `${String(i + 1).padStart(2, '0')}_${cand.id}.png`);
  try {
    if (extractTileAt(mhtmlPath, targetSec, cand.duration || 0, outPng)) {
      tileFiles.push({ idx: i + 1, id: cand.id, channel: cand.channel, title: cand.title, outPng });
    }
  } catch (e) {
    console.error(`Failed ${cand.id}:`, e.message);
  }
}

// Stitch into 4x3 (12 per sheet) contact sheets
const perSheet = 12;
const cols = 4;
for (let s = 0; s < tileFiles.length; s += perSheet) {
  const batch = tileFiles.slice(s, s + perSheet);
  const sheetOut = path.join(outDir, `candidates_sheet_${Math.floor(s / perSheet) + 1}.png`);
  if (batch.length === 1) {
    fs.copyFileSync(batch[0].outPng, sheetOut);
    continue;
  }
  const inputs = batch.flatMap((b) => ['-i', b.outPng]);
  const layout = batch.map((_, idx) => {
    const c = idx % cols;
    const r = Math.floor(idx / cols);
    const x = c === 0 ? '0' : Array.from({ length: c }, (_, k) => `w${k}`).join('+');
    const y = r === 0 ? '0' : Array.from({ length: r }, (_, k) => `h${k * cols}`).join('+');
    return `${x}_${y}`;
  }).join('|');
  const filter = `${batch.map((_, idx) => `[${idx}:v]`).join('')}xstack=inputs=${batch.length}:layout=${layout}:fill=black`;
  execFileSync(ffmpeg, ['-v', 'error', '-y', ...inputs, '-filter_complex', filter, sheetOut]);
  console.log(`Sheet ${Math.floor(s / perSheet) + 1}: items #${batch[0].idx}..#${batch[batch.length - 1].idx} -> ${path.basename(sheetOut)}`);
}
