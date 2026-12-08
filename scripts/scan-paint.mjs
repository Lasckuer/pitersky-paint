import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ffmpeg = path.join(root, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');
const videosDir = path.join(root, 'work', 'videos');
const scansDir = path.join(root, 'work', 'scans');
fs.mkdirSync(scansDir, { recursive: true });

const W = 160;
const H = 90;
const FRAME_BYTES = W * H * 3;

function frameMetrics(frame, prevFrame) {
  let pureWhite = 0;
  let nearWhite = 0;
  let diffSum = 0;
  const totalPixels = W * H;
  for (let i = 0, p = 0; p < totalPixels; p++, i += 3) {
    const r = frame[i];
    const g = frame[i + 1];
    const b = frame[i + 2];
    if (r >= 240 && g >= 240 && b >= 240) pureWhite++;
    if (r >= 218 && g >= 218 && b >= 218 && Math.max(r, g, b) - Math.min(r, g, b) <= 18) nearWhite++;
    if (prevFrame) {
      diffSum += Math.abs(r - prevFrame[i]) + Math.abs(g - prevFrame[i + 1]) + Math.abs(b - prevFrame[i + 2]);
    }
  }
  return {
    white: +(pureWhite / totalPixels).toFixed(4),
    nearWhite: +(nearWhite / totalPixels).toFixed(4),
    diff: prevFrame ? +(diffSum / (totalPixels * 3)).toFixed(2) : 0,
  };
}

// Fast Pass 1: decode ONLY keyframes with timestamps via showinfo -> ~50x faster!
async function scanKeyframes(videoPath) {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpeg, [
      '-discard', 'nokey',
      '-i', videoPath,
      '-vf', `scale=${W}:${H},showinfo`,
      '-vsync', '0',
      '-f', 'rawvideo',
      '-pix_fmt', 'rgb24',
      'pipe:1',
    ], { stdio: ['ignore', 'pipe', 'pipe'] });

    const ptsList = [];
    const frames = [];
    let leftover = Buffer.alloc(0);
    let prevFrame = null;
    let stderrBuf = '';

    proc.stderr.on('data', (d) => {
      stderrBuf += d.toString();
      const lines = stderrBuf.split(/\r?\n/);
      stderrBuf = lines.pop() ?? '';
      for (const line of lines) {
        const m = line.match(/pts_time:([0-9.]+)/);
        if (m) ptsList.push(parseFloat(m[1]));
      }
    });

    proc.stdout.on('data', (chunk) => {
      let buf = leftover.length ? Buffer.concat([leftover, chunk]) : chunk;
      let offset = 0;
      while (offset + FRAME_BYTES <= buf.length) {
        const frame = buf.subarray(offset, offset + FRAME_BYTES);
        offset += FRAME_BYTES;
        frames.push(frameMetrics(frame, prevFrame));
        prevFrame = Buffer.from(frame);
      }
      leftover = buf.subarray(offset);
    });

    proc.on('close', (code) => {
      if (code !== 0) reject(new Error(`ffmpeg exited ${code}`));
      else {
        const out = frames.map((m, i) => ({ t: +(ptsList[i] ?? i * 5).toFixed(2), ...m }));
        resolve(out);
      }
    });
  });
}

// Pass 2: 1-fps fine scan ONLY inside a detected candidate window [fromSec, toSec]
async function scanWindow(videoPath, fromSec, toSec) {
  const start = Math.max(0, Math.floor(fromSec));
  const dur = Math.max(2, Math.ceil(toSec - start));
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpeg, [
      '-v', 'error',
      '-ss', String(start),
      '-t', String(dur),
      '-i', videoPath,
      '-vf', `fps=1,scale=${W}:${H}`,
      '-f', 'rawvideo',
      '-pix_fmt', 'rgb24',
      'pipe:1',
    ], { stdio: ['ignore', 'pipe', 'pipe'] });

    const out = [];
    let leftover = Buffer.alloc(0);
    let prevFrame = null;
    let idx = 0;
    let stderr = '';

    proc.stderr.on('data', (d) => { stderr += d.toString(); });
    proc.stdout.on('data', (chunk) => {
      let buf = leftover.length ? Buffer.concat([leftover, chunk]) : chunk;
      let offset = 0;
      while (offset + FRAME_BYTES <= buf.length) {
        const frame = buf.subarray(offset, offset + FRAME_BYTES);
        offset += FRAME_BYTES;
        out.push({ t: start + idx, ...frameMetrics(frame, prevFrame) });
        prevFrame = Buffer.from(frame);
        idx++;
      }
      leftover = buf.subarray(offset);
    });

    proc.on('close', (code) => {
      if (code !== 0) reject(new Error(`ffmpeg window exited ${code}: ${stderr}`));
      else resolve(out);
    });
  });
}

function groupCoarseHits(kfStats, threshold = 0.20, maxGapSec = 15) {
  const windows = [];
  let cur = null;
  for (const s of kfStats) {
    if (s.white >= threshold) {
      if (!cur) cur = { start: s.t, end: s.t, maxWhite: s.white };
      else if (s.t - cur.end <= maxGapSec) {
        cur.end = s.t;
        cur.maxWhite = Math.max(cur.maxWhite, s.white);
      } else {
        windows.push(cur);
        cur = { start: s.t, end: s.t, maxWhite: s.white };
      }
    }
  }
  if (cur) windows.push(cur);
  return windows;
}

