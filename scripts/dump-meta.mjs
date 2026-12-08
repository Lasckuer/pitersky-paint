import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const videosDir = path.join(root, 'work', 'videos');

for (const f of fs.readdirSync(videosDir).filter((x) => x.endsWith('.info.json'))) {
  const j = JSON.parse(fs.readFileSync(path.join(videosDir, f), 'utf8'));
  console.log(JSON.stringify({
    id: j.id,
    title: j.title,
    channel: j.channel,
    channel_url: j.channel_url,
    upload_date: j.upload_date,
    duration: j.duration,
    duration_string: j.duration_string,
    view_count: j.view_count,
  }, null, 2));
}
