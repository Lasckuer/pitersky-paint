import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const toolsDir = path.join(root, 'tools');
fs.mkdirSync(toolsDir, { recursive: true });

const ytdlpPath = path.join(toolsDir, 'yt-dlp.exe');
if (!fs.existsSync(ytdlpPath)) {
  console.log('Downloading yt-dlp.exe...');
  const res = await fetch('https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe', {
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(ytdlpPath, buf);
  console.log(`Saved yt-dlp.exe (${(buf.length / 1024 / 1024).toFixed(1)} MB)`);
} else {
  console.log('yt-dlp.exe already exists');
}

const ffmpegPath = path.join(root, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');
if (!fs.existsSync(ffmpegPath)) {
  console.log('Downloading ffmpeg via ffmpeg-static/install.js...');
  execFileSync(process.execPath, [path.join(root, 'node_modules', 'ffmpeg-static', 'install.js')], {
    stdio: 'inherit',
  });
} else {
  console.log('ffmpeg.exe already exists');
}