function refineIntervals(fineStats, threshold = 0.20, maxGap = 3) {
  const raw = [];
  let start = null;
  let lastHit = -999;
  for (const s of fineStats) {
    if (s.white >= threshold) {
      if (start === null) start = s.t;
      lastHit = s.t;
    } else if (start !== null && s.t - lastHit > maxGap) {
      raw.push({ start, end: lastHit });
      start = null;
    }
  }
  if (start !== null) raw.push({ start, end: lastHit });

  return raw
    .filter((iv) => iv.end - iv.start >= 2)
    .map((iv) => {
      const slice = fineStats.filter((s) => s.t >= iv.start && s.t <= iv.end);
      const maxWhite = Math.max(...slice.map((s) => s.white));
      const splits = [];
      for (let i = 2; i < slice.length - 1; i++) {
        // Sudden canvas clear: white jumps up sharply and frame changed significantly
        if (slice[i].white - slice[i - 1].white > 0.035 && slice[i].diff > 6 && slice[i - 1].white >= threshold) {
          splits.push(slice[i - 1].t);
        }
      }
      return {
        start: iv.start,
        end: iv.end,
        duration: iv.end - iv.start + 1,
        maxWhite,
        splits,
      };
    });
}

function extractPreview(videoPath, sec, outPng) {
  execFileSync(ffmpeg, [
    '-v', 'error',
    '-y',
    '-ss', String(sec),
    '-i', videoPath,
    '-frames:v', '1',
    '-vf', 'scale=640:-1',
    outPng,
  ]);
}

function makeContactSheet(pngFiles, outPng) {
  if (pngFiles.length === 0) return;
  if (pngFiles.length === 1) {
    fs.copyFileSync(pngFiles[0], outPng);
    return;
  }
  const cols = Math.min(3, pngFiles.length);
  const inputs = pngFiles.flatMap((f) => ['-i', f]);
  const layout = pngFiles.map((_, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const x = c === 0 ? '0' : Array.from({ length: c }, (_, k) => `w${k}`).join('+');
    const y = r === 0 ? '0' : Array.from({ length: r }, (_, k) => `h${k * cols}`).join('+');
    return `${x}_${y}`;
  }).join('|');
  const filter = `${pngFiles.map((_, i) => `[${i}:v]`).join('')}xstack=inputs=${pngFiles.length}:layout=${layout}:fill=black`;
  execFileSync(ffmpeg, ['-v', 'error', '-y', ...inputs, '-filter_complex', filter, outPng]);
}

const targetIds = process.argv.slice(2);
const files = fs.readdirSync(videosDir).filter((f) => /\.(mp4|webm|mkv)$/i.test(f));
const selected = targetIds.length
  ? files.filter((f) => targetIds.some((id) => f.startsWith(id)))
  : files;

for (const file of selected) {
  const id = path.basename(file, path.extname(file));
  const videoPath = path.join(videosDir, file);
  const t0 = Date.now();
  console.log(`\n=== Scanning ${file} (keyframe fast pass) ===`);
  const kf = await scanKeyframes(videoPath);
  const coarse = groupCoarseHits(kf, 0.20, 15);
  console.log(`Keyframes: ${kf.length} (${((Date.now() - t0) / 1000).toFixed(1)}s) | Coarse white windows: ${coarse.length}`);

  const intervals = [];
  for (const w of coarse) {
    const fine = await scanWindow(videoPath, Math.max(0, w.start - 6), w.end + 8);
    intervals.push(...refineIntervals(fine, 0.20, 3));
  }

  const outSub = path.join(scansDir, id);
  fs.mkdirSync(outSub, { recursive: true });
  fs.writeFileSync(path.join(outSub, 'stats.json'), JSON.stringify({ id, keyframes: kf.length, coarse, intervals }, null, 2));

  console.log(`Refined intervals: ${intervals.length} (total ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  const previewPaths = [];
  for (let idx = 0; idx < intervals.length; idx++) {
    const iv = intervals[idx];
    const pickTimes = [...iv.splits, Math.max(iv.start, iv.end - 1)];
    const uniqueTimes = [...new Set(pickTimes)].sort((a, b) => a - b);
    for (const t of uniqueTimes) {
      const mm = String(Math.floor(t / 60)).padStart(2, '0');
      const ss = String(t % 60).padStart(2, '0');
      const p = path.join(outSub, `cand_${String(idx + 1).padStart(2, '0')}_${mm}m${ss}s_${t}s.png`);
      extractPreview(videoPath, t, p);
      previewPaths.push(p);
      console.log(`  [${idx + 1}] ${iv.start}s..${iv.end}s (${iv.duration}s, maxWhite=${iv.maxWhite}) -> sample @ ${mm}:${ss} (${t}s)`);
    }
  }
  for (let s = 0; s < previewPaths.length; s += 9) {
    const batch = previewPaths.slice(s, s + 9);
    makeContactSheet(batch, path.join(outSub, `sheet_${Math.floor(s / 9) + 1}.png`));
  }
}
