import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ytdlp = path.join(root, 'tools', 'yt-dlp.exe');
const ffmpeg = path.join(root, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');
const ffmpegDir = path.join(root, 'node_modules', 'ffmpeg-static');

// Usage: node scripts/extract-hd.mjs <videoId> <sec1> [sec2 ...]
const [videoId, ...secArgs] = process.argv.slice(2);
if (!videoId || secArgs.length === 0) {
  console.error('Usage: node scripts/extract-hd.mjs <videoId> <sec1> [sec2 ...]');
  process.exit(1);
}

const outDir = path.join(root, 'site', 'assets', 'drawings', videoId);
fs.mkdirSync(outDir, { recursive: true });

const url = `https://www.youtube.com/watch?v=${videoId}`;
console.log(`Resolving 1080p stream URL for ${videoId}...`);

const streamUrl = execFileSync(ytdlp, [
  '--js-runtimes', 'node',
  '-g',
  '-f', 'bestvideo[height<=1080][vcodec^=avc1]/bestvideo[height<=1080][ext=mp4]/bestvideo[height<=1080]',
  url,
], { encoding: 'utf8' }).trim().split(/\r?\n/)[0];

console.log(`Got stream URL (${streamUrl.slice(0, 60)}...)`);

for (const rawSec of secArgs) {
  const sec = parseFloat(rawSec);
  const mm = String(Math.floor(sec / 60)).padStart(2, '0');
  const ss = String(Math.floor(sec % 60)).padStart(2, '0');
  const outFile = path.join(outDir, `${videoId}_${mm}m${ss}s.jpg`);

  console.log(`Extracting HD frame @ ${mm}:${ss} (${sec}s) -> ${path.basename(outFile)}`);
  try {
    execFileSync(ffmpeg, [
      '-v', 'error',
      '-y',
      '-reconnect', '1',
      '-reconnect_streamed', '1',
      '-ss', String(sec),
      '-i', streamUrl,
      '-frames:v', '1',
      '-q:v', '2',
      outFile,
    ], { stdio: 'inherit', timeout: 30000 });
  } catch {
    console.log(`Direct ffmpeg fetch failed, falling back to yt-dlp --download-sections...`);
    const tmpClip = path.join(root, 'work', 'tmp_clip.mp4');
    if (fs.existsSync(tmpClip)) fs.unlinkSync(tmpClip);
    const start = Math.max(0, sec - 2);
    const end = sec + 2;
    execFileSync(ytdlp, [
      '--js-runtimes', 'node',
      '--ffmpeg-location', ffmpegDir,
      '-f', 'bestvideo[height<=1080][vcodec^=avc1]/bestvideo[height<=1080][ext=mp4]/bestvideo[height<=1080]',
      '--download-sections', `*${start}-${end}`,
      '--force-keyframes-at-cuts',
      '-o', tmpClip,
      url,
    ], { stdio: 'inherit' });
    execFileSync(ffmpeg, [
      '-v', 'error',
      '-y',
      '-ss', String(sec - start),
      '-i', tmpClip,
      '-frames:v', '1',
      '-q:v', '2',
      outFile,
    ], { stdio: 'inherit' });
    if (fs.existsSync(tmpClip)) fs.unlinkSync(tmpClip);
  }
}
console.log('Done!');
