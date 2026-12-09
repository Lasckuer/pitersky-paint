import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { analyzeStoryboard } from './analyze-sb.mjs';

const execFileAsync = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ytdlp = path.join(root, 'tools', 'yt-dlp.exe');
const sbDir = path.join(root, 'work', 'sb');
const resultsPath = path.join(root, 'work', 'sb-results.json');
fs.mkdirSync(sbDir, { recursive: true });

// CLI args: node scripts/discover-paint.mjs [--channel vlasov|yulik|all] [--limit 150] [--concurrency 4]
const args = process.argv.slice(2);
function getArg(name, def) {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : def;
}

const channelFilter = getArg('channel', 'all');
const perChannelLimit = Number(getArg('limit', '150'));
const concurrency = Number(getArg('concurrency', '4'));

const catalog = JSON.parse(fs.readFileSync(path.join(root, 'work', 'catalog.json'), 'utf8'));
const results = fs.existsSync(resultsPath) ? JSON.parse(fs.readFileSync(resultsPath, 'utf8')) : {};

let queue = [];
for (const key of ['vlasov', 'yulik']) {
  if (channelFilter !== 'all' && channelFilter !== key) continue;
  const list = catalog.filter((v) => v.channelKey === key).slice(0, perChannelLimit);
  queue.push(...list);
}

const todo = queue.filter((v) => !results[v.id]);
console.log(`Catalog slice: ${queue.length} videos | Already scanned: ${queue.length - todo.length} | Remaining: ${todo.length}`);

let doneCount = 0;
let hitCount = Object.values(results).filter((r) => r.paintTiles >= 2).length;
let saveTimer = null;

function flushResults() {
  fs.writeFileSync(resultsPath, JSON.stringify(results, null, 2), 'utf8');
}

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    flushResults();
  }, 2000);
}

async function processVideo(video) {
  const mhtmlPath = path.join(sbDir, `${video.id}.mhtml`);
  const infoPath = path.join(sbDir, `${video.id}.info.json`);
  try {
    if (!fs.existsSync(mhtmlPath)) {
      await execFileAsync(ytdlp, [
        '--extractor-args', 'youtube:lang=ru',
        '-f', 'sb1/sb0/sb2',
        '--no-warnings',
        '--no-progress',
        '--write-info-json',
        '-o', path.join(sbDir, '%(id)s.%(ext)s'),
        video.url,
      ], { timeout: 45000, maxBuffer: 10 * 1024 * 1024 });
    }

    let uploadDate = '';
    let ruTitle = video.title;
    let duration = video.duration;
    if (fs.existsSync(infoPath)) {
      try {
        const info = JSON.parse(fs.readFileSync(infoPath, 'utf8'));
        uploadDate = info.upload_date || '';
        ruTitle = info.title || ruTitle;
        duration = info.duration || duration;
      } catch {}
      fs.unlinkSync(infoPath);
    }

    if (!fs.existsSync(mhtmlPath)) {
      results[video.id] = { id: video.id, channel: video.channel, title: ruTitle, uploadDate, duration, error: 'no-storyboard', paintTiles: 0, intervals: [] };
    } else {
      const scan = analyzeStoryboard(mhtmlPath, duration);
      results[video.id] = {
        id: video.id,
        channel: video.channel,
        channelKey: video.channelKey,
        title: ruTitle,
        uploadDate,
        duration,
        url: video.url,
        ...scan,
      };
      // Keep mhtml only for hits so disk stays tiny
      if (scan.paintTiles < 2) {
        fs.unlinkSync(mhtmlPath);
      } else {
        hitCount++;
        const times = scan.intervals.map((iv) => `${fmt(iv.start)}-${fmt(iv.end)}(${iv.count})`).join(', ');
        console.log(`  [HIT #${hitCount}] [${uploadDate}] ${video.channel} | ${video.id} | tiles=${scan.paintTiles} | ${times} | ${ruTitle}`);
      }
    }
  } catch (err) {
    if (fs.existsSync(infoPath)) try { fs.unlinkSync(infoPath); } catch {}
    results[video.id] = { id: video.id, channel: video.channel, title: video.title, error: String(err.message).slice(0, 120), paintTiles: 0, intervals: [] };
  }

  doneCount++;
  if (doneCount % 15 === 0 || doneCount === todo.length) {
    console.log(`Progress: ${doneCount}/${todo.length} scanned | Total Paint hits so far: ${hitCount}`);
  }
  scheduleSave();
}

function fmt(s) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

let cursor = 0;
async function worker() {
  while (cursor < todo.length) {
    const item = todo[cursor++];
    await processVideo(item);
  }
}

await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, todo.length)) }, () => worker()));
if (saveTimer) clearTimeout(saveTimer);
flushResults();

const hits = Object.values(results)
  .filter((r) => r.paintTiles >= 2)
  .sort((a, b) => (b.uploadDate || '').localeCompare(a.uploadDate || ''));

console.log(`\n=== DONE! Found ${hits.length} candidate Paint videos ===`);
for (const h of hits) {
  const times = (h.intervals || []).map((iv) => `${fmt(iv.start)}-${fmt(iv.end)}(${iv.count})`).join(', ');
  console.log(`  ${h.uploadDate || '--------'} | ${h.channel.padEnd(12)} | ${h.id} | tiles=${String(h.paintTiles).padStart(2)} | ${times} | ${h.title}`);
}
