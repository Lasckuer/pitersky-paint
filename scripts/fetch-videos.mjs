import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ytdlp = path.join(root, 'tools', 'yt-dlp.exe');
const ffmpegDir = path.join(root, 'node_modules', 'ffmpeg-static');
const outDir = path.join(root, 'work', 'videos');
fs.mkdirSync(outDir, { recursive: true });

const urls = process.argv.slice(2);
if (urls.length === 0) {
  console.error('Usage: node scripts/fetch-videos.mjs <url1> [url2 ...]');
  process.exit(1);
}

for (const url of urls) {
  console.log(`\n=== Fetching: ${url} ===`);
  const args = [
    '--ffmpeg-location', ffmpegDir,
    '--no-playlist',
    '--write-info-json',
    '--write-thumbnail',
    '--convert-thumbnails', 'jpg',
    '--write-auto-subs',
    '--write-subs',
    '--sub-langs', 'ru.*',
    '--sub-format', 'vtt',
    '--js-runtimes', 'node',
    '-f', 'bestvideo[height<=360][vcodec^=avc1]/bestvideo[height<=360][ext=mp4]/bestvideo[height<=360]/best[height<=360]',
    '-o', path.join(outDir, '%(id)s.%(ext)s'),
    url,
  ];
  execFileSync(ytdlp, args, { stdio: 'inherit' });
}
