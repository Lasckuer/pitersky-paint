import fs from 'node:fs';
import path from 'node:path';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { loadVtt, getSubtitleWindow } from './subtitles.mjs';

const execFileAsync = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ytdlp = path.join(root, 'tools', 'yt-dlp.exe');
const ffmpeg = path.join(root, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');
const ffmpegDir = path.join(root, 'node_modules', 'ffmpeg-static');

const thumbsDir = path.join(root, 'site', 'assets', 'thumbs');
const drawingsRoot = path.join(root, 'site', 'assets', 'drawings');
const subsDir = path.join(root, 'work', 'subs');
const previewsDir = path.join(root, 'work', 'extracted-previews');
const manifestPath = path.join(root, 'work', 'extracted-manifest.json');

for (const d of [thumbsDir, drawingsRoot, subsDir, previewsDir]) {
  fs.mkdirSync(d, { recursive: true });
}

const args = process.argv.slice(2);
function getArg(name, def) {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : def;
}
const concurrency = Number(getArg('concurrency', '3'));
const startIdx = Number(getArg('start', '0'));
const limit = Number(getArg('limit', '999'));

const queue = JSON.parse(fs.readFileSync(path.join(root, 'work', 'verified-queue.json'), 'utf8'));
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};

const slice = queue.slice(startIdx, startIdx + limit);
const todo = slice.filter((v) => !manifest[v.id] || manifest[v.id].error);

console.log(`Queue: ${slice.length} videos | Already done: ${slice.length - todo.length} | Remaining: ${todo.length}`);

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
    : `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function fmtFileTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}m${String(r).padStart(2, '0')}s`;
}

function fmtIsoDate(yyyymmdd) {
  if (!yyyymmdd || yyyymmdd.length !== 8) return '';
  return `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`;
}

// Scan 1-fps frames directly from remote 1080p stream in a narrow window [fromSec, fromSec + durSec]
function scanStreamWindow(streamUrl, fromSec, durSec) {
  const W = 160, H = 90, FRAME_BYTES = W * H * 3;
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpeg, [
      '-v', 'error',
      '-reconnect', '1',
      '-reconnect_streamed', '1',
      '-ss', String(Math.max(0, fromSec)),
      '-t', String(durSec),
      '-i', streamUrl,
      '-vf', `fps=1,scale=${W}:${H}`,
      '-f', 'rawvideo',
      '-pix_fmt', 'rgb24',
      'pipe:1',
    ], { stdio: ['ignore', 'pipe', 'pipe'] });

    const stats = [];
    let leftover = Buffer.alloc(0);
    let idx = 0;
    let stderr = '';
    const timer = setTimeout(() => { proc.kill(); reject(new Error('stream scan timeout')); }, 35000);

    proc.stderr.on('data', (d) => { stderr += d.toString(); });
    proc.stdout.on('data', (chunk) => {
      let buf = leftover.length ? Buffer.concat([leftover, chunk]) : chunk;
      let offset = 0;
      while (offset + FRAME_BYTES <= buf.length) {
        const frame = buf.subarray(offset, offset + FRAME_BYTES);
        offset += FRAME_BYTES;
        let pureWhite = 0, topLight = 0, topPx = 0, canvasWhite = 0, canvasPx = 0;
        const totalPx = W * H;
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const o = (y * W + x) * 3;
            const R = frame[o], G = frame[o + 1], B = frame[o + 2];
            const spread = Math.max(R, G, B) - Math.min(R, G, B);
            const isW = R >= 230 && G >= 230 && B >= 230 && spread <= 22;
            if (isW) pureWhite++;
            if (y < 13) {
              topPx++;
              if (R >= 205 && G >= 205 && B >= 205 && spread <= 26) topLight++;
            }
            if (y >= 14 && y < 78 && x >= 36) {
              canvasPx++;
              if (isW) canvasWhite++;
            }
          }
        }
        const w = pureWhite / totalPx;
        const top = topLight / topPx;
        const canvas = canvasWhite / canvasPx;
        // Support both light-theme MS Paint & dark-toolbar Paint (high white canvas!)
        const isPaint = (top >= 0.55 && canvas >= 0.35 && w >= 0.25) || (canvas >= 0.52 && w >= 0.38);
        stats.push({ t: Math.max(0, Math.floor(fromSec)) + idx, w: +w.toFixed(3), top: +top.toFixed(3), canvas: +canvas.toFixed(3), isPaint });
        idx++;
      }
      leftover = buf.subarray(offset);
    });

    proc.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0 && stats.length === 0) reject(new Error(`ffmpeg scan ${code}: ${stderr.slice(0, 120)}`));
      else resolve(stats);
    });
  });
}

