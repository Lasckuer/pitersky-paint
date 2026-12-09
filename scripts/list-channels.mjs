import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ytdlp = path.join(root, 'tools', 'yt-dlp.exe');
const outDir = path.join(root, 'work');
fs.mkdirSync(outDir, { recursive: true });

const limit = Number(process.argv[2] || 200);
const channels = [
  { key: 'vlasov', name: 'Anton Vlasov', url: 'https://www.youtube.com/channel/UCb6mvPVS9hxJESNROQTnV4Q/videos' },
  { key: 'yulik', name: 'Юлик', url: 'https://www.youtube.com/@JuliusSpeak/videos' },
];

const catalog = [];
for (const ch of channels) {
  console.log(`\nFetching up to ${limit} videos from ${ch.name}...`);
  const out = execFileSync(ytdlp, [
    '--flat-playlist',
    '--dump-json',
    '--playlist-end', String(limit),
    ch.url,
  ], { encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 });

  const lines = out.trim().split(/\r?\n/).filter(Boolean);
  let kept = 0;
  for (const line of lines) {
    const j = JSON.parse(line);
    if (!j.id) continue;
    // Skip very short clips/shorts (< 3 min)
    if (j.duration && j.duration < 180) continue;
    catalog.push({
      id: j.id,
      title: j.title || '',
      channel: ch.name,
      channelKey: ch.key,
      duration: j.duration || 0,
      viewCount: j.view_count || 0,
      url: `https://youtu.be/${j.id}`,
    });
    kept++;
  }
  console.log(`  Got ${lines.length} raw entries, kept ${kept} full videos (>= 3 min).`);
}

const outPath = path.join(outDir, 'catalog.json');
fs.writeFileSync(outPath, JSON.stringify(catalog, null, 2), 'utf8');
console.log(`\nSaved ${catalog.length} total videos -> ${outPath}`);