async function extractHdFrame(streamUrl, sec, outFile) {
  await execFileAsync(ffmpeg, [
    '-v', 'error',
    '-y',
    '-reconnect', '1',
    '-reconnect_streamed', '1',
    '-ss', String(sec),
    '-i', streamUrl,
    '-frames:v', '1',
    '-q:v', '2',
    outFile,
  ], { timeout: 30000 });
}

function flushManifest() {
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
}

async function processVideo(video) {
  const id = video.id;
  const url = `https://www.youtube.com/watch?v=${id}`;
  console.log(`\n[${id}] Starting: ${video.title}`);

  try {
    // 1. Download thumbnail + Russian subtitles + resolve 1080p stream URL in one yt-dlp call
    const { stdout } = await execFileAsync(ytdlp, [
      '--js-runtimes', 'node',
      '--extractor-args', 'youtube:lang=ru',
      '--ffmpeg-location', ffmpegDir,
      '--skip-download',
      '--no-warnings',
      '--write-thumbnail',
      '--convert-thumbnails', 'jpg',
      '--write-auto-subs',
      '--write-subs',
      '--sub-langs', 'ru.*',
      '--sub-format', 'vtt',
      '-f', 'bestvideo[height<=1080][vcodec^=avc1]/bestvideo[height<=1080][ext=mp4]/bestvideo[height<=1080]',
      '--print', '%(urls)s',
      '-o', path.join(subsDir, '%(id)s.%(ext)s'),
      url,
    ], { timeout: 60000, maxBuffer: 10 * 1024 * 1024 });

    const streamUrl = stdout.trim().split(/\r?\n/).find((l) => l.startsWith('http'));
    if (!streamUrl) throw new Error('No 1080p stream URL');

    // Move thumbnail to site/assets/thumbs/<id>.jpg
    const dlThumb = path.join(subsDir, `${id}.jpg`);
    const finalThumb = path.join(thumbsDir, `${id}.jpg`);
    if (fs.existsSync(dlThumb)) {
      fs.copyFileSync(dlThumb, finalThumb);
      fs.unlinkSync(dlThumb);
    }

    // Load subtitles if present
    const vttFile = [path.join(subsDir, `${id}.ru.vtt`), path.join(subsDir, `${id}.ru-orig.vtt`)].find((p) => fs.existsSync(p));
    const cues = vttFile ? loadVtt(vttFile) : [];

    // 2. Refine every strong storyboard interval (>= 3 tiles) to the exact final Paint second
    const intervals = (video.intervals || []).filter((iv) => iv.count >= 3);
    const outDir = path.join(drawingsRoot, id);
    fs.mkdirSync(outDir, { recursive: true });

    const extracted = [];
    for (let i = 0; i < intervals.length; i++) {
      const iv = intervals[i];
      // Storyboard timestamps have ~10s granularity; scan [iv.end - 5, iv.end + 17] at 1fps
      const winStart = Math.max(0, iv.end - 5);
      const winDur = 23;
      let finalSec = Math.max(iv.start, iv.end);

      try {
        const stats = await scanStreamWindow(streamUrl, winStart, winDur);
        // Find the last Paint second before exiting Paint (or last Paint second in window)
        const paintFrames = stats.filter((s) => s.isPaint);
        if (paintFrames.length > 0) {
          // Take the last Paint second; if there's >=2 frames, step back 1s if it exited right after to avoid fade/blur
          const lastP = paintFrames[paintFrames.length - 1];
          const exitedAfter = stats.some((s) => s.t > lastP.t && !s.isPaint);
          finalSec = exitedAfter && paintFrames.length >= 2
            ? paintFrames[paintFrames.length - 2].t
            : lastP.t;
        }
      } catch (e) {
        console.log(`  [${id}] iv#${i + 1} fine scan warning (${e.message}), using storyboard end ${iv.end}s`);
      }

      // Avoid duplicate timestamps within 12 seconds of previous pick
      if (extracted.some((e) => Math.abs(e.timestamp - finalSec) <= 12)) continue;

      const fileName = `${id}_${fmtFileTime(finalSec)}.jpg`;
      const outFile = path.join(outDir, fileName);
      await extractHdFrame(streamUrl, finalSec, outFile);

      const subContext = getSubtitleWindow(cues, Math.max(0, iv.start - 10), finalSec + 10);
      extracted.push({
        id: `${id}-${finalSec}`,
        timestamp: finalSec,
        timestampText: fmtTime(finalSec),
        intervalStart: iv.start,
        intervalEnd: iv.end,
        image: `assets/drawings/${id}/${fileName}`,
        subtitleContext: subContext.slice(0, 900),
      });
      console.log(`  [${id}] #${extracted.length} @ ${fmtTime(finalSec)} (${finalSec}s) -> ${fileName}`);
    }

    manifest[id] = {
      id,
      title: video.title,
      channel: video.channel,
      channelKey: video.channelKey,
      url: `https://youtu.be/${id}`,
      uploadDate: fmtIsoDate(video.uploadDate),
      duration: fmtTime(video.duration),
      thumbnail: fs.existsSync(finalThumb) ? `assets/thumbs/${id}.jpg` : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      drawings: extracted,
    };
    flushManifest();
  } catch (err) {
    console.error(`  [${id}] ERROR: ${err.message}`);
    manifest[id] = { id, title: video.title, error: err.message };
    flushManifest();
  }
}

let cursor = 0;
async function worker() {
  while (cursor < todo.length) {
    const v = todo[cursor++];
    await processVideo(v);
  }
}

await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, todo.length)) }, () => worker()));
flushManifest();

// Build visual verification contact sheets of all extracted drawings
const allDrawings = [];
for (const v of queue) {
  const m = manifest[v.id];
  if (!m || m.error) continue;
  for (const d of m.drawings || []) {
    const fullPath = path.join(root, 'site', d.image);
    if (fs.existsSync(fullPath)) {
      allDrawings.push({ videoId: v.id, title: v.title, ...d, fullPath });
    }
  }
}

console.log(`\n=== EXTRACTION DONE: ${allDrawings.length} HD drawings across ${Object.values(manifest).filter((m) => !m.error && m.drawings?.length).length} videos ===`);

// Create 3x3 contact sheets (640x360 per tile -> crisp 1920x1080 sheets!) for visual verification
const perSheet = 9;
const cols = 3;
const indexLines = [];
for (let s = 0; s < allDrawings.length; s += perSheet) {
  const batch = allDrawings.slice(s, s + perSheet);
  const sheetNum = Math.floor(s / perSheet) + 1;
  const sheetPath = path.join(previewsDir, `verify_sheet_${sheetNum}.jpg`);

  // Scale each to 480x270 and stack
  const inputs = batch.flatMap((b) => ['-i', b.fullPath]);
  const scaleFilters = batch.map((_, i) => `[${i}:v]scale=480:270[v${i}]`).join(';');
  const layout = batch.map((_, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const x = c === 0 ? '0' : Array.from({ length: c }, () => '480').join('+');
    const y = r === 0 ? '0' : Array.from({ length: r }, () => '270').join('+');
    return `${x}_${y}`;
  }).join('|');
  const filter = batch.length === 1
    ? '[0:v]scale=480:270'
    : `${scaleFilters};${batch.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${batch.length}:layout=${layout}:fill=black`;

  execFileSync(ffmpeg, ['-v', 'error', '-y', ...inputs, '-filter_complex', filter, '-q:v', '3', sheetPath]);
  indexLines.push(`\nSheet ${sheetNum} (${path.basename(sheetPath)}):`);
  batch.forEach((b, idx) => {
    indexLines.push(`  [${s + idx + 1}] ${b.id} (${b.timestampText}) | ${b.title}`);
  });
}

fs.writeFileSync(path.join(previewsDir, 'index.txt'), indexLines.join('\n'), 'utf8');
console.log(indexLines.join('\n'));
